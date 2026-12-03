import React, { useEffect, useMemo, useRef } from 'react';
import { useSocial } from '../context/SocialContext';
import { AdCampaign } from '../types';
import { StoriesBar } from './StoriesBar';
import { CreatePostBox } from './CreatePostBox';
import { PostCard } from './PostCard';
import { UserAvatar } from './UserAvatar';
import { VerifiedBadge } from './VerifiedBadge';
import { rankForYouPosts } from '../utils/discoveryAlgorithm';
import { Hash, Plus, PenSquare, ExternalLink, Megaphone } from 'lucide-react';

const SponsoredAdCard: React.FC<{
  campaign: AdCampaign;
}> = ({ campaign }) => {
  const { allUsers, recordAdImpression, recordAdClick, showToast } = useSocial();
  const cardRef = useRef<HTMLDivElement>(null);

  const advertiser = allUsers.find(u => u.id === campaign.ownerId);

  useEffect(() => {
    const el = cardRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          if (!timer) {
            timer = setTimeout(() => {
              recordAdImpression(campaign.id);
              observer.disconnect();
            }, 350);
          }
        } else if (timer) {
          clearTimeout(timer);
          timer = null;
        }
      },
      { threshold: 0.45 }
    );
    observer.observe(el);
    return () => {
      if (timer) clearTimeout(timer);
      observer.disconnect();
    };
  }, [campaign.id, recordAdImpression]);

  const handleCtaClick = () => {
    recordAdClick(campaign.id);
    if (campaign.destinationUrl) {
      showToast(`Visit ${campaign.destinationUrl}`);
    } else {
      showToast(`${campaign.ctaLabel} · ${campaign.headline}`);
    }
  };

  return (
    <div
      ref={cardRef}
      className="bg-white dark:bg-slate-900 border border-emerald-500/25 dark:border-emerald-500/20 rounded-2xl p-4 sm:p-5 shadow-xs space-y-2.5"
    >
      <div className="flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <UserAvatar
            src={advertiser?.avatar || ''}
            name={advertiser?.name || campaign.name}
            className="w-9 h-9 rounded-full object-cover border border-slate-200 dark:border-slate-800 shrink-0"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-white">
              <span className="truncate">{advertiser?.name || campaign.name}</span>
              {advertiser?.isVerified && <VerifiedBadge size="sm" />}
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
              <Megaphone className="w-3 h-3 text-emerald-500 shrink-0" />
              <span>Sponsored</span>
              <span aria-hidden="true">·</span>
              <span>#{campaign.targetTopic}</span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={handleCtaClick}
          className="min-h-[36px] px-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
        >
          <span>{campaign.ctaLabel}</span>
          {campaign.destinationUrl && <ExternalLink className="w-3 h-3" />}
        </button>
      </div>

      <div className="text-sm font-semibold text-slate-900 dark:text-white">
        {campaign.headline}
      </div>
      {campaign.body && (
        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          {campaign.body}
        </p>
      )}
    </div>
  );
};

export const FeedView: React.FC = () => {
  const {
    posts,
    allUsers,
    comments,
    conversations,
    adCampaigns,
    feedFilter,
    setFeedFilter,
    followingIds,
    savedContactNumbers,
    currentUser,
    selectedTag,
    setSelectedTag,
    setIsCreatePostModalOpen,
    openAuthModal,
    isAuthenticated
  } = useSocial();

  const activeCampaigns = useMemo(
    () => adCampaigns.filter(c => c.status === 'active'),
    [adCampaigns]
  );

  const rankedForYou = useMemo(() => {
    return rankForYouPosts({
      posts,
      currentUser,
      allUsers,
      followingIds,
      comments,
      conversations,
      contactNumbers: savedContactNumbers
    });
  }, [posts, currentUser, allUsers, followingIds, comments, conversations, savedContactNumbers]);

  const filteredPosts = useMemo(() => {
    const baseList =
      feedFilter === 'for-you'
        ? rankedForYou.map(item => item.post)
        : posts;

    return baseList.filter(post => {
      if (selectedTag) {
        const matchesTag =
          post.tags?.some(t => t.toLowerCase() === selectedTag.toLowerCase()) ||
          post.content.toLowerCase().includes(`#${selectedTag.toLowerCase()}`);
        if (!matchesTag) return false;
      }

      if (feedFilter === 'following') {
        const isFromFollowed =
          followingIds.includes(post.author.id) ||
          (currentUser && post.author.id === currentUser.id);
        if (!isFromFollowed) return false;
      }

      if (feedFilter === 'media') {
        return post.images && post.images.length > 0;
      }

      return true;
    });
  }, [rankedForYou, posts, feedFilter, followingIds, currentUser, selectedTag]);

  return (
    <div className="w-full">
      <h1 className="sr-only">Loopora Social Feed, Stories &amp; Community Updates</h1>
      {/* Stories Bar */}
      <StoriesBar />

      {/* Post Creator Box */}
      <CreatePostBox />

      {/* Selected Tag Clear Banner */}
      {selectedTag && (
        <div className="flex items-center justify-between p-3 mb-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/60 dark:border-emerald-800 text-xs">
          <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300 font-medium min-w-0">
            <Hash className="w-4 h-4 shrink-0" />
            <span className="truncate">Showing posts tagged #{selectedTag}</span>
          </div>
          <button
            onClick={() => setSelectedTag(null)}
            className="min-h-[36px] px-2 text-emerald-700 dark:text-emerald-400 hover:underline font-semibold cursor-pointer shrink-0"
          >
            Clear tag
          </button>
        </div>
      )}

      {/* Feed Filter Segmented Controls */}
      <div className="flex items-center justify-between gap-2 mb-4 pb-2 border-b border-slate-200/70 dark:border-slate-800/80">
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-xl overflow-x-auto scrollbar-none">
          <button
            onClick={() => setFeedFilter('for-you')}
            className={`min-h-[38px] sm:min-h-[32px] px-3 sm:px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
              feedFilter === 'for-you'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs'
                : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            For You
          </button>
          <button
            onClick={() => setFeedFilter('following')}
            className={`min-h-[38px] sm:min-h-[32px] px-3 sm:px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
              feedFilter === 'following'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs'
                : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Following
          </button>
          <button
            onClick={() => setFeedFilter('media')}
            className={`min-h-[38px] sm:min-h-[32px] px-3 sm:px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
              feedFilter === 'media'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-2xs'
                : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Media
          </button>
        </div>

        <span className="text-[11px] text-slate-400 font-mono tabular-nums whitespace-nowrap shrink-0">
          {filteredPosts.length} {filteredPosts.length === 1 ? 'post' : 'posts'}
        </span>
      </div>

      {/* Posts Stream */}
      <div className="w-full space-y-3 sm:space-y-4">
        {activeCampaigns.length > 0 && (
          <SponsoredAdCard campaign={activeCampaigns[0]} />
        )}

        {filteredPosts.length === 0 ? (
          <div className="text-center py-14 sm:py-16 px-5 sm:px-6 bg-white dark:bg-slate-900 rounded-2xl sm:rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto mb-3">
              <PenSquare className="w-6 h-6 stroke-[1.8]" />
            </div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              There are currently no posts on Loopora
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto leading-relaxed">
              Your platform database is ready. Be the first to publish a post, share a photo, or start a poll!
            </p>
            <div className="mt-5 flex items-center justify-center gap-3">
              {isAuthenticated ? (
                <button
                  onClick={() => setIsCreatePostModalOpen(true)}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs active:scale-[0.98]"
                >
                  <Plus className="w-4 h-4" />
                  <span>Create First Post</span>
                </button>
              ) : (
                <button
                  onClick={() => openAuthModal('signup')}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs active:scale-[0.98]"
                >
                  <Plus className="w-4 h-4" />
                  <span>Create Account to Post</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          filteredPosts.map((post) => <PostCard key={post.id} post={post} />)
        )}
      </div>

    </div>
  );
};
