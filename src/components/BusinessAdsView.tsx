import React, { useMemo, useState } from 'react';
import { useSocial } from '../context/SocialContext';
import { useSwipeDownSheet } from '../hooks/useSwipeDownSheet';
import { AdCampaign, AdObjective, AdStatus } from '../types';
import { UserAvatar } from './UserAvatar';
import { VerifiedBadge } from './VerifiedBadge';
import {
  Megaphone,
  Plus,
  Search,
  Play,
  Pause,
  Pencil,
  Trash2,
  X,
  ExternalLink,
  Target,
  DollarSign,
  MousePointerClick,
  Eye,
  TrendingUp,
  Users
} from 'lucide-react';

const OBJECTIVES: AdObjective[] = ['Reach', 'Website Traffic', 'Engagement', 'Group Growth'];
const CTA_OPTIONS = ['Learn More', 'Visit Site', 'Shop Now', 'Join Group', 'Sign Up'];

interface CampaignEstimate {
  totalUsers: number;
  dailyReachMin: number;
  dailyReachMax: number;
  audienceCoveragePct: number;
  minImpressions: number;
  maxImpressions: number;
  minTraffic: number;
  maxTraffic: number;
  dailyMinImpressions: number;
  dailyMaxImpressions: number;
  dailyMinTraffic: number;
  dailyMaxTraffic: number;
  totalBudget: number;
}

function estimateCampaignMetrics(
  dailyBudgetUsd: number,
  durationDays: number,
  objective: AdObjective,
  totalUsersCount: number
): CampaignEstimate {
  const safeBudget = Number.isFinite(dailyBudgetUsd) && dailyBudgetUsd > 0 ? dailyBudgetUsd : 0;
  const safeDays = Number.isFinite(durationDays) && durationDays > 0 ? durationDays : 0;
  const totalUsers = Math.max(0, totalUsersCount);
  const totalBudget = Math.round(safeBudget * safeDays);

  if (totalUsers === 0 || safeBudget <= 0 || safeDays <= 0) {
    return {
      totalUsers,
      dailyReachMin: 0,
      dailyReachMax: 0,
      audienceCoveragePct: 0,
      minImpressions: 0,
      maxImpressions: 0,
      minTraffic: 0,
      maxTraffic: 0,
      dailyMinImpressions: 0,
      dailyMaxImpressions: 0,
      dailyMinTraffic: 0,
      dailyMaxTraffic: 0,
      totalBudget
    };
  }

  // Budget saturation against actual registered users on the platform
  const budgetReachShare = 1 - Math.exp(-safeBudget / 25);
  const dailyReachMin = Math.min(totalUsers, Math.max(1, Math.floor(totalUsers * budgetReachShare * 0.75)));
  const dailyReachMax = Math.min(totalUsers, Math.max(dailyReachMin, Math.ceil(totalUsers * budgetReachShare)));
  const audienceCoveragePct = Math.min(100, Math.round((dailyReachMax / totalUsers) * 100));

  const frequencyPerUserDay: Record<AdObjective, [number, number]> = {
    Reach: [1.0, 1.5],
    Engagement: [0.9, 1.3],
    'Website Traffic': [0.8, 1.2],
    'Group Growth': [0.8, 1.2]
  };

  const ctrRange: Record<AdObjective, [number, number]> = {
    'Website Traffic': [0.04, 0.08],
    'Group Growth': [0.03, 0.06],
    Engagement: [0.025, 0.05],
    Reach: [0.015, 0.035]
  };

  const [minFreq, maxFreq] = frequencyPerUserDay[objective];
  const [minCtr, maxCtr] = ctrRange[objective];

  const minImpressions = Math.max(1, Math.round(dailyReachMin * safeDays * minFreq));
  const maxImpressions = Math.max(minImpressions, Math.round(dailyReachMax * safeDays * maxFreq));
  const minTraffic = Math.round(minImpressions * minCtr);
  const maxTraffic = Math.max(minTraffic, Math.round(maxImpressions * maxCtr));

  const dailyMinImpressions = Math.round(minImpressions / safeDays);
  const dailyMaxImpressions = Math.max(dailyMinImpressions, Math.round(maxImpressions / safeDays));
  const dailyMinTraffic = Math.round(minTraffic / safeDays);
  const dailyMaxTraffic = Math.max(dailyMinTraffic, Math.round(maxTraffic / safeDays));

  return {
    totalUsers,
    dailyReachMin,
    dailyReachMax,
    audienceCoveragePct,
    minImpressions,
    maxImpressions,
    minTraffic,
    maxTraffic,
    dailyMinImpressions,
    dailyMaxImpressions,
    dailyMinTraffic,
    dailyMaxTraffic,
    totalBudget
  };
}

function formatCompactCount(value: number): string {
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  }
  if (value >= 10_000) {
    return `${(value / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  }
  return value.toLocaleString();
}

function formatRange(min: number, max: number): string {
  if (min <= 0 && max <= 0) return '0';
  if (min === max) return formatCompactCount(min);
  return `${formatCompactCount(min)} – ${formatCompactCount(max)}`;
}

export const BusinessAdsView: React.FC = () => {
  const {
    currentUser,
    allUsers,
    isAuthenticated,
    posts,
    communities,
    adCampaigns,
    analyticsEvents,
    saveAdCampaign,
    deleteAdCampaign,
    openAuthModal,
    showToast
  } = useSocial();

  const campaigns = useMemo(
    () => (currentUser ? adCampaigns.filter(c => c.ownerId === currentUser.id) : []),
    [adCampaigns, currentUser]
  );

  const [statusFilter, setStatusFilter] = useState<'all' | AdStatus>('all');
  const [searchTerm, setSearchTerm] = useState('');

  // Create / Edit campaign modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [objective, setObjective] = useState<AdObjective>('Reach');
  const [dailyBudgetUsd, setDailyBudgetUsd] = useState('25');
  const [durationDays, setDurationDays] = useState('7');
  const [targetTopic, setTargetTopic] = useState('DesignSystems');
  const [headline, setHeadline] = useState('');
  const [body, setBody] = useState('');
  const [destinationUrl, setDestinationUrl] = useState('');
  const [ctaLabel, setCtaLabel] = useState('Learn More');
  const [promotedPostId, setPromotedPostId] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const totalUsersCount = allUsers.length;

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingId(null);
    setFormError(null);
  };

  const { sheetProps, handleProps, backdropProps } = useSwipeDownSheet({
    onClose: closeModal,
    enabled: isModalOpen
  });

  const userPosts = useMemo(
    () => (currentUser ? posts.filter(p => p.author.id === currentUser.id) : []),
    [posts, currentUser]
  );

  const openCreateModal = () => {
    if (!isAuthenticated || !currentUser) {
      openAuthModal('signin');
      return;
    }
    setEditingId(null);
    setName('');
    setObjective('Reach');
    setDailyBudgetUsd('25');
    setDurationDays('7');
    setTargetTopic(communities[0]?.tag || 'DesignSystems');
    setHeadline('');
    setBody('');
    setDestinationUrl(currentUser.website || '');
    setCtaLabel('Learn More');
    setPromotedPostId('');
    setFormError(null);
    setIsModalOpen(true);
  };

  const openEditModal = (campaign: AdCampaign) => {
    setEditingId(campaign.id);
    setName(campaign.name);
    setObjective(campaign.objective);
    setDailyBudgetUsd(String(campaign.dailyBudgetUsd));
    setDurationDays(String(campaign.durationDays));
    setTargetTopic(campaign.targetTopic);
    setHeadline(campaign.headline);
    setBody(campaign.body);
    setDestinationUrl(campaign.destinationUrl || '');
    setCtaLabel(campaign.ctaLabel);
    setPromotedPostId(campaign.promotedPostId || '');
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleSelectPromotedPost = (postId: string) => {
    setPromotedPostId(postId);
    const match = userPosts.find(p => p.id === postId);
    if (match) {
      if (!body.trim()) {
        setBody(match.content.slice(0, 220));
      }
      if (!headline.trim()) {
        setHeadline(`Featured from @${match.author.handle}`);
      }
      if (match.tags?.[0]) {
        setTargetTopic(match.tags[0]);
      }
    }
  };

  const handleSaveCampaign = async (statusChoice: AdStatus) => {
    if (!currentUser) return;
    const budget = Number(dailyBudgetUsd);
    const days = Number(durationDays);
    if (!name.trim()) {
      setFormError('Enter a campaign name.');
      return;
    }
    if (!Number.isFinite(budget) || budget < 1) {
      setFormError('Enter a valid daily budget of at least $1.');
      return;
    }
    if (!Number.isFinite(days) || days < 1) {
      setFormError('Enter a valid campaign duration of at least 1 day.');
      return;
    }
    if (!headline.trim() && !body.trim()) {
      setFormError('Add an ad headline or copy.');
      return;
    }

    const cleanTag = targetTopic.trim().replace(/^#/, '') || 'General';
    const existing = editingId ? campaigns.find(c => c.id === editingId) : undefined;

    const record: AdCampaign = {
      id: existing?.id || `ad_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      ownerId: currentUser.id,
      name: name.trim(),
      objective,
      status: statusChoice,
      dailyBudgetUsd: Math.round(budget),
      durationDays: Math.round(days),
      targetTopic: cleanTag,
      headline: headline.trim() || name.trim(),
      body: body.trim(),
      destinationUrl: destinationUrl.trim() || undefined,
      ctaLabel,
      promotedPostId: promotedPostId || undefined,
      impressions: existing?.impressions ?? 0,
      clicks: existing?.clicks ?? 0,
      spentUsd: existing?.spentUsd ?? 0,
      createdAtMs: existing?.createdAtMs ?? Date.now()
    };

    await saveAdCampaign(record);
    closeModal();
    showToast(
      existing
        ? 'Campaign updated'
        : statusChoice === 'active'
          ? 'Ad campaign launched'
          : 'Campaign saved as draft'
    );
  };

  const handleToggleStatus = async (campaign: AdCampaign) => {
    const nextStatus: AdStatus = campaign.status === 'active' ? 'paused' : 'active';
    await saveAdCampaign({ ...campaign, status: nextStatus });
    showToast(nextStatus === 'active' ? 'Campaign resumed' : 'Campaign paused');
  };

  const handleDeleteCampaign = async (campaignId: string) => {
    await deleteAdCampaign(campaignId);
    showToast('Campaign removed');
  };

  const modalEstimate = useMemo(
    () =>
      estimateCampaignMetrics(
        Number(dailyBudgetUsd),
        Number(durationDays),
        objective,
        totalUsersCount
      ),
    [dailyBudgetUsd, durationDays, objective, totalUsersCount]
  );

  const summary = useMemo(() => {
    const activeCount = campaigns.filter(c => c.status === 'active').length;
    const totalDailyBudget = campaigns
      .filter(c => c.status === 'active')
      .reduce((sum, c) => sum + c.dailyBudgetUsd, 0);
    const totalImpressions = campaigns.reduce((sum, c) => sum + c.impressions, 0);
    const totalClicks = campaigns.reduce((sum, c) => sum + c.clicks, 0);
    const totalSpent = campaigns.reduce((sum, c) => sum + c.spentUsd, 0);
    const ctr = totalImpressions > 0 ? ((totalClicks / totalImpressions) * 100).toFixed(2) : '0.00';

    const campaignIds = new Set(campaigns.map(c => c.id));
    const uniqueViewerIds = new Set(
      analyticsEvents
        .filter(e => e.type === 'ad_impression' && campaignIds.has(e.targetId) && e.viewerId)
        .map(e => e.viewerId as string)
    );
    const uniqueUsersReached = uniqueViewerIds.size;
    const userBaseReachPct =
      totalUsersCount > 0 ? Math.min(100, Math.round((uniqueUsersReached / totalUsersCount) * 100)) : 0;

    const forecastSource = campaigns.some(c => c.status === 'active')
      ? campaigns.filter(c => c.status === 'active')
      : campaigns;

    const est = forecastSource.reduce(
      (acc, c) => {
        const cEst = estimateCampaignMetrics(
          c.dailyBudgetUsd,
          c.durationDays,
          c.objective,
          totalUsersCount
        );
        return {
          minImpressions: acc.minImpressions + cEst.minImpressions,
          maxImpressions: acc.maxImpressions + cEst.maxImpressions,
          minTraffic: acc.minTraffic + cEst.minTraffic,
          maxTraffic: acc.maxTraffic + cEst.maxTraffic
        };
      },
      { minImpressions: 0, maxImpressions: 0, minTraffic: 0, maxTraffic: 0 }
    );

    return {
      activeCount,
      totalDailyBudget,
      totalImpressions,
      totalClicks,
      totalSpent,
      ctr,
      uniqueUsersReached,
      userBaseReachPct,
      est
    };
  }, [campaigns, analyticsEvents, totalUsersCount]);

  const filteredCampaigns = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return campaigns.filter(c => {
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (q) {
        const hay = `${c.name} ${c.headline} ${c.body} ${c.targetTopic} ${c.objective}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [campaigns, statusFilter, searchTerm]);

  if (!isAuthenticated || !currentUser) {
    return (
      <div className="text-center py-16 sm:py-20 bg-white dark:bg-slate-900 rounded-2xl sm:rounded-3xl border border-slate-200/80 dark:border-slate-800 p-6 sm:p-8 shadow-xs w-full">
        <Megaphone className="w-12 h-12 text-slate-300 dark:text-slate-600 mx-auto mb-3 stroke-1" />
        <h3 className="text-base font-semibold text-slate-900 dark:text-white">
          Sign In to Open Loopora for Business
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">
          Create sponsored campaigns, promote posts, set daily budgets, and track real ad analytics.
        </p>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5 sm:gap-3 mt-6 max-w-xs mx-auto">
          <button
            type="button"
            onClick={() => openAuthModal('signin')}
            className="min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            Sign In
          </button>
          <button
            type="button"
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
      {/* Header */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl sm:rounded-3xl p-4 sm:p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Megaphone className="w-4 h-4 text-emerald-500 shrink-0" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Loopora for Business · Advertising Panel
            </h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Audience estimates and delivery metrics scaled to{' '}
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              {totalUsersCount.toLocaleString()} registered {totalUsersCount === 1 ? 'user' : 'users'}
            </span>
            .
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="min-h-[44px] sm:min-h-[38px] px-4 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>New Campaign</span>
        </button>
      </div>

      {/* KPI Row (Real Delivered Metrics + User-Based Forecasts) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Audience Pool
            </span>
            <Users className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {totalUsersCount.toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-400 mt-1 font-mono tabular-nums">
            {summary.uniqueUsersReached.toLocaleString()} reached ({summary.userBaseReachPct}%)
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Active Budget
            </span>
            <DollarSign className="w-4 h-4 text-sky-500" />
          </div>
          <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            ${summary.totalDailyBudget.toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-400 mt-1 font-mono tabular-nums">
            ${summary.totalSpent.toFixed(2)} spent · {summary.activeCount} active
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Est. Impressions
            </span>
            <Eye className="w-4 h-4 text-indigo-500" />
          </div>
          <div className="text-lg sm:text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {formatRange(summary.est.minImpressions, summary.est.maxImpressions)}
          </div>
          <div className="text-[11px] text-slate-400 mt-1 font-mono tabular-nums">
            {summary.totalImpressions.toLocaleString()} real delivered
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Est. Traffic
            </span>
            <MousePointerClick className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-lg sm:text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {formatRange(summary.est.minTraffic, summary.est.maxTraffic)}
          </div>
          <div className="text-[11px] text-slate-400 mt-1 font-mono tabular-nums">
            {summary.totalClicks.toLocaleString()} real clicks · {summary.ctr}% CTR
          </div>
        </div>
      </div>

      {/* Campaigns Manager Table / List */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl sm:rounded-3xl p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="grid grid-cols-4 sm:flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs">
            {(['all', 'active', 'paused', 'draft'] as const).map(tab => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`min-h-[34px] px-3 rounded-lg font-semibold capitalize transition-colors cursor-pointer ${
                  statusFilter === tab
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search campaigns..."
              className="w-full min-h-[40px] sm:min-h-[36px] pl-9 pr-3 text-base sm:text-xs rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden"
            />
          </div>
        </div>

        {filteredCampaigns.length === 0 ? (
          <div className="text-center py-12 px-4 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 space-y-2.5">
            <Megaphone className="w-9 h-9 text-slate-300 dark:text-slate-600 mx-auto stroke-1" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              {campaigns.length === 0 ? 'No ad campaigns yet' : 'No campaigns match this filter'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
              {campaigns.length === 0
                ? 'Create your first campaign to promote posts, grow groups, or drive traffic across the user base.'
                : 'Try switching status tabs or clearing your search query.'}
            </p>
            {campaigns.length === 0 && (
              <button
                type="button"
                onClick={openCreateModal}
                className="mt-2 min-h-[40px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Create First Campaign</span>
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {filteredCampaigns.map(campaign => {
              const estimate = estimateCampaignMetrics(
                campaign.dailyBudgetUsd,
                campaign.durationDays,
                campaign.objective,
                totalUsersCount
              );
              const campaignCtr =
                campaign.impressions > 0
                  ? ((campaign.clicks / campaign.impressions) * 100).toFixed(1)
                  : '0.0';
              return (
                <div
                  key={campaign.id}
                  className="py-4 space-y-3"
                >
                  {/* Top Estimated Traffic & Impressions Strip (Scaled to Real User Count) */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800 px-3 py-2.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <TrendingUp className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                          Est. Traffic
                        </div>
                        <div className="text-xs font-bold font-mono tabular-nums text-slate-900 dark:text-white truncate">
                          {formatRange(estimate.minTraffic, estimate.maxTraffic)} clicks
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 min-w-0">
                      <Eye className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                          Est. Impressions
                        </div>
                        <div className="text-xs font-bold font-mono tabular-nums text-slate-900 dark:text-white truncate">
                          {formatRange(estimate.minImpressions, estimate.maxImpressions)}
                        </div>
                      </div>
                    </div>
                    <div className="col-span-2 sm:col-span-1 flex items-center gap-2 min-w-0">
                      <Target className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                          User Reach ({totalUsersCount} users)
                        </div>
                        <div className="text-xs font-bold font-mono tabular-nums text-slate-900 dark:text-white truncate">
                          {formatRange(estimate.dailyReachMin, estimate.dailyReachMax)}/day ({estimate.audienceCoveragePct}%)
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-semibold text-slate-900 dark:text-white text-sm">
                          {campaign.name}
                        </span>
                        <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
                        <span
                          className={`font-semibold capitalize ${
                            campaign.status === 'active'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : campaign.status === 'paused'
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-slate-400'
                          }`}
                        >
                          {campaign.status}
                        </span>
                        <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
                        <span className="text-slate-500 dark:text-slate-400">{campaign.objective}</span>
                        <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
                        <span className="text-slate-500 dark:text-slate-400">#{campaign.targetTopic}</span>
                      </div>

                      <div className="text-xs font-medium text-slate-800 dark:text-slate-200">
                        {campaign.headline}
                      </div>
                      {campaign.body && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                          {campaign.body}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 pt-0.5">
                        <span>${campaign.dailyBudgetUsd}/day</span>
                        <span>{campaign.durationDays}d (${estimate.totalBudget.toLocaleString()} max)</span>
                        <span>{campaign.impressions.toLocaleString()} impressions</span>
                        <span>{campaign.clicks.toLocaleString()} clicks ({campaignCtr}% CTR)</span>
                        {campaign.destinationUrl && (
                          <span className="font-sans text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1">
                            <ExternalLink className="w-3 h-3" />
                            <span className="truncate max-w-[200px]">{campaign.destinationUrl}</span>
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(campaign)}
                        className={`min-h-[36px] px-3 rounded-xl border text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                          campaign.status === 'active'
                            ? 'border-amber-300 dark:border-amber-800 text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/30'
                            : 'border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/30'
                        }`}
                      >
                        {campaign.status === 'active' ? (
                          <>
                            <Pause className="w-3.5 h-3.5" />
                            <span>Pause</span>
                          </>
                        ) : (
                          <>
                            <Play className="w-3.5 h-3.5" />
                            <span>{campaign.status === 'draft' ? 'Launch' : 'Resume'}</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => openEditModal(campaign)}
                        className="min-h-[36px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteCampaign(campaign.id)}
                        className="min-h-[36px] min-w-[36px] rounded-xl border border-slate-200 dark:border-slate-700 text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center justify-center cursor-pointer"
                        aria-label={`Delete ${campaign.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Create / Edit Ad Campaign Modal */}
      {isModalOpen && (
        <div
          {...backdropProps}
          onClick={closeModal}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in"
        >
          <div
            {...sheetProps}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-xl bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden max-h-[92dvh] flex flex-col"
          >
            <div {...handleProps} className="pt-3 pb-1 sm:hidden cursor-grab active:cursor-grabbing shrink-0">
              <div className="w-11 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto" />
            </div>

            <div {...handleProps} className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between shrink-0">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-emerald-500" />
                <span>{editingId ? 'Edit Ad Campaign' : 'Create Ad Campaign'}</span>
              </h3>
              <button
                type="button"
                onClick={closeModal}
                className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 pb-sheet sm:pb-5 space-y-3.5 overflow-y-auto">
              {/* Top Estimated Traffic & Impressions Forecast (Based on Real User Count) */}
              <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/[0.06] dark:bg-emerald-500/10 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-slate-600 dark:text-slate-300">
                  <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                    Est. Reach ({modalEstimate.totalUsers.toLocaleString()}{' '}
                    {modalEstimate.totalUsers === 1 ? 'user' : 'users'})
                  </span>
                  <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    ${modalEstimate.totalBudget.toLocaleString()} total · {objective}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/70 dark:border-slate-800 px-3 py-2.5">
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                      <TrendingUp className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                      <span>Estimated Traffic</span>
                    </div>
                    <div className="text-sm sm:text-base font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                      {formatRange(modalEstimate.minTraffic, modalEstimate.maxTraffic)}
                    </div>
                    <div className="text-[10px] font-mono tabular-nums text-slate-400 mt-0.5">
                      ~{formatRange(modalEstimate.dailyMinTraffic, modalEstimate.dailyMaxTraffic)} clicks/day
                    </div>
                  </div>
                  <div className="rounded-xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/70 dark:border-slate-800 px-3 py-2.5">
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                      <Eye className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                      <span>Estimated Impressions</span>
                    </div>
                    <div className="text-sm sm:text-base font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                      {formatRange(modalEstimate.minImpressions, modalEstimate.maxImpressions)}
                    </div>
                    <div className="text-[10px] font-mono tabular-nums text-slate-400 mt-0.5">
                      ~{formatRange(modalEstimate.dailyReachMin, modalEstimate.dailyReachMax)} users/day ({modalEstimate.audienceCoveragePct}%)
                    </div>
                  </div>
                </div>
              </div>

              {formError && (
                <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 text-xs">
                  {formError}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Campaign Name
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Spring Product Launch"
                  className="w-full min-h-[44px] px-3 py-2 text-base sm:text-xs rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Objective
                  </label>
                  <select
                    value={objective}
                    onChange={(e) => setObjective(e.target.value as AdObjective)}
                    className="w-full min-h-[44px] px-3 py-2 text-base sm:text-xs rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden"
                  >
                    {OBJECTIVES.map(obj => (
                      <option key={obj} value={obj}>
                        {obj}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Daily Budget (USD)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={dailyBudgetUsd}
                    onChange={(e) => setDailyBudgetUsd(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 text-base sm:text-xs rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white font-mono tabular-nums focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Duration (Days)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={durationDays}
                    onChange={(e) => setDurationDays(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 text-base sm:text-xs rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white font-mono tabular-nums focus:outline-hidden"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Target Topic / Hashtag
                  </label>
                  <input
                    type="text"
                    value={targetTopic}
                    onChange={(e) => setTargetTopic(e.target.value.replace(/^#/, ''))}
                    placeholder="DesignSystems"
                    className="w-full min-h-[44px] px-3 py-2 text-base sm:text-xs rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden"
                  />
                </div>

                {userPosts.length > 0 && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Boost Existing Post (Optional)
                    </label>
                    <select
                      value={promotedPostId}
                      onChange={(e) => handleSelectPromotedPost(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 text-base sm:text-xs rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden"
                    >
                      <option value="">Custom Ad Creative</option>
                      {userPosts.slice(0, 10).map(p => (
                        <option key={p.id} value={p.id}>
                          {(p.content || 'Media / Poll post').slice(0, 42)}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Ad Headline
                </label>
                <input
                  type="text"
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  placeholder="Headline shown on sponsored placement"
                  maxLength={90}
                  className="w-full min-h-[44px] px-3 py-2 text-base sm:text-xs rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Ad Copy
                </label>
                <textarea
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="Write your sponsored message..."
                  rows={2}
                  maxLength={240}
                  className="w-full p-3 text-base sm:text-xs rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden resize-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Destination URL
                  </label>
                  <input
                    type="url"
                    value={destinationUrl}
                    onChange={(e) => setDestinationUrl(e.target.value)}
                    placeholder="https://example.com"
                    className="w-full min-h-[44px] px-3 py-2 text-base sm:text-xs rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Call to Action
                  </label>
                  <select
                    value={ctaLabel}
                    onChange={(e) => setCtaLabel(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 text-base sm:text-xs rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden"
                  >
                    {CTA_OPTIONS.map(opt => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Sponsored Ad Preview */}
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5 bg-slate-50 dark:bg-slate-800/40 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <UserAvatar
                      src={currentUser.avatar}
                      name={currentUser.name}
                      className="w-7 h-7 rounded-full object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1 text-xs font-semibold text-slate-900 dark:text-white">
                        <span className="truncate">{currentUser.name}</span>
                        {currentUser.isVerified && <VerifiedBadge size="xs" />}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Sponsored · #{targetTopic.replace(/^#/, '') || 'General'}
                      </div>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-[11px] font-semibold shrink-0">
                    {ctaLabel}
                  </span>
                </div>
                <div className="text-xs font-semibold text-slate-900 dark:text-white">
                  {headline.trim() || name.trim() || 'Your ad headline preview'}
                </div>
                {body.trim() && (
                  <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                    {body.trim()}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleSaveCampaign('draft')}
                  className="min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Save Draft
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveCampaign('active')}
                  className="min-h-[44px] px-5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer shadow-xs"
                >
                  {editingId ? 'Save & Activate' : 'Launch Campaign'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
