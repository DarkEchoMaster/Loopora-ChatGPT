import React, { useMemo } from 'react';
import { useSocial } from '../context/SocialContext';
import { PostCard } from './PostCard';
import { rankForYouPosts } from '../utils/discoveryAlgorithm';
import { Search, Hash, TrendingUp } from 'lucide-react';

export const ExploreView: React.FC = () => {
  const {
    posts,
    allUsers,
    comments,
    conversations,
    currentUser,
    followingIds,
    savedContactNumbers,
    searchQuery,
    setSearchQuery,
    selectedTag,
    setSelectedTag,
    trendingTopics,
    exploreFilter: filterType,
    setExploreFilter: setFilterType
  } = useSocial();

  const rankedPosts = useMemo(() => {
    return rankForYouPosts({
      posts,
      currentUser,
      allUsers,
      followingIds,
      comments,
      conversations,
      contactNumbers: savedContactNumbers
    }).map(item => item.post);
  }, [posts, currentUser, allUsers, followingIds, comments, conversations, savedContactNumbers]);

  const filteredPosts = useMemo(() => {
    return rankedPosts.filter(post => {
      if (selectedTag) {
        const matchesTag =
          post.tags?.some(t => t.toLowerCase() === selectedTag.toLowerCase()) ||
          post.content.toLowerCase().includes(`#${selectedTag.toLowerCase()}`);
        if (!matchesTag) return false;
      }

      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const matchesContent = post.content.toLowerCase().includes(query);
        const matchesAuthor =
          post.author.name.toLowerCase().includes(query) ||
          post.author.handle.toLowerCase().includes(query);
        const matchesTags = post.tags?.some(t => t.toLowerCase().includes(query));
        if (!matchesContent && !matchesAuthor && !matchesTags) return false;
      }

      if (filterType === 'media') {
        return post.images && post.images.length > 0;
      }

      if (filterType === 'verified') {
        const authorRecord = allUsers.find(u => u.id === post.author.id) || post.author;
        return Boolean(authorRecord.isVerified);
      }

      return true;
    });
  }, [rankedPosts, selectedTag, searchQuery, filterType, allUsers]);

  return (
    <div className="space-y-4 sm:space-y-6 w-full">
      <h1 className="sr-only">Explore Trending Posts, Topics &amp; Creators on Loopora</h1>

      {/* Search Header */}
      <div className="relative">
        <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search keywords, #tags, or @accounts..."
          className="w-full min-h-[44px] pl-10 pr-14 py-2.5 text-base sm:text-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:border-slate-400 dark:focus:border-slate-600 transition-colors shadow-xs"
        />
        {searchQuery && (
          <button
            onClick={() => setSearchQuery('')}
            className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[36px] px-2.5 text-xs font-medium text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
          >
            Clear
          </button>
        )}
      </div>

      {/* Selected Tag Indicator */}
      {selectedTag && (
        <div className="flex items-center justify-between p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200/60 dark:border-emerald-800 text-xs">
          <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300 font-medium">
            <Hash className="w-4 h-4" />
            <span>Filtering by #{selectedTag}</span>
          </div>
          <button
            onClick={() => setSelectedTag(null)}
            className="min-h-[36px] px-2 text-emerald-700 dark:text-emerald-400 hover:underline font-semibold cursor-pointer"
          >
            Remove filter
          </button>
        </div>
      )}

      {/* Filter Tabs */}
      <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-xl w-full sm:w-fit overflow-x-auto scrollbar-none">
        <button
          onClick={() => setFilterType('all')}
          className={`flex-1 sm:flex-none min-h-[40px] sm:min-h-[34px] px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
            filterType === 'all'
              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
          }`}
        >
          Top Feeds
        </button>
        <button
          onClick={() => setFilterType('media')}
          className={`flex-1 sm:flex-none min-h-[40px] sm:min-h-[34px] px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
            filterType === 'media'
              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
          }`}
        >
          Visuals
        </button>
        <button
          onClick={() => setFilterType('verified')}
          className={`flex-1 sm:flex-none min-h-[40px] sm:min-h-[34px] px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
            filterType === 'verified'
              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
          }`}
        >
          Verified
        </button>
        <button
          onClick={() => setFilterType('tags')}
          className={`xl:hidden flex-1 sm:flex-none min-h-[40px] sm:min-h-[34px] px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
            filterType === 'tags'
              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
          }`}
        >
          Trending
        </button>
      </div>

      {/* Trending Tags View */}
      {filterType === 'tags' ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
            <TrendingUp className="w-4 h-4 text-emerald-500" />
            <span>Trending Discussions</span>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {trendingTopics.map((topic) => (
              <button
                key={topic.tag}
                onClick={() => {
                  setSelectedTag(topic.tag);
                  setFilterType('all');
                }}
                className="w-full min-h-[52px] py-3 text-left flex items-center justify-between gap-2 cursor-pointer hover:opacity-80"
              >
                <div>
                  <div className="text-[11px] text-slate-400">{topic.category}</div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">
                    #{topic.tag}
                  </div>
                </div>
                <span className="text-xs font-mono text-slate-400 tabular-nums">
                  {topic.postsCount}
                </span>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div>
          {filteredPosts.length === 0 ? (
            <div className="text-center py-14 sm:py-16 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8">
              <Search className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                No matching posts found
              </p>
              <p className="text-xs text-slate-400 mt-1">
                Try searching for keywords, hashtags, or creator usernames.
              </p>
            </div>
          ) : (
            filteredPosts.map(post => <PostCard key={post.id} post={post} />)
          )}
        </div>
      )}

    </div>
  );
};
