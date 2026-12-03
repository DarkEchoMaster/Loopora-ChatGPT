import React, { useEffect, useMemo, useState } from 'react';
import { useSocial, VERIFICATION_FOLLOWER_THRESHOLD } from '../context/SocialContext';
import { LooporaLogo } from './LooporaLogo';
import { UserAvatar } from './UserAvatar';
import { VerifiedBadge } from './VerifiedBadge';
import {
  X,
  User,
  BarChart3,
  FolderClock,
  Bookmark,
  MessageSquare,
  Users,
  Compass,
  BadgeCheck,
  CalendarClock,
  Sun,
  Moon,
  ArrowLeftRight,
  LogOut,
  Plus,
  ChevronRight,
  MapPin,
  Link2,
  Clock,
  Lock
} from 'lucide-react';

interface ProfileMenuOverlayProps {
  isOpen: boolean;
  onClose: () => void;
}

const BUSINESS_VERIFICATION_CATEGORIES = [
  'Business',
  'Brand',
  'Creator',
  'Media',
  'Educator',
  'Public Figure'
] as const;

export const ProfileMenuOverlay: React.FC<ProfileMenuOverlayProps> = ({ isOpen, onClose }) => {
  const {
    currentUser,
    posts,
    draftPosts,
    notifications,
    conversations,
    communities,
    bookmarkFolders,
    analyticsEvents,
    getProfileVisits,
    setActiveTab,
    setViewingProfileUser,
    setIsCreatePostModalOpen,
    setIsDraftsModalOpen,
    setPostManagerTab,
    setAccountVerification,
    submitVerificationApplication,
    withdrawVerificationApplication,
    openAuthModal,
    signOut,
    theme,
    toggleTheme
  } = useSocial();

  const [isVerifyPanelOpen, setIsVerifyPanelOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>(
    currentUser?.verifiedCategory || 'Business'
  );
  const [verifyReason, setVerifyReason] = useState('');
  const [verifyProofUrl, setVerifyProofUrl] = useState('');
  const [verifyError, setVerifyError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (currentUser?.verifiedCategory) {
      setSelectedCategory(currentUser.verifiedCategory);
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose, currentUser?.verifiedCategory]);

  const metrics = useMemo(() => {
    if (!currentUser) {
      return {
        userPostsCount: 0,
        totalReach: 0,
        profileVisits: 0,
        engagementRate: 0,
        scheduledCount: 0,
        draftCount: 0,
        unreadNotifs: 0,
        unreadMessages: 0,
        joinedGroupsCount: 0
      };
    }

    const userPosts = posts.filter(p => p.author.id === currentUser.id);
    const totalLikes = userPosts.reduce((s, p) => s + p.likesCount, 0);
    const totalComments = userPosts.reduce((s, p) => s + p.commentsCount, 0);
    const totalReposts = userPosts.reduce((s, p) => s + p.repostsCount, 0);
    const totalBookmarks = userPosts.reduce((s, p) => s + p.bookmarksCount, 0);
    const totalEngagements = totalLikes + totalComments + totalReposts + totalBookmarks;

    const totalReach = analyticsEvents.filter(
      e => e.ownerId === currentUser.id && (e.type === 'post_view' || e.type === 'story_view')
    ).length;
    const profileVisits = getProfileVisits(currentUser.id);
    const engagementRate =
      totalReach > 0 ? Number(((totalEngagements / totalReach) * 100).toFixed(1)) : 0;

    const scheduledCount = draftPosts.filter(d => d.status === 'scheduled').length;
    const draftCount = draftPosts.filter(d => d.status === 'draft').length;
    const unreadNotifs = notifications.filter(n => !n.isRead).length;
    const unreadMessages = conversations.reduce(
      (acc, c) => acc + c.messages.filter(m => m.receiverId === currentUser.id && !m.isRead).length,
      0
    );
    const joinedGroupsCount = communities.filter(g => g.memberIds.includes(currentUser.id)).length;

    return {
      userPostsCount: userPosts.length,
      totalReach,
      profileVisits,
      engagementRate,
      scheduledCount,
      draftCount,
      unreadNotifs,
      unreadMessages,
      joinedGroupsCount
    };
  }, [currentUser, posts, draftPosts, notifications, conversations, communities, analyticsEvents, getProfileVisits]);

  if (!isOpen || !currentUser) return null;

  const navigateTab = (
    tab: 'feed' | 'explore' | 'groups' | 'messages' | 'bookmarks' | 'analytics' | 'business' | 'profile'
  ) => {
    if (tab === 'profile') {
      setViewingProfileUser(currentUser);
    }
    setActiveTab(tab);
    onClose();
  };

  const openPostManager = (tab: 'activity' | 'scheduled' | 'draft') => {
    setPostManagerTab(tab);
    setIsDraftsModalOpen(true);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Profile and workspace menu"
      className="fixed inset-0 z-50 w-full h-dvh bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 overflow-y-auto animate-in fade-in duration-150 flex flex-col"
    >
      {/* Top Bar */}
      <header className="sticky top-0 z-10 w-full border-b border-slate-200/80 dark:border-slate-800 bg-white/95 dark:bg-slate-950/95 backdrop-blur-md pt-safe">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 h-14 sm:h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <LooporaLogo size="sm" />
            <span className="text-slate-300 dark:text-slate-700 hidden sm:inline" aria-hidden="true">/</span>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400 hidden sm:inline truncate">
              Account &amp; Workspace
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer transition-colors"
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-amber-400" />
                  <span className="hidden sm:inline">Light Mode</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 text-slate-600" />
                  <span className="hidden sm:inline">Dark Mode</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close profile menu"
              className="min-w-[44px] min-h-[44px] sm:min-w-[40px] sm:min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Full-Width Menu Content */}
      <div className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-8 pt-6 sm:pt-8 pb-16 sm:pb-20 space-y-8">
        {/* Account Overview Strip */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-start sm:items-center gap-4 min-w-0">
            <UserAvatar
              src={currentUser.avatar}
              name={currentUser.name}
              className="w-16 h-16 sm:w-18 sm:h-18 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
            />
            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white tracking-tight truncate">
                  {currentUser.name}
                </h2>
                {currentUser.isVerified && (
                  <VerifiedBadge
                    size="sm"
                    title={
                      currentUser.verifiedCategory
                        ? `Verified · ${currentUser.verifiedCategory}`
                        : 'Verified account'
                    }
                  />
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  @{currentUser.handle}
                </span>
                {currentUser.verifiedCategory && currentUser.isVerified && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                      {currentUser.verifiedCategory}
                    </span>
                  </>
                )}
                {currentUser.location && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3 h-3" />
                      {currentUser.location}
                    </span>
                  </>
                )}
                {currentUser.website && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <Link2 className="w-3 h-3" />
                      {currentUser.website}
                    </span>
                  </>
                )}
              </div>

              {currentUser.bio && (
                <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 max-w-2xl pt-0.5">
                  {currentUser.bio}
                </p>
              )}

              <div className="flex items-center gap-4 pt-1 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                <span>
                  <strong className="text-slate-900 dark:text-white">{metrics.userPostsCount}</strong>{' '}
                  posts
                </span>
                <span>
                  <strong className="text-slate-900 dark:text-white">
                    {currentUser.followersCount.toLocaleString()}
                  </strong>{' '}
                  followers
                </span>
                <span>
                  <strong className="text-slate-900 dark:text-white">
                    {currentUser.followingCount.toLocaleString()}
                  </strong>{' '}
                  following
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => navigateTab('profile')}
              className="min-h-[44px] sm:min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
            >
              <User className="w-4 h-4" />
              <span>View Profile</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                setIsCreatePostModalOpen(true);
              }}
              className="min-h-[44px] sm:min-h-[40px] px-4 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-100 text-xs font-semibold flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>New Post</span>
            </button>
          </div>
        </section>

        {/* Analytics, Publishing & Verification */}
        <section className="space-y-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Insights &amp; Creator Tools
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Track post performance, manage scheduled releases, and configure account verification.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {/* Engagement Analytics */}
            <button
              type="button"
              onClick={() => navigateTab('analytics')}
              className="text-left bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:border-emerald-400 dark:hover:border-emerald-700 rounded-2xl p-4 sm:p-5 transition-colors cursor-pointer flex flex-col justify-between gap-4 group"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                    <BarChart3 className="w-4 h-4" />
                  </span>
                  <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-500 transition-colors" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">
                    Analytics
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Post reach, profile visits, follower growth, and top performers.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
                <div>
                  <div className="text-[11px] text-slate-400">Reach</div>
                  <div className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                    {metrics.totalReach.toLocaleString()}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-400">Visits</div>
                  <div className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                    {metrics.profileVisits.toLocaleString()}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-400">Engage</div>
                  <div className="font-mono font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                    {metrics.engagementRate}%
                  </div>
                </div>
              </div>
            </button>

            {/* Scheduled Campaigns & Content Queue */}
            <button
              type="button"
              onClick={() => openPostManager('scheduled')}
              className="text-left bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:border-emerald-400 dark:hover:border-emerald-700 rounded-2xl p-4 sm:p-5 transition-colors cursor-pointer flex flex-col justify-between gap-4 group"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="w-9 h-9 rounded-xl bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center">
                    <CalendarClock className="w-4 h-4" />
                  </span>
                  <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-500 transition-colors" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">
                    Scheduled Publishing
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Manage timed releases, saved drafts, and campaign timing.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
                <div>
                  <div className="text-[11px] text-slate-400">Scheduled</div>
                  <div className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                    {metrics.scheduledCount}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-400">Drafts</div>
                  <div className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                    {metrics.draftCount}
                  </div>
                </div>
              </div>
            </button>

            {/* Business & Brand Verification */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                    <BadgeCheck className="w-4 h-4" />
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCategory(
                        currentUser.verificationApplication?.category || currentUser.verifiedCategory || 'Business'
                      );
                      setVerifyReason(currentUser.verificationApplication?.reason || '');
                      setVerifyProofUrl(currentUser.verificationApplication?.websiteOrProof || currentUser.website || '');
                      setVerifyError(null);
                      setIsVerifyPanelOpen(prev => !prev);
                    }}
                    className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                  >
                    {isVerifyPanelOpen
                      ? 'Done'
                      : currentUser.isVerified
                        ? 'Configure'
                        : currentUser.verificationApplication?.status === 'pending'
                          ? 'View Status'
                          : currentUser.followersCount > VERIFICATION_FOLLOWER_THRESHOLD
                            ? 'Apply'
                            : 'Eligibility'}
                  </button>
                </div>
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">
                    Verified Account Status
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {currentUser.isVerified
                      ? `Verified as ${currentUser.verifiedCategory || 'Creator'} across posts and search.`
                      : currentUser.verificationApplication?.status === 'pending'
                        ? `Application submitted (${currentUser.verificationApplication.category}) — pending review.`
                        : currentUser.followersCount > VERIFICATION_FOLLOWER_THRESHOLD
                          ? 'You have over 10,000 followers and can submit an application for verification.'
                          : 'Requires over 10,000 followers before submitting a verification application.'}
                  </p>
                </div>
              </div>

              {isVerifyPanelOpen ? (
                currentUser.isVerified ? (
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                    <div className="grid grid-cols-3 gap-1.5">
                      {BUSINESS_VERIFICATION_CATEGORIES.map(cat => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setSelectedCategory(cat)}
                          className={`min-h-[32px] px-2 rounded-lg text-[11px] font-medium border cursor-pointer transition-colors ${
                            selectedCategory === cat
                              ? 'bg-emerald-600 text-white border-emerald-600'
                              : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          await setAccountVerification(false);
                          setIsVerifyPanelOpen(false);
                        }}
                        className="min-h-[36px] px-3 rounded-lg border border-rose-200 dark:border-rose-900/60 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                      >
                        Remove
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await setAccountVerification(true, selectedCategory);
                          setIsVerifyPanelOpen(false);
                        }}
                        className="flex-1 min-h-[36px] px-3 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold hover:bg-slate-800 dark:hover:bg-slate-100 cursor-pointer"
                      >
                        Update Badge
                      </button>
                    </div>
                  </div>
                ) : currentUser.followersCount <= VERIFICATION_FOLLOWER_THRESHOLD ? (
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                    <div className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200">
                      <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>
                        {(VERIFICATION_FOLLOWER_THRESHOLD + 1 - currentUser.followersCount).toLocaleString()} more followers needed
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-500"
                        style={{
                          width: `${Math.min(
                            100,
                            Math.max(3, Math.round((currentUser.followersCount / (VERIFICATION_FOLLOWER_THRESHOLD + 1)) * 100))
                          )}%`
                        }}
                      />
                    </div>
                    <div className="text-[11px] font-mono tabular-nums text-slate-400">
                      {currentUser.followersCount.toLocaleString()} / 10,001 followers
                    </div>
                  </div>
                ) : currentUser.verificationApplication?.status === 'pending' ? (
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                    <div className="flex items-center justify-between text-xs text-amber-700 dark:text-amber-300 font-medium">
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5" />
                        <span>Pending Review</span>
                      </span>
                      <span className="font-mono text-[11px]">{currentUser.verificationApplication.submittedAt}</span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                      {currentUser.verificationApplication.reason}
                    </p>
                    <button
                      type="button"
                      onClick={async () => {
                        await withdrawVerificationApplication();
                        setIsVerifyPanelOpen(false);
                      }}
                      className="w-full min-h-[34px] px-3 rounded-lg border border-rose-200 dark:border-rose-900/60 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                    >
                      Withdraw Application
                    </button>
                  </div>
                ) : (
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                    {verifyError && (
                      <div className="p-2 rounded-lg bg-rose-500/10 border border-rose-500/20 text-[11px] text-rose-600 dark:text-rose-400">
                        {verifyError}
                      </div>
                    )}
                    <div className="grid grid-cols-3 gap-1.5">
                      {BUSINESS_VERIFICATION_CATEGORIES.map(cat => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setSelectedCategory(cat)}
                          className={`min-h-[32px] px-2 rounded-lg text-[11px] font-medium border cursor-pointer transition-colors ${
                            selectedCategory === cat
                              ? 'bg-emerald-600 text-white border-emerald-600'
                              : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>
                    <textarea
                      value={verifyReason}
                      onChange={(e) => {
                        setVerifyReason(e.target.value);
                        if (verifyError) setVerifyError(null);
                      }}
                      placeholder="Briefly describe your account or brand..."
                      rows={2}
                      maxLength={280}
                      className="w-full p-2.5 text-xs rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden resize-none"
                    />
                    <input
                      type="url"
                      value={verifyProofUrl}
                      onChange={(e) => setVerifyProofUrl(e.target.value)}
                      placeholder="Official link (optional)"
                      className="w-full min-h-[36px] px-2.5 py-1.5 text-xs rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await submitVerificationApplication({
                          category: selectedCategory,
                          reason: verifyReason,
                          websiteOrProof: verifyProofUrl
                        });
                        if (!res.success) {
                          setVerifyError(res.error || 'Could not submit application.');
                          return;
                        }
                        setIsVerifyPanelOpen(false);
                      }}
                      className="w-full min-h-[36px] px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
                    >
                      Submit Application
                    </button>
                  </div>
                )
              ) : (
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                  <span className="text-slate-500 dark:text-slate-400">
                    {currentUser.isVerified
                      ? 'Active'
                      : currentUser.verificationApplication?.status === 'pending'
                        ? 'Pending Review'
                        : currentUser.followersCount > VERIFICATION_FOLLOWER_THRESHOLD
                          ? 'Eligible'
                          : `${currentUser.followersCount.toLocaleString()} / 10,001`}
                  </span>
                  <span className="font-medium text-slate-800 dark:text-slate-200">
                    {currentUser.isVerified
                      ? currentUser.verifiedCategory || 'Creator'
                      : currentUser.verificationApplication?.status === 'pending'
                        ? currentUser.verificationApplication.category
                        : currentUser.followersCount > VERIFICATION_FOLLOWER_THRESHOLD
                          ? 'Ready to Apply'
                          : 'Followers Required'}
                  </span>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Workspace & Navigation */}
        <section className="space-y-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Workspace &amp; Activity
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Jump directly to any part of your Loopora account.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => openPostManager('activity')}
              className="text-left bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 rounded-2xl p-4 flex items-center justify-between gap-3 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <FolderClock className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                    Post Manager
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    Activity · Scheduled · Drafts
                  </div>
                </div>
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                {metrics.unreadNotifs + draftPosts.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => navigateTab('bookmarks')}
              className="text-left bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 rounded-2xl p-4 flex items-center justify-between gap-3 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0">
                  <Bookmark className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                    Saved Bookmarks
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    Collections &amp; saved posts
                  </div>
                </div>
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                {bookmarkFolders.length} folders
              </span>
            </button>

            <button
              type="button"
              onClick={() => navigateTab('messages')}
              className="text-left bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 rounded-2xl p-4 flex items-center justify-between gap-3 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0">
                  <MessageSquare className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                    Direct Messages
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    Conversations &amp; replies
                  </div>
                </div>
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                {metrics.unreadMessages > 0 ? `${metrics.unreadMessages} unread` : `${conversations.length}`}
              </span>
            </button>

            <button
              type="button"
              onClick={() => navigateTab('groups')}
              className="text-left bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 rounded-2xl p-4 flex items-center justify-between gap-3 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0">
                  <Users className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                    Groups
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    Joined spaces &amp; group activity
                  </div>
                </div>
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                {metrics.joinedGroupsCount} joined
              </span>
            </button>

            <button
              type="button"
              onClick={() => navigateTab('explore')}
              className="text-left bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 rounded-2xl p-4 flex items-center justify-between gap-3 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0">
                  <Compass className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                    Explore
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    Trending topics &amp; verified posts
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => navigateTab('profile')}
              className="text-left bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 rounded-2xl p-4 flex items-center justify-between gap-3 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0">
                  <User className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                    Profile &amp; Settings
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    Bio, avatar, banner &amp; contact info
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>
          </div>
        </section>

        {/* Session Actions */}
        <section className="pt-4 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] sm:pb-8 border-t border-slate-200/80 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Signed in as <span className="font-medium text-slate-700 dark:text-slate-200">@{currentUser.handle}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                onClose();
                openAuthModal('signin');
              }}
              className="min-h-[42px] px-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-2 cursor-pointer transition-colors"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              <span>Switch Account</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                signOut();
              }}
              className="min-h-[42px] px-4 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-white dark:bg-slate-900 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-xs font-semibold text-rose-600 dark:text-rose-400 flex items-center gap-2 cursor-pointer transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};
