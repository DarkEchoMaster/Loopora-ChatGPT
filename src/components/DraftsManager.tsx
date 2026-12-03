import React, { useState, useEffect, useMemo } from 'react';
import { useSocial } from '../context/SocialContext';
import { useSwipeDownSheet } from '../hooks/useSwipeDownSheet';
import { DraftPost } from '../types';
import { UserAvatar } from './UserAvatar';
import { VerifiedBadge } from './VerifiedBadge';
import {
  formatScheduledDateTime,
  formatScheduleCountdown,
  formatRelativeUpdated
} from '../utils/scheduleTime';
import {
  FileEdit,
  Send,
  Trash2,
  Edit3,
  Clock,
  X,
  Plus,
  Image as ImageIcon,
  FileText,
  Heart,
  MessageCircle,
  UserPlus,
  Repeat2,
  CheckCheck,
  Activity
} from 'lucide-react';
import { CommunityPollIcon, SchedulePostIcon } from './ComposerIcons';

interface DraftsListViewProps {
  compact?: boolean;
  onComposeNew?: () => void;
  onCloseModal?: () => void;
}

export const DraftsListView: React.FC<DraftsListViewProps> = ({ compact, onComposeNew, onCloseModal }) => {
  const {
    draftPosts,
    openComposerWithDraft,
    publishDraftNow,
    moveScheduledToDraft,
    deleteDraftPost,
    setIsCreatePostModalOpen,
    setEditingDraft,
    setOpenScheduleForDraft,
    postManagerTab,
    setPostManagerTab,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    allUsers,
    posts,
    setActiveCommentPost,
    setViewingProfileUser,
    setActiveTab
  } = useSocial();

  const [activityFilter, setActivityFilter] = useState<'all' | 'unread'>('all');
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 15000);
    return () => clearInterval(id);
  }, []);

  const scheduledItems = useMemo(
    () =>
      draftPosts
        .filter(d => d.status === 'scheduled')
        .sort((a, b) => (a.scheduledForMs || 0) - (b.scheduledForMs || 0)),
    [draftPosts]
  );

  const draftItems = useMemo(
    () =>
      draftPosts
        .filter(d => d.status === 'draft')
        .sort((a, b) => b.updatedAtMs - a.updatedAtMs),
    [draftPosts]
  );

  const unreadNotifCount = useMemo(
    () => notifications.filter(n => !n.isRead).length,
    [notifications]
  );

  const filteredActivity = useMemo(
    () => notifications.filter(n => (activityFilter === 'unread' ? !n.isRead : true)),
    [notifications, activityFilter]
  );

  const visibleItems: DraftPost[] = useMemo(() => {
    if (postManagerTab === 'scheduled') return scheduledItems;
    if (postManagerTab === 'draft') return draftItems;
    return [];
  }, [postManagerTab, scheduledItems, draftItems]);

  const handleCompose = () => {
    if (onComposeNew) {
      onComposeNew();
      return;
    }
    setEditingDraft(null);
    setOpenScheduleForDraft(false);
    setIsCreatePostModalOpen(true);
  };

  const getNotifIcon = (type: string) => {
    switch (type) {
      case 'like':
        return <Heart className="w-3.5 h-3.5 fill-rose-500 text-rose-500" />;
      case 'comment':
        return <MessageCircle className="w-3.5 h-3.5 text-emerald-500" />;
      case 'follow':
        return <UserPlus className="w-3.5 h-3.5 text-indigo-500" />;
      case 'repost':
        return <Repeat2 className="w-3.5 h-3.5 text-emerald-500" />;
      default:
        return null;
    }
  };

  const getNotifLabel = (type: string) => {
    switch (type) {
      case 'like':
        return 'liked your post';
      case 'comment':
        return 'replied to your post';
      case 'follow':
        return 'started following you';
      case 'repost':
        return 'reposted your insight';
      default:
        return 'interacted with you';
    }
  };

  const handleClickNotif = (notif: typeof notifications[0]) => {
    markNotificationRead(notif.id);
    if (onCloseModal) {
      onCloseModal();
    }
    if (notif.postId) {
      const targetPost = posts.find(p => p.id === notif.postId);
      if (targetPost) {
        setActiveCommentPost(targetPost);
      }
    } else {
      setViewingProfileUser(notif.actor);
      setActiveTab('profile');
    }
  };

  return (
    <div className="space-y-3">
      {/* Navigation Bar */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl">
          <button
            type="button"
            onClick={() => setPostManagerTab('activity')}
            className={`min-h-[36px] sm:min-h-[32px] px-3 py-1 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
              postManagerTab === 'activity'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <span>Activity</span>
            {unreadNotifCount > 0 ? (
              <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-emerald-500 text-white leading-none">
                {unreadNotifCount}
              </span>
            ) : (
              <span className="font-mono tabular-nums opacity-75">({notifications.length})</span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setPostManagerTab('scheduled')}
            className={`min-h-[36px] sm:min-h-[32px] px-3 py-1 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
              postManagerTab === 'scheduled'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Scheduled ({scheduledItems.length})
          </button>
          <button
            type="button"
            onClick={() => setPostManagerTab('draft')}
            className={`min-h-[36px] sm:min-h-[32px] px-3 py-1 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
              postManagerTab === 'draft'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Drafts ({draftItems.length})
          </button>
        </div>

        <button
          type="button"
          onClick={handleCompose}
          className="min-h-[36px] px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-100 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Post</span>
        </button>
      </div>

      {/* Activity Tab Content */}
      {postManagerTab === 'activity' ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/70 rounded-lg text-[11px]">
              <button
                type="button"
                onClick={() => setActivityFilter('all')}
                className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer transition-colors ${
                  activityFilter === 'all'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                All ({notifications.length})
              </button>
              <button
                type="button"
                onClick={() => setActivityFilter('unread')}
                className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer transition-colors ${
                  activityFilter === 'unread'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                Unread ({unreadNotifCount})
              </button>
            </div>

            {unreadNotifCount > 0 && (
              <button
                type="button"
                onClick={markAllNotificationsRead}
                className="min-h-[32px] px-2.5 rounded-lg text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>Mark all read</span>
              </button>
            )}
          </div>

          {filteredActivity.length === 0 ? (
            <div className="text-center py-10 px-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800">
              <div className="w-11 h-11 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 flex items-center justify-center mx-auto mb-3">
                <Activity className="w-5 h-5" />
              </div>
              <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                {activityFilter === 'unread' ? 'No unread post activity' : 'No post activity yet'}
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-xs mx-auto leading-relaxed">
                Likes, replies, reposts, and new followers on your posts will appear here.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800/60 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden">
              {filteredActivity.map((notif) => {
                const actor = allUsers.find(u => u.id === notif.actor.id) || notif.actor;
                return (
                  <div
                    key={notif.id}
                    onClick={() => handleClickNotif(notif)}
                    className={`min-h-[58px] py-3 px-3.5 flex items-start gap-3 transition-colors cursor-pointer ${
                      !notif.isRead
                        ? 'bg-emerald-500/5 dark:bg-emerald-500/10 hover:bg-emerald-500/10'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <div className="relative shrink-0">
                      <UserAvatar
                        src={actor.avatar}
                        name={actor.name}
                        className="w-9 h-9 rounded-full object-cover border border-slate-200 dark:border-slate-700"
                      />
                      <div className="absolute -bottom-1 -right-1 w-4.5 h-4.5 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-center shadow-xs">
                        {getNotifIcon(notif.type)}
                      </div>
                    </div>

                    <div className="flex-1 min-w-0 text-xs">
                      <div className="leading-relaxed">
                        <span className="inline-flex items-center gap-1 font-semibold text-slate-900 dark:text-white mr-1.5 align-bottom">
                          <span>{actor.name}</span>
                          {actor.isVerified && <VerifiedBadge size="xs" />}
                        </span>
                        <span className="text-slate-600 dark:text-slate-300">
                          {getNotifLabel(notif.type)}
                        </span>
                        <span className="text-slate-400 mx-1.5" aria-hidden="true">·</span>
                        <span className="text-slate-400 font-mono text-[11px]">
                          {notif.createdAt}
                        </span>
                      </div>

                      {notif.postSnippet && (
                        <p className="mt-1 text-slate-500 dark:text-slate-400 italic line-clamp-1">
                          "{notif.postSnippet}"
                        </p>
                      )}
                    </div>

                    {!notif.isRead && (
                      <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0 mt-2" />
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : visibleItems.length === 0 ? (
        <div
          className={`text-center ${compact ? 'py-10 px-4' : 'py-12 px-6'} bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800`}
        >
          <div className="w-11 h-11 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 flex items-center justify-center mx-auto mb-3">
            {postManagerTab === 'scheduled' ? (
              <SchedulePostIcon className="w-5 h-5" />
            ) : (
              <FileText className="w-5 h-5" />
            )}
          </div>
          <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
            {postManagerTab === 'scheduled' ? 'No scheduled posts' : 'No saved drafts'}
          </h4>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-xs mx-auto leading-relaxed">
            {postManagerTab === 'scheduled'
              ? 'Pick a future date and time in the post composer to schedule posts automatically.'
              : 'Save works-in-progress as drafts or schedule posts for later right from the composer.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {visibleItems.map((item) => {
            const isScheduled = item.status === 'scheduled' && typeof item.scheduledForMs === 'number';
            return (
              <div
                key={item.id}
                className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 shadow-xs space-y-3"
              >
                {/* Status & Timing Metadata */}
                <div className="flex items-center justify-between gap-2 text-xs">
                  {isScheduled ? (
                    <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-medium min-w-0 flex-wrap">
                      <SchedulePostIcon className="w-4 h-4 shrink-0" />
                      <span className="truncate">
                        Scheduled · {formatScheduledDateTime(item.scheduledForMs!)}
                      </span>
                      <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
                      <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400 font-normal">
                        {formatScheduleCountdown(item.scheduledForMs!, nowMs)}
                      </span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400 min-w-0 flex-wrap">
                      <FileEdit className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                      <span className="font-medium text-slate-700 dark:text-slate-300">Draft</span>
                      <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
                      <span>{formatRelativeUpdated(item.updatedAtMs, nowMs)}</span>
                    </div>
                  )}
                </div>

                {/* Post Content Preview */}
                {item.content.trim() ? (
                  <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-line break-words">
                    {item.content}
                  </p>
                ) : (
                  <p className="text-xs italic text-slate-400">
                    No caption text — attachment only
                  </p>
                )}

                {/* Media Thumbnails */}
                {item.images && item.images.length > 0 && (
                  <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    {item.images.map((img, idx) => (
                      <div
                        key={idx}
                        className="w-16 h-16 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 shrink-0 bg-slate-100 dark:bg-slate-800"
                      >
                        <img
                          src={img}
                          alt={`Draft attachment ${idx + 1}`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    ))}
                    <span className="text-[11px] text-slate-400 flex items-center gap-1 pl-1 shrink-0">
                      <ImageIcon className="w-3.5 h-3.5" />
                      <span>{item.images.length}</span>
                    </span>
                  </div>
                )}

                {/* Poll Preview */}
                {item.poll && (
                  <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70 rounded-xl px-3 py-2">
                    <CommunityPollIcon className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span className="font-medium truncate">{item.poll.question}</span>
                    <span className="text-slate-400 shrink-0 font-mono tabular-nums">
                      ({item.poll.options.length} options)
                    </span>
                  </div>
                )}

                {/* Actions Row */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openComposerWithDraft(item)}
                      className="min-h-[40px] sm:min-h-[34px] px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>{isScheduled ? 'Edit / Reschedule' : 'Edit'}</span>
                    </button>

                    {isScheduled ? (
                      <button
                        type="button"
                        onClick={() => moveScheduledToDraft(item.id)}
                        className="min-h-[40px] sm:min-h-[34px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-600 dark:text-slate-300 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <FileEdit className="w-3.5 h-3.5" />
                        <span>Move to Draft</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openComposerWithDraft(item, { openSchedule: true })}
                        className="min-h-[40px] sm:min-h-[34px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-600 dark:text-slate-300 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Clock className="w-3.5 h-3.5 text-emerald-500" />
                        <span>Schedule</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => deleteDraftPost(item.id)}
                      className="min-h-[40px] min-w-[40px] sm:min-h-[34px] sm:min-w-[34px] px-2.5 py-1.5 rounded-xl text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center justify-center transition-colors cursor-pointer"
                      aria-label="Delete draft"
                      title="Delete"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => publishDraftNow(item.id)}
                    className="min-h-[40px] sm:min-h-[34px] px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs whitespace-nowrap"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Publish Now</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const DraftsModal: React.FC = () => {
  const {
    isDraftsModalOpen,
    setIsDraftsModalOpen,
    setEditingDraft,
    setOpenScheduleForDraft,
    setIsCreatePostModalOpen
  } = useSocial();

  const onClose = () => setIsDraftsModalOpen(false);

  const { sheetProps, handleProps, backdropProps } = useSwipeDownSheet({
    onClose,
    enabled: isDraftsModalOpen
  });

  if (!isDraftsModalOpen) return null;

  return (
    <div
      {...backdropProps}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in"
    >
      <div
        {...sheetProps}
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-xl max-h-[88dvh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden"
      >
        {/* Mobile Swipe Handle */}
        <div {...handleProps} className="pt-2.5 pb-1 sm:hidden cursor-grab active:cursor-grabbing shrink-0">
          <div className="w-11 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto" />
        </div>

        {/* Header */}
        <div {...handleProps} className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <SchedulePostIcon className="w-[18px] h-[18px] text-emerald-500 shrink-0" />
            <h3 className="text-base font-semibold text-slate-900 dark:text-white truncate">
              Post Manager
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            aria-label="Close Post Manager"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-4 sm:p-5 overflow-y-auto flex-1 pb-sheet">
          <DraftsListView
            compact
            onCloseModal={onClose}
            onComposeNew={() => {
              setIsDraftsModalOpen(false);
              setEditingDraft(null);
              setOpenScheduleForDraft(false);
              setIsCreatePostModalOpen(true);
            }}
          />
        </div>
      </div>
    </div>
  );
};
