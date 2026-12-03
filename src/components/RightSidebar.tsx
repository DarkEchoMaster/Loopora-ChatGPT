import React, { useMemo } from 'react';
import { useSocial } from '../context/SocialContext';
import { findPeopleYouMayKnow } from '../utils/discoveryAlgorithm';
import { Search, TrendingUp, Users, MapPin, Phone, MessageSquare } from 'lucide-react';
import { UserAvatar } from './UserAvatar';
import { VerifiedBadge } from './VerifiedBadge';

export const RightSidebar: React.FC = () => {
  const {
    trendingTopics,
    allUsers,
    posts,
    comments,
    conversations,
    currentUser,
    followingIds,
    savedContactNumbers,
    toggleFollowUser,
    startConversation,
    searchQuery,
    setSearchQuery,
    setSelectedTag,
    setActiveTab,
    setViewingProfileUser
  } = useSocial();

  const suggestedMatches = useMemo(() => {
    return findPeopleYouMayKnow({
      currentUser,
      allUsers,
      posts,
      comments,
      conversations,
      followingIds,
      savedContactNumbers
    });
  }, [currentUser, allUsers, posts, comments, conversations, followingIds, savedContactNumbers]);

  const handleTopicClick = (tag: string) => {
    setSelectedTag(tag);
    setActiveTab('feed');
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && searchQuery.trim()) {
      setActiveTab('explore');
    }
  };

  const handleMessageUser = async (userId: string) => {
    const target = allUsers.find(u => u.id === userId);
    if (!target) return;
    const convId = await startConversation(target);
    if (convId) {
      setActiveTab('messages');
    }
  };

  return (
    <aside className="w-80 xl:w-88 shrink-0 hidden xl:flex flex-col gap-6 py-6 pl-4 sticky top-14 h-[calc(100vh-3.5rem)] overflow-y-auto">
      
      {/* Search Bar */}
      <div className="relative">
        <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          onKeyDown={handleSearchKeyDown}
          placeholder="Search topics, creators, or numbers..."
          className="w-full pl-9 pr-4 py-2.5 text-xs rounded-xl bg-slate-100 dark:bg-slate-900 border border-transparent focus:border-slate-300 dark:focus:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-hidden transition-colors"
        />
      </div>

      {/* Trending Topics */}
      <div className="p-4 rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/60 shadow-xs">
        <div className="flex items-center gap-2 mb-3 text-slate-900 dark:text-white font-semibold text-sm">
          <TrendingUp className="w-4 h-4 text-emerald-500" />
          <span>Trending Discussions</span>
        </div>

        <div className="space-y-3">
          {trendingTopics.map((topic) => (
            <button
              key={topic.tag}
              onClick={() => handleTopicClick(topic.tag)}
              className="w-full text-left group transition-colors cursor-pointer"
            >
              <div className="text-[11px] text-slate-400 dark:text-slate-500">
                {topic.category}
              </div>
              <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 group-hover:text-emerald-500 dark:group-hover:text-emerald-400 transition-colors flex items-center justify-between">
                <span>#{topic.tag}</span>
                {topic.isHot && (
                  <span className="text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                    Hot
                  </span>
                )}
              </div>
              <div className="text-[11px] text-slate-400 dark:text-slate-500 font-mono tabular-nums">
                {topic.postsCount}
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* People You May Know & Local Area */}
      <div className="p-4 rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/60 shadow-xs">
        <h3 className="text-slate-900 dark:text-white font-semibold text-sm mb-3">
          People You May Know
        </h3>

        {suggestedMatches.length > 0 ? (
          <div className="space-y-3.5">
            {suggestedMatches.slice(0, 5).map(({ user, primaryReason, matchType }) => {
              const isFollowing = followingIds.includes(user.id);
              return (
                <div key={user.id} className="flex items-center justify-between gap-2.5">
                  <div
                    onClick={() => {
                      setViewingProfileUser(user);
                      setActiveTab('profile');
                    }}
                    className="flex items-center gap-2.5 min-w-0 cursor-pointer group flex-1"
                  >
                    <UserAvatar
                      src={user.avatar}
                      name={user.name}
                      className="w-8 h-8 rounded-full object-cover shrink-0 border border-slate-200 dark:border-slate-700"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1 min-w-0">
                        <span className="text-xs font-semibold text-slate-900 dark:text-white truncate group-hover:underline">
                          {user.name}
                        </span>
                        {user.isVerified && <VerifiedBadge size="xs" />}
                      </div>
                      <div className="text-[11px] text-emerald-600 dark:text-emerald-400 flex items-center gap-1 truncate">
                        {matchType === 'phone' ? (
                          <Phone className="w-2.5 h-2.5 shrink-0" />
                        ) : matchType === 'local' ? (
                          <MapPin className="w-2.5 h-2.5 shrink-0" />
                        ) : (
                          <Users className="w-2.5 h-2.5 shrink-0" />
                        )}
                        <span className="truncate">{primaryReason}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleMessageUser(user.id)}
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-emerald-600 dark:text-slate-400 dark:hover:text-emerald-400 transition-colors cursor-pointer"
                      aria-label={`Message ${user.name}`}
                      title="Message"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleFollowUser(user.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer shrink-0 ${
                        isFollowing
                          ? 'border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:text-rose-600'
                          : 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:bg-slate-800'
                      }`}
                    >
                      {isFollowing ? 'Following' : 'Follow'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="text-center py-4 text-xs text-slate-400">
            <Users className="w-6 h-6 mx-auto mb-1 text-slate-300 dark:text-slate-700" />
            <p>New community members will appear here as they register.</p>
          </div>
        )}
      </div>

      {/* Quiet Footer */}
      <footer className="px-1 text-[11px] text-slate-400 dark:text-slate-500 space-y-1">
        <div className="flex flex-wrap gap-x-2 gap-y-1">
          <a href="#about" className="hover:underline">About</a>
          <span aria-hidden="true">·</span>
          <a href="#privacy" className="hover:underline">Privacy</a>
          <span aria-hidden="true">·</span>
          <a href="#terms" className="hover:underline">Terms</a>
          <span aria-hidden="true">·</span>
          <a href="#database" className="hover:underline">Database Connected</a>
        </div>
        <div>Loopora © 2026. Built with intention.</div>
      </footer>

    </aside>
  );
};
