import React, { useState } from 'react';
import { useSocial } from '../context/SocialContext';
import { useSwipeDownSheet } from '../hooks/useSwipeDownSheet';
import { X, Heart, Send } from 'lucide-react';
import { UserAvatar } from './UserAvatar';
import { VerifiedBadge } from './VerifiedBadge';
import { FormattedText } from '../utils/formattedText';

export const CommentModal: React.FC = () => {
  const {
    activeCommentPost,
    setActiveCommentPost,
    comments,
    addComment,
    toggleLikeComment,
    currentUser,
    allUsers,
    setViewingProfileUser,
    setActiveTab,
    setSelectedTag
  } = useSocial();

  const [replyText, setReplyText] = useState('');

  const closeCommentModal = () => setActiveCommentPost(null);
  const { sheetProps, handleProps, backdropProps } = useSwipeDownSheet({
    onClose: closeCommentModal,
    enabled: !!activeCommentPost
  });

  if (!activeCommentPost) return null;

  const postComments = comments[activeCommentPost.id] || [];

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyText.trim()) return;
    addComment(activeCommentPost.id, replyText.trim());
    setReplyText('');
  };

  return (
    <div
      {...backdropProps}
      onClick={closeCommentModal}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in"
    >
      <div
        {...sheetProps}
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col max-h-[90dvh] sm:max-h-[85vh] overflow-hidden"
      >
        <div {...handleProps} className="pt-3 pb-1 sm:hidden cursor-grab active:cursor-grabbing">
          <div className="w-11 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto" />
        </div>

        {/* Header */}
        <div {...handleProps} className="px-4 py-3 sm:p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Thread & Discussion
          </h3>
          <button
            onClick={() => setActiveCommentPost(null)}
            className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
            aria-label="Close discussion"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          
          {/* Original Post Preview */}
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/60">
            <div className="flex items-center gap-1.5 mb-1.5 min-w-0">
              {(() => {
                const postAuthor = allUsers.find(u => u.id === activeCommentPost.author.id) || activeCommentPost.author;
                return (
                  <>
                    <UserAvatar
                      src={postAuthor.avatar}
                      name={postAuthor.name}
                      className="w-6 h-6 rounded-full object-cover shrink-0"
                      iconClassName="w-3 h-3"
                    />
                    <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                      {postAuthor.name}
                    </span>
                    {postAuthor.isVerified && <VerifiedBadge size="xs" />}
                    <span className="text-[11px] text-slate-400 truncate">
                      @{postAuthor.handle}
                    </span>
                  </>
                );
              })()}
            </div>
            <p className="text-xs text-slate-700 dark:text-slate-300 line-clamp-3 leading-relaxed">
              <FormattedText
                text={activeCommentPost.content}
                onHashtagClick={(tag) => {
                  setSelectedTag(tag);
                  setActiveTab('feed');
                  setActiveCommentPost(null);
                }}
              />
            </p>
          </div>

          {/* Comments List */}
          <div className="space-y-3 pt-2">
            <h4 className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
              Replies ({postComments.length})
            </h4>

            {postComments.length === 0 ? (
              <div className="text-center py-8 text-xs text-slate-400 dark:text-slate-500">
                No replies yet. Start the conversation!
              </div>
            ) : (
              postComments.map((comment) => {
                const commentAuthor = allUsers.find(u => u.id === comment.author.id) || comment.author;
                return (
                <div key={comment.id} className="flex gap-3 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setViewingProfileUser(commentAuthor);
                      setActiveTab('profile');
                      setActiveCommentPost(null);
                    }}
                    className="shrink-0 cursor-pointer hover:opacity-90 self-start"
                    aria-label={`View ${commentAuthor.name}'s profile`}
                  >
                    <UserAvatar
                      src={commentAuthor.avatar}
                      name={commentAuthor.name}
                      className="w-8 h-8 rounded-full object-cover"
                    />
                  </button>
                  <div className="flex-1 min-w-0 bg-slate-50 dark:bg-slate-800/60 rounded-xl p-3 border border-slate-200/60 dark:border-slate-800">
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-semibold text-slate-900 dark:text-white truncate">
                          {commentAuthor.name}
                        </span>
                        {commentAuthor.isVerified && <VerifiedBadge size="xs" />}
                        <span className="text-[11px] text-slate-400 shrink-0">
                          · {comment.createdAt}
                        </span>
                      </div>
                      <button
                        onClick={() => toggleLikeComment(activeCommentPost.id, comment.id)}
                        className={`min-h-[32px] px-1.5 flex items-center gap-1 text-[11px] cursor-pointer ${
                          comment.likedByCurrentUser ? 'text-rose-500 font-semibold' : 'text-slate-400 hover:text-rose-500'
                        }`}
                      >
                        <Heart className={`w-3.5 h-3.5 ${comment.likedByCurrentUser ? 'fill-rose-500' : ''}`} />
                        <span className="font-mono tabular-nums">{comment.likesCount}</span>
                      </button>
                    </div>
                    <p className="text-slate-700 dark:text-slate-300 leading-relaxed break-words">
                      <FormattedText
                        text={comment.content}
                        onHashtagClick={(tag) => {
                          setSelectedTag(tag);
                          setActiveTab('feed');
                          setActiveCommentPost(null);
                        }}
                        onMentionClick={(handle) => {
                          const matched = allUsers.find(
                            u => u.handle.toLowerCase() === handle.toLowerCase()
                          );
                          if (matched) {
                            setViewingProfileUser(matched);
                            setActiveTab('profile');
                            setActiveCommentPost(null);
                          }
                        }}
                      />
                    </p>
                  </div>
                </div>
                );
              })
            )}
          </div>

        </div>

        {/* Input Footer */}
        <div className="p-3 pb-sheet sm:pb-3.5 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900">
          {currentUser ? (
            <form onSubmit={handleSend} className="flex items-center gap-2">
              <UserAvatar
                src={currentUser.avatar}
                name={currentUser.name}
                className="w-8 h-8 rounded-full object-cover shrink-0"
              />
              <input
                type="text"
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder="Write a thoughtful reply..."
                className="flex-1 min-h-[44px] sm:min-h-[36px] px-3.5 py-2 text-base sm:text-xs rounded-xl bg-slate-100 dark:bg-slate-800 border border-transparent focus:border-slate-300 dark:focus:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden transition-colors"
              />
              <button
                type="submit"
                disabled={!replyText.trim()}
                className="min-h-[44px] sm:min-h-[36px] px-4 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold flex items-center gap-1 disabled:opacity-40 cursor-pointer transition-colors shadow-xs shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Reply</span>
              </button>
            </form>
          ) : (
            <div className="text-center py-2 text-xs text-slate-500">
              Sign in to participate in this discussion.
            </div>
          )}
        </div>

      </div>
    </div>
  );
};
