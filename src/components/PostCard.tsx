import React, { useState, useRef, useEffect } from 'react';
import { useSocial } from '../context/SocialContext';
import { Post } from '../types';
import { UserAvatar } from './UserAvatar';
import { VerifiedBadge } from './VerifiedBadge';
import { FormattedText } from '../utils/formattedText';
import { GroupIconBadge } from '../utils/groupVisuals';
import { censorText } from '../utils/contentModeration';
import {
  Heart,
  MessageCircle,
  Repeat2,
  Bookmark,
  Share2,
  MoreHorizontal,
  Trash2,
  Check,
  Link2,
  ExternalLink
} from 'lucide-react';

interface PostCardProps {
  post: Post;
  extraFooter?: React.ReactNode;
}

export const PostCard: React.FC<PostCardProps> = ({ post, extraFooter }) => {
  const {
    currentUser,
    allUsers,
    toggleLikePost,
    toggleRepost,
    toggleBookmark,
    votePoll,
    deletePost,
    setActiveCommentPost,
    setLightboxImage,
    setSelectedTag,
    setViewingProfileUser,
    setActiveTab,
    communities,
    openCommunity,
    recordPostView,
    showToast
  } = useSocial();

  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isShareOpen, setIsShareOpen] = useState(false);
  const articleRef = useRef<HTMLElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const shareRef = useRef<HTMLDivElement>(null);

  const authorUser = allUsers.find(u => u.id === post.author.id) || post.author;
  const isAuthor = !!currentUser && currentUser.id === authorUser.id;
  const sourceGroup = post.communityId
    ? communities.find(c => c.id === post.communityId)
    : undefined;

  useEffect(() => {
    const el = articleRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry?.isIntersecting) {
          if (!timer) {
            timer = setTimeout(() => {
              recordPostView(post.id, authorUser.id);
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
  }, [post.id, authorUser.id, recordPostView]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsMenuOpen(false);
      }
      if (shareRef.current && !shareRef.current.contains(e.target as Node)) {
        setIsShareOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const handleCopyLink = () => {
    navigator.clipboard?.writeText(window.location.href);
    showToast('Post link copied to clipboard');
    setIsShareOpen(false);
  };

  const handleCopyText = () => {
    navigator.clipboard?.writeText(post.content);
    showToast('Post text copied');
    setIsShareOpen(false);
  };

  const handleAuthorClick = () => {
    setViewingProfileUser(authorUser);
    setActiveTab('profile');
  };

  const handleHashtagClick = (cleanTag: string) => {
    setSelectedTag(cleanTag);
    setActiveTab('feed');
  };

  const handleMentionClick = (cleanHandle: string) => {
    const matched = allUsers.find(
      u => u.handle.toLowerCase() === cleanHandle.toLowerCase()
    );
    if (matched) {
      setViewingProfileUser(matched);
      setActiveTab('profile');
    }
  };

  const hasVotedPoll = !!currentUser && !!post.poll?.options.some(opt => opt.voters.includes(currentUser.id));

  return (
    <article
      ref={articleRef}
      className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-3.5 sm:p-5 transition-colors hover:border-slate-300 dark:hover:border-slate-700 mb-3 sm:mb-4 shadow-xs"
    >
      
      {post.repostedByCurrentUser && (
        <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400 dark:text-slate-500 mb-2">
          <Repeat2 className="w-3.5 h-3.5 text-emerald-500" />
          <span>You reposted</span>
        </div>
      )}

      {sourceGroup && (
        <div className="mb-2">
          <button
            type="button"
            onClick={() => openCommunity(sourceGroup.id)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors cursor-pointer group/grouplink max-w-full"
            aria-label={`Open ${censorText(sourceGroup.name)} group`}
          >
            <GroupIconBadge group={sourceGroup} size="xs" />
            <span className="truncate font-semibold group-hover/grouplink:underline">
              {censorText(sourceGroup.name)}
            </span>
          </button>
        </div>
      )}

      {/* Top Author Header Row (Avatar at top for full-width post content) */}
      <div className="flex items-center justify-between gap-2.5 mb-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            onClick={handleAuthorClick}
            className="shrink-0 cursor-pointer focus:outline-hidden"
            aria-label={`View ${authorUser.name}'s profile`}
          >
            <UserAvatar
              src={authorUser.avatar}
              name={authorUser.name}
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-full object-cover border border-slate-200 dark:border-slate-800 hover:opacity-90 transition-opacity"
            />
          </button>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <button
                onClick={handleAuthorClick}
                className="font-semibold text-sm text-slate-900 dark:text-white hover:underline truncate cursor-pointer"
              >
                {authorUser.name}
              </button>

              {authorUser.isVerified && (
                <VerifiedBadge
                  size="sm"
                  title={authorUser.verifiedCategory ? `Verified · ${authorUser.verifiedCategory}` : 'Verified account'}
                />
              )}
            </div>

            <div className="flex items-center gap-1.5 text-xs text-slate-400 dark:text-slate-500 flex-wrap">
              <span className="truncate max-w-[140px] sm:max-w-none">@{authorUser.handle}</span>
              <span aria-hidden="true">·</span>
              <time className="whitespace-nowrap">{post.createdAt}</time>
            </div>
          </div>
        </div>

        {/* Post Context Menu */}
        <div className="relative -mr-1.5 shrink-0" ref={menuRef}>
          <button
            onClick={() => setIsMenuOpen(prev => !prev)}
            className="min-w-[40px] min-h-[40px] sm:min-w-[32px] sm:min-h-[32px] rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="More options"
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>

          {isMenuOpen && (
            <div className="absolute right-0 mt-1 w-44 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl py-1 z-30">
              <button
                onClick={handleCopyLink}
                className="w-full min-h-[40px] text-left px-3 py-2 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Link2 className="w-3.5 h-3.5" />
                <span>Copy Link</span>
              </button>
              {isAuthor && (
                <button
                  onClick={() => {
                    deletePost(post.id);
                    setIsMenuOpen(false);
                  }}
                  className="w-full min-h-[40px] text-left px-3 py-2 text-xs text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete Post</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Full-Width Post Content Area */}
      <div className="w-full min-w-0">
              <div className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-line mb-3 break-words">
                <FormattedText
                  text={post.content}
                  onHashtagClick={handleHashtagClick}
                  onMentionClick={handleMentionClick}
                />
              </div>

              {post.images && post.images.length > 0 && (
                <div className={`rounded-xl overflow-hidden mb-3 border border-slate-200/80 dark:border-slate-800 ${
                  post.images.length === 1 ? 'max-h-[460px]' : 'grid grid-cols-2 gap-1 max-h-[380px]'
                }`}>
                  {post.images.map((img, idx) => (
                    <div
                      key={idx}
                      onClick={() => setLightboxImage(img)}
                      className="relative group cursor-zoom-in overflow-hidden bg-slate-100 dark:bg-slate-800"
                    >
                      <img
                        src={img}
                        alt={`Post attachment ${idx + 1}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-102 transition-transform duration-300"
                      />
                    </div>
                  ))}
                </div>
              )}

              {post.poll && (
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/80 mb-3 space-y-2">
                  <div className="text-xs font-semibold text-slate-900 dark:text-white">
                    {post.poll.question}
                  </div>

                  <div className="space-y-1.5">
                    {post.poll.options.map((option) => {
                      const percent = post.poll!.totalVotes > 0
                        ? Math.round((option.votes / post.poll!.totalVotes) * 100)
                        : 0;
                      const userVotedForThis = !!currentUser && option.voters.includes(currentUser.id);

                      return (
                        <button
                          key={option.id}
                          onClick={() => !hasVotedPoll && votePoll(post.id, option.id)}
                          disabled={hasVotedPoll}
                          className={`relative w-full min-h-[42px] text-left p-2.5 rounded-lg border text-xs font-medium transition-all overflow-hidden flex items-center justify-between cursor-pointer ${
                            userVotedForThis
                              ? 'border-emerald-500 bg-emerald-500/10 text-emerald-950 dark:text-emerald-300 font-semibold'
                              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:border-slate-300'
                          }`}
                        >
                          {hasVotedPoll && (
                            <div
                              className="absolute inset-y-0 left-0 bg-emerald-500/15 dark:bg-emerald-500/20 transition-all duration-500"
                              style={{ width: `${percent}%` }}
                            />
                          )}

                          <span className="relative z-10 flex items-center gap-2 truncate">
                            {userVotedForThis && <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />}
                            <span className="truncate">{option.text}</span>
                          </span>

                          {hasVotedPoll && (
                            <span className="relative z-10 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 pl-2">
                              {percent}%
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-slate-400 dark:text-slate-500 pt-1 font-mono tabular-nums">
                    <span>{post.poll.totalVotes.toLocaleString()} votes</span>
                    <span>{post.poll.expiresAt}</span>
                  </div>
                </div>
              )}

          {/* Action Toolbar */}
          <div className="flex items-center justify-between pt-1 text-slate-500 dark:text-slate-400 -ml-2">
            
            <button
              onClick={() => setActiveCommentPost(post)}
              className="min-h-[44px] min-w-[44px] px-2 flex items-center justify-center gap-1.5 text-xs hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors cursor-pointer group"
              aria-label={`Reply to post. ${post.commentsCount} comments`}
            >
              <MessageCircle className="w-4 h-4" />
              <span className="font-mono tabular-nums text-[11px]">{post.commentsCount}</span>
            </button>

            <button
              onClick={() => toggleRepost(post.id)}
              className={`min-h-[44px] min-w-[44px] px-2 flex items-center justify-center gap-1.5 text-xs transition-colors cursor-pointer group ${
                post.repostedByCurrentUser ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'hover:text-emerald-600 dark:hover:text-emerald-400'
              }`}
              aria-label={`Repost. ${post.repostsCount} reposts`}
            >
              <Repeat2 className="w-4 h-4" />
              <span className="font-mono tabular-nums text-[11px]">{post.repostsCount}</span>
            </button>

            <button
              onClick={() => toggleLikePost(post.id)}
              className={`min-h-[44px] min-w-[44px] px-2 flex items-center justify-center gap-1.5 text-xs transition-colors cursor-pointer group ${
                post.likedByCurrentUser ? 'text-rose-500 font-semibold' : 'hover:text-rose-500'
              }`}
              aria-label={`Like post. ${post.likesCount} likes`}
            >
              <Heart className={`w-4 h-4 transition-transform group-active:scale-125 ${post.likedByCurrentUser ? 'fill-rose-500 text-rose-500' : ''}`} />
              <span className="font-mono tabular-nums text-[11px]">{post.likesCount}</span>
            </button>

            <button
              onClick={() => toggleBookmark(post.id)}
              className={`min-h-[44px] min-w-[44px] px-2 flex items-center justify-center text-xs transition-colors cursor-pointer group ${
                post.bookmarkedByCurrentUser ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'hover:text-emerald-600 dark:hover:text-emerald-400'
              }`}
              aria-label="Bookmark post"
            >
              <Bookmark className={`w-4 h-4 ${post.bookmarkedByCurrentUser ? 'fill-emerald-600 dark:fill-emerald-400' : ''}`} />
            </button>

            <div className="relative" ref={shareRef}>
              <button
                onClick={() => setIsShareOpen(prev => !prev)}
                className="min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-white transition-colors cursor-pointer"
                aria-label="Share post"
              >
                <Share2 className="w-4 h-4" />
              </button>

              {isShareOpen && (
                <div className="absolute right-0 bottom-full mb-1 w-40 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl py-1 z-30">
                  <button
                    onClick={handleCopyLink}
                    className="w-full min-h-[40px] text-left px-3 py-2 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    <span>Copy Link</span>
                  </button>
                  <button
                    onClick={handleCopyText}
                    className="w-full min-h-[40px] text-left px-3 py-2 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Copy Text</span>
                  </button>
                </div>
              )}
            </div>

          </div>

          {extraFooter}

      </div>
    </article>
  );
};
