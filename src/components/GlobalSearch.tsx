import React, { useState, useRef, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useSocial } from '../context/SocialContext';
import { Search, X, User as UserIcon, Hash, FileText, ArrowRight, TrendingUp } from 'lucide-react';
import { User, Post } from '../types';
import { UserAvatar } from './UserAvatar';
import { VerifiedBadge } from './VerifiedBadge';

export const GlobalSearch: React.FC = () => {
  const {
    allUsers,
    posts,
    trendingTopics,
    searchQuery,
    setSearchQuery,
    setSelectedTag,
    setViewingProfileUser,
    setActiveCommentPost,
    setActiveTab
  } = useSocial();

  const [isOpen, setIsOpen] = useState(false);
  const [mobileExpanded, setMobileExpanded] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const mobileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
        setMobileExpanded(false);
        inputRef.current?.blur();
        mobileInputRef.current?.blur();
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
        setIsOpen(true);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const query = searchQuery.trim().toLowerCase();
  const cleanQuery = query.replace(/^[@#]/, '');

  const matchedUsers = useMemo(() => {
    if (!cleanQuery) return [];
    return allUsers
      .filter(
        (u) =>
          u.name.toLowerCase().includes(cleanQuery) ||
          u.handle.toLowerCase().includes(cleanQuery) ||
          u.bio?.toLowerCase().includes(cleanQuery)
      )
      .slice(0, 5);
  }, [allUsers, cleanQuery]);

  const matchedTags = useMemo(() => {
    if (!cleanQuery) {
      return trendingTopics.slice(0, 5);
    }
    const allTagsMap = new Map<string, { tag: string; category?: string; postsCount?: string }>();
    trendingTopics.forEach((t) => allTagsMap.set(t.tag.toLowerCase(), { tag: t.tag, category: t.category, postsCount: t.postsCount }));

    posts.forEach((p) => {
      p.tags?.forEach((tag) => {
        const lower = tag.toLowerCase();
        if (!allTagsMap.has(lower)) {
          allTagsMap.set(lower, { tag, category: 'Topic', postsCount: 'Community' });
        }
      });
    });

    return Array.from(allTagsMap.values())
      .filter((item) => item.tag.toLowerCase().includes(cleanQuery))
      .slice(0, 5);
  }, [trendingTopics, posts, cleanQuery]);

  const matchedPosts = useMemo(() => {
    if (!cleanQuery) return [];
    return posts
      .filter(
        (p) =>
          p.content.toLowerCase().includes(cleanQuery) ||
          p.author.name.toLowerCase().includes(cleanQuery) ||
          p.author.handle.toLowerCase().includes(cleanQuery) ||
          p.tags?.some((t) => t.toLowerCase().includes(cleanQuery))
      )
      .slice(0, 4);
  }, [posts, cleanQuery]);

  const totalResults = matchedUsers.length + (cleanQuery ? matchedTags.length : 0) + matchedPosts.length;

  const handleSelectUser = (user: User) => {
    setViewingProfileUser(user);
    setActiveTab('profile');
    setIsOpen(false);
    setMobileExpanded(false);
  };

  const handleSelectTag = (tag: string) => {
    setSelectedTag(tag);
    setActiveTab('feed');
    setIsOpen(false);
    setMobileExpanded(false);
  };

  const handleSelectPost = (post: Post) => {
    setActiveCommentPost(post);
    setIsOpen(false);
    setMobileExpanded(false);
  };

  const handleViewAllResults = () => {
    setActiveTab('explore');
    setIsOpen(false);
    setMobileExpanded(false);
  };

  const handleKeyDownInput = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleViewAllResults();
    }
  };

  const resultsListContent = (
    <>
      <div className="overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80 p-3 sm:p-2 space-y-2.5 sm:space-y-2 flex-1">
        {!cleanQuery && (
          <div className="p-1 sm:p-2">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-2.5">
              <TrendingUp className="w-3.5 h-3.5 text-emerald-500" />
              <span>Popular Tags</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {trendingTopics.map((topic) => (
                <button
                  key={topic.tag}
                  type="button"
                  onClick={() => handleSelectTag(topic.tag)}
                  className="min-h-[40px] sm:min-h-[34px] px-3 py-1.5 rounded-xl text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer flex items-center gap-1"
                >
                  <span className="text-emerald-600 dark:text-emerald-400">#</span>
                  <span>{topic.tag}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {matchedUsers.length > 0 && (
          <div className="pt-2">
            <div className="px-2 py-1 text-[11px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
              <UserIcon className="w-3 h-3 text-slate-400" />
              <span>Profiles</span>
            </div>
            <div className="space-y-0.5 mt-1">
              {matchedUsers.map((user) => (
                <button
                  key={user.id}
                  type="button"
                  onClick={() => handleSelectUser(user)}
                  className="w-full min-h-[48px] text-left p-2.5 rounded-xl flex items-center justify-between gap-2.5 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer group"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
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
                      <div className="text-[11px] text-slate-400 truncate">
                        @{user.handle}
                      </div>
                    </div>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-300 dark:text-slate-600 group-hover:text-slate-600 dark:group-hover:text-slate-300 shrink-0" />
                </button>
              ))}
            </div>
          </div>
        )}

        {cleanQuery && matchedTags.length > 0 && (
          <div className="pt-2">
            <div className="px-2 py-1 text-[11px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
              <Hash className="w-3 h-3 text-emerald-500" />
              <span>Tags</span>
            </div>
            <div className="space-y-0.5 mt-1">
              {matchedTags.map((item) => (
                <button
                  key={item.tag}
                  type="button"
                  onClick={() => handleSelectTag(item.tag)}
                  className="w-full min-h-[44px] text-left px-2.5 py-2 rounded-xl flex items-center justify-between hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer group"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-semibold text-emerald-600 dark:text-emerald-400 text-xs">
                      #{item.tag}
                    </span>
                    {item.category && (
                      <span className="text-[11px] text-slate-400 truncate">
                        · {item.category}
                      </span>
                    )}
                  </div>
                  {item.postsCount && (
                    <span className="text-[10px] text-slate-400 font-mono tabular-nums">
                      {item.postsCount}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}

        {matchedPosts.length > 0 && (
          <div className="pt-2">
            <div className="px-2 py-1 text-[11px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
              <FileText className="w-3 h-3 text-indigo-400" />
              <span>Discussions & Posts</span>
            </div>
            <div className="space-y-1 mt-1">
              {matchedPosts.map((post) => (
                  <button
                    key={post.id}
                    type="button"
                    onClick={() => handleSelectPost(post)}
                    className="w-full min-h-[48px] text-left p-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer group"
                  >
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-0.5">
                      <span className="text-slate-900 dark:text-white font-semibold">
                        {post.author.name}
                      </span>
                      {post.author.isVerified && <VerifiedBadge size="xs" />}
                      <span>· {post.createdAt}</span>
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-300 line-clamp-2 leading-relaxed">
                      {post.content}
                    </p>
                  </button>
              ))}
            </div>
          </div>
        )}

        {cleanQuery && totalResults === 0 && (
          <div className="p-8 text-center text-xs text-slate-400">
            No matching profiles, tags, or posts found for "{searchQuery}".
          </div>
        )}
      </div>

      {cleanQuery && (
        <div className="p-2.5 sm:p-2 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 pb-safe">
          <button
            type="button"
            onClick={handleViewAllResults}
            className="w-full min-h-[44px] sm:min-h-[36px] py-2 px-3 rounded-xl sm:rounded-lg text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 flex items-center justify-center gap-1 transition-colors cursor-pointer"
          >
            <span>View all search results in Explore</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </>
  );

  return (
    <div className="relative sm:w-full sm:max-w-md" ref={containerRef}>
      {/* Mobile Search Trigger Button (< sm) */}
      <button
        type="button"
        onClick={() => {
          setMobileExpanded(true);
          setIsOpen(true);
          setTimeout(() => mobileInputRef.current?.focus(), 40);
        }}
        className="sm:hidden w-9 h-9 rounded-full border border-slate-200/80 dark:border-slate-800 flex items-center justify-center text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors cursor-pointer shrink-0"
        aria-label="Open search"
      >
        <Search className="w-4 h-4" />
      </button>

      {/* Mobile Fullscreen Portal Search Overlay + Results Panel (escapes header backdrop-blur stacking context) */}
      {mobileExpanded && typeof document !== 'undefined' && createPortal(
        <div className="sm:hidden fixed inset-0 z-[70] bg-white dark:bg-slate-950 flex flex-col animate-in fade-in duration-100 pt-safe">
          <div className="h-14 px-3 border-b border-slate-200/80 dark:border-slate-800 flex items-center gap-2 shrink-0">
            <div className="relative flex-1 flex items-center">
              <Search className="w-4 h-4 absolute left-3.5 text-slate-400 pointer-events-none" />
              <input
                ref={mobileInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={handleKeyDownInput}
                placeholder="Search creators, #tags, posts..."
                className="w-full min-h-[42px] pl-10 pr-9 py-2 text-base rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    mobileInputRef.current?.focus();
                  }}
                  className="absolute right-1.5 min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-400 hover:text-slate-600 cursor-pointer"
                  aria-label="Clear search"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                setMobileExpanded(false);
                setIsOpen(false);
              }}
              className="min-h-[44px] px-2.5 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer shrink-0"
            >
              Cancel
            </button>
          </div>

          <div className="flex-1 flex flex-col overflow-hidden">
            {resultsListContent}
          </div>
        </div>,
        document.body
      )}

      {/* Tablet/Desktop Inline Search Input Bar (sm+) */}
      <div className="hidden sm:flex relative items-center w-full">
        <Search className="w-4 h-4 absolute left-3.5 text-slate-400 dark:text-slate-500 pointer-events-none" />
        <input
          ref={inputRef}
          type="text"
          value={searchQuery}
          onChange={(e) => {
            setSearchQuery(e.target.value);
            if (!isOpen) setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
          onKeyDown={handleKeyDownInput}
          placeholder="Search Loopora..."
          className="w-full h-10 pl-10 pr-14 text-xs rounded-xl bg-slate-100/90 dark:bg-slate-900/90 border border-slate-200/60 dark:border-slate-800 focus:bg-white dark:focus:bg-slate-900 focus:border-slate-300 dark:focus:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-hidden transition-colors"
        />

        <div className="absolute right-2.5 flex items-center gap-1">
          {searchQuery ? (
            <button
              onClick={() => {
                setSearchQuery('');
                inputRef.current?.focus();
              }}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5 rounded cursor-pointer"
              title="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          ) : (
            <kbd className="hidden md:inline-block px-1.5 py-0.5 text-[10px] font-mono font-medium text-slate-400 dark:text-slate-500 bg-white dark:bg-slate-800 rounded border border-slate-200 dark:border-slate-700">
              ⌘K
            </kbd>
          )}
        </div>
      </div>

      {/* Desktop/Tablet Global Search Results Dropdown */}
      {isOpen && (
        <div className="hidden sm:flex absolute left-0 right-0 top-full mt-1.5 min-w-[300px] bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl shadow-xl overflow-hidden z-50 animate-in fade-in zoom-in-95 duration-100 max-h-[75vh] flex-col">
          {resultsListContent}
        </div>
      )}
    </div>
  );
};
