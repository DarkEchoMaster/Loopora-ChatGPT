import React, { useMemo, useState } from 'react';
import { useSocial } from '../context/SocialContext';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell
} from 'recharts';
import {
  BarChart3,
  Eye,
  Users,
  UserPlus,
  TrendingUp,
  Heart,
  MessageCircle,
  Repeat2,
  Bookmark,
  Plus,
  ArrowUpRight
} from 'lucide-react';

type TimeRange = '7d' | '30d' | '90d';

interface ChartTooltipPayloadItem {
  name?: string;
  value?: number;
  color?: string;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: ChartTooltipPayloadItem[];
  label?: string;
}

const ChartTooltip: React.FC<CustomTooltipProps> = ({ active, payload, label }) => {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-lg px-3 py-2 text-xs space-y-1">
      {label && (
        <div className="font-semibold text-slate-900 dark:text-white pb-0.5 border-b border-slate-100 dark:border-slate-800">
          {label}
        </div>
      )}
      {payload.map((entry, idx) => (
        <div key={idx} className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: entry.color || '#10b981' }}
            />
            <span>{entry.name}</span>
          </span>
          <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
            {Number(entry.value ?? 0).toLocaleString()}
          </span>
        </div>
      ))}
    </div>
  );
};

export const AnalyticsView: React.FC = () => {
  const {
    currentUser,
    allUsers,
    isAuthenticated,
    posts,
    stories,
    analyticsEvents,
    theme,
    openAuthModal,
    setIsCreatePostModalOpen,
    setActiveCommentPost
  } = useSocial();

  const [timeRange, setTimeRange] = useState<TimeRange>('7d');

  const isDark = theme === 'dark';
  const gridColor = isDark ? '#1e293b' : '#e2e8f0';
  const tickColor = isDark ? '#94a3b8' : '#64748b';

  const analyticsData = useMemo(() => {
    if (!currentUser) {
      return null;
    }

    const userPosts = posts.filter(p => p.author.id === currentUser.id);
    const userStories = stories.find(s => s.user.id === currentUser.id);
    const storySlidesCount = userStories?.slides.length || 0;

    const totalLikes = userPosts.reduce((sum, p) => sum + p.likesCount, 0);
    const totalComments = userPosts.reduce((sum, p) => sum + p.commentsCount, 0);
    const totalReposts = userPosts.reduce((sum, p) => sum + p.repostsCount, 0);
    const totalBookmarks = userPosts.reduce((sum, p) => sum + p.bookmarksCount, 0);
    const totalEngagements = totalLikes + totalComments + totalReposts + totalBookmarks;

    const myEvents = analyticsEvents.filter(e => e.ownerId === currentUser.id);
    const postViewEvents = myEvents.filter(e => e.type === 'post_view');
    const storyViewEvents = myEvents.filter(e => e.type === 'story_view');
    const visitEvents = myEvents.filter(e => e.type === 'profile_visit');
    const followEvents = myEvents.filter(e => e.type === 'follow');

    const bucketCount = timeRange === '7d' ? 7 : timeRange === '30d' ? 10 : 12;
    const stepDays = timeRange === '7d' ? 1 : timeRange === '30d' ? 3 : 8;
    const dayMs = 24 * 60 * 60 * 1000;
    const now = Date.now();
    const windowStart = now - bucketCount * stepDays * dayMs;

    const viewsByPostId = new Map<string, number>();
    for (const evt of postViewEvents) {
      viewsByPostId.set(evt.targetId, (viewsByPostId.get(evt.targetId) || 0) + 1);
    }

    const totalReach = postViewEvents.length + storyViewEvents.length;
    const totalVisits = visitEvents.length;

    const periodFollows = followEvents.filter(e => e.timestampMs >= windowStart).length;
    const netFollowerGain = Math.min(currentUser.followersCount, periodFollows);

    const engagementRate =
      totalReach > 0 ? Number(((totalEngagements / totalReach) * 100).toFixed(1)) : 0;

    const trendSeries = Array.from({ length: bucketCount }, (_, idx) => {
      const daysAgo = (bucketCount - 1 - idx) * stepDays;
      const bucketEnd = now - daysAgo * dayMs + dayMs;
      const bucketStart = bucketEnd - stepDays * dayMs;
      const bucketDate = new Date(now - daysAgo * dayMs);
      const label =
        timeRange === '7d'
          ? bucketDate.toLocaleDateString(undefined, { weekday: 'short' })
          : bucketDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

      const reachValue = myEvents.filter(
        e =>
          (e.type === 'post_view' || e.type === 'story_view') &&
          e.timestampMs >= bucketStart &&
          e.timestampMs < bucketEnd
      ).length;

      const visitsValue = visitEvents.filter(
        e => e.timestampMs >= bucketStart && e.timestampMs < bucketEnd
      ).length;

      const newFollowersInBucket = followEvents.filter(
        e => e.timestampMs >= bucketStart && e.timestampMs < bucketEnd
      ).length;

      const followsAfterBucket = followEvents.filter(e => e.timestampMs >= bucketEnd).length;
      const followersValue = Math.max(0, currentUser.followersCount - followsAfterBucket);

      return {
        label,
        reach: reachValue,
        visits: visitsValue,
        followers: followersValue,
        newFollowers: newFollowersInBucket
      };
    });

    const engagementBreakdown = [
      { metric: 'Likes', count: totalLikes, color: '#f43f5e' },
      { metric: 'Comments', count: totalComments, color: '#10b981' },
      { metric: 'Reposts', count: totalReposts, color: '#0ea5e9' },
      { metric: 'Saves', count: totalBookmarks, color: '#f59e0b' }
    ];

    const postMetrics = userPosts.map(post => {
      const views = viewsByPostId.get(post.id) || 0;
      const engagements =
        post.likesCount + post.commentsCount + post.repostsCount + post.bookmarksCount;
      return {
        post,
        views,
        engagements
      };
    });

    const topPosts = [...postMetrics]
      .sort((a, b) => b.views - a.views || b.engagements - a.engagements)
      .slice(0, 5);

    return {
      userPostsCount: userPosts.length,
      storySlidesCount,
      totalUsersCount: allUsers.length,
      totalReach,
      totalVisits,
      followersCount: currentUser.followersCount,
      netFollowerGain,
      totalEngagements,
      engagementRate,
      trendSeries,
      engagementBreakdown,
      topPosts
    };
  }, [currentUser, allUsers.length, posts, stories, analyticsEvents, timeRange]);

  if (!isAuthenticated || !currentUser || !analyticsData) {
    return (
      <div className="text-center py-16 sm:py-20 bg-white dark:bg-slate-900 rounded-2xl sm:rounded-3xl border border-slate-200/80 dark:border-slate-800 p-6 sm:p-8 shadow-xs w-full">
        <BarChart3 className="w-12 h-12 text-slate-300 dark:text-slate-600 mx-auto mb-3 stroke-1" />
        <h3 className="text-base font-semibold text-slate-900 dark:text-white">
          Sign In to View Creator Analytics
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">
          Track recorded post views, profile visits, and follower growth across your Loopora account.
        </p>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5 sm:gap-3 mt-6 max-w-xs mx-auto">
          <button
            onClick={() => openAuthModal('signin')}
            className="min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            Sign In
          </button>
          <button
            onClick={() => openAuthModal('signup')}
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors cursor-pointer shadow-xs"
          >
            Create Account
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-5 w-full">
      {/* Header & Timeframe Selector */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl sm:rounded-3xl p-4 sm:p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <BarChart3 className="w-4 h-4 text-emerald-500 shrink-0" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Engagement Analytics
            </h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Live database report for @{currentUser.handle} · {analyticsData.totalUsersCount.toLocaleString()}{' '}
            {analyticsData.totalUsersCount === 1 ? 'user' : 'users'} on platform
          </p>
        </div>

        <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700/70 self-start sm:self-auto">
          {([
            { id: '7d', label: '7D' },
            { id: '30d', label: '30D' },
            { id: '90d', label: '90D' }
          ] as const).map(opt => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setTimeRange(opt.id)}
              className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                timeRange === opt.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Recorded Views
            </span>
            <span className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Eye className="w-4 h-4" />
            </span>
          </div>
          <div className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white font-mono tabular-nums">
            {analyticsData.totalReach.toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Across {analyticsData.userPostsCount} {analyticsData.userPostsCount === 1 ? 'post' : 'posts'} &amp; {analyticsData.storySlidesCount} {analyticsData.storySlidesCount === 1 ? 'story' : 'stories'}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Profile Visits
            </span>
            <span className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <Users className="w-4 h-4" />
            </span>
          </div>
          <div className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white font-mono tabular-nums">
            {analyticsData.totalVisits.toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Recorded profile opens
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Followers
            </span>
            <span className="w-8 h-8 rounded-xl bg-sky-50 dark:bg-sky-950/50 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
              <UserPlus className="w-4 h-4" />
            </span>
          </div>
          <div className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white font-mono tabular-nums">
            {analyticsData.followersCount.toLocaleString()}
          </div>
          <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium mt-1 flex items-center gap-0.5">
            <ArrowUpRight className="w-3 h-3" />
            <span>+{analyticsData.netFollowerGain.toLocaleString()} this period</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Engagement Rate
            </span>
            <span className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <TrendingUp className="w-4 h-4" />
            </span>
          </div>
          <div className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white font-mono tabular-nums">
            {analyticsData.engagementRate}%
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {analyticsData.totalEngagements.toLocaleString()} total interactions
          </div>
        </div>
      </div>

      {/* Primary Chart: Recorded Views & Profile Visits */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl sm:rounded-3xl p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Recorded Views &amp; Profile Visits
            </h3>
            <p className="text-[11px] text-slate-400">
              Actual view and visit events over the last {timeRange === '7d' ? '7 days' : timeRange === '30d' ? '30 days' : '90 days'}
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs">
            <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
              <span>Views</span>
            </span>
            <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
              <span className="w-2.5 h-2.5 rounded-full bg-indigo-500" />
              <span>Profile Visits</span>
            </span>
          </div>
        </div>

        <div className="w-full min-w-0 h-[250px] sm:h-[280px]">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={analyticsData.trendSeries} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
              <defs>
                <linearGradient id="reachGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.32} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
                </linearGradient>
                <linearGradient id="visitsGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#6366f1" stopOpacity={0.24} />
                  <stop offset="95%" stopColor="#6366f1" stopOpacity={0.0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridColor} />
              <XAxis
                dataKey="label"
                tick={{ fill: tickColor, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: tickColor, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                allowDecimals={false}
              />
              <Tooltip content={<ChartTooltip />} />
              <Area
                type="monotone"
                dataKey="reach"
                name="Views"
                stroke="#10b981"
                strokeWidth={2.4}
                fillOpacity={1}
                fill="url(#reachGradient)"
                activeDot={{ r: 5 }}
              />
              <Area
                type="monotone"
                dataKey="visits"
                name="Profile Visits"
                stroke="#6366f1"
                strokeWidth={2.2}
                fillOpacity={1}
                fill="url(#visitsGradient)"
                activeDot={{ r: 5 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Secondary Charts: Follower Growth & Engagement Breakdown */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Follower Growth Trend */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl sm:rounded-3xl p-4 sm:p-5 shadow-xs space-y-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Follower History
            </h3>
            <p className="text-[11px] text-slate-400">
              Recorded follower count across the selected window
            </p>
          </div>
          <div className="w-full min-w-0 h-[210px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={analyticsData.trendSeries} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridColor} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: tickColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: tickColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  allowDecimals={false}
                />
                <Tooltip content={<ChartTooltip />} />
                <Line
                  type="monotone"
                  dataKey="followers"
                  name="Followers"
                  stroke="#0ea5e9"
                  strokeWidth={2.5}
                  dot={{ r: 3, fill: '#0ea5e9', strokeWidth: 0 }}
                  activeDot={{ r: 5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Engagement Breakdown */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl sm:rounded-3xl p-4 sm:p-5 shadow-xs space-y-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Engagement Breakdown
            </h3>
            <p className="text-[11px] text-slate-400">
              Exact totals of likes, comments, reposts, and saves
            </p>
          </div>
          <div className="w-full min-w-0 h-[210px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analyticsData.engagementBreakdown} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridColor} />
                <XAxis
                  dataKey="metric"
                  tick={{ fill: tickColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: tickColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  allowDecimals={false}
                />
                <Tooltip content={<ChartTooltip />} />
                <Bar dataKey="count" name="Interactions" radius={[8, 8, 0, 0]} maxBarSize={44}>
                  {analyticsData.engagementBreakdown.map((entry) => (
                    <Cell key={entry.metric} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Top Performing Posts */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl sm:rounded-3xl p-4 sm:p-5 shadow-xs space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Top Performing Posts
            </h3>
            <p className="text-[11px] text-slate-400">
              Ranked by recorded post views and audience interactions
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIsCreatePostModalOpen(true)}
            className="min-h-[36px] px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Post</span>
          </button>
        </div>

        {analyticsData.topPosts.length === 0 ? (
          <div className="py-10 text-center space-y-2 border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl">
            <BarChart3 className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto stroke-1" />
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              No published posts yet
            </p>
            <p className="text-[11px] text-slate-400 max-w-xs mx-auto">
              Share your first update to track recorded views, engagement rates, and top performers here.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {analyticsData.topPosts.map(({ post, views }) => (
              <button
                key={post.id}
                type="button"
                onClick={() => setActiveCommentPost(post)}
                className="w-full text-left py-3 px-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 cursor-pointer"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-slate-800 dark:text-slate-200 line-clamp-1 break-words">
                    {post.content || (post.images?.length ? 'Image post' : 'Poll post')}
                  </p>
                  <span className="text-[11px] text-slate-400">
                    {post.createdAt}
                  </span>
                </div>

                <div className="flex items-center gap-3.5 text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-300 shrink-0 flex-wrap">
                  <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                    <Eye className="w-3.5 h-3.5" />
                    {views.toLocaleString()}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Heart className="w-3.5 h-3.5 text-rose-500" />
                    {post.likesCount}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MessageCircle className="w-3.5 h-3.5 text-emerald-500" />
                    {post.commentsCount}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Repeat2 className="w-3.5 h-3.5 text-sky-500" />
                    {post.repostsCount}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Bookmark className="w-3.5 h-3.5 text-amber-500" />
                    {post.bookmarksCount}
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
