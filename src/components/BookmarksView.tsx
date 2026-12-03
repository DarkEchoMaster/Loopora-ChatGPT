import React, { useState, useEffect, useRef } from 'react';
import { useSocial } from '../context/SocialContext';
import { useSwipeDownSheet } from '../hooks/useSwipeDownSheet';
import { PostCard } from './PostCard';
import { UserAvatar } from './UserAvatar';
import {
  Bookmark,
  Folder,
  FolderOpen,
  FolderPlus,
  FolderMinus,
  Plus,
  Pencil,
  Trash2,
  Check,
  X,
  Search
} from 'lucide-react';

export const BookmarksView: React.FC = () => {
  const {
    posts,
    currentUser,
    isAuthenticated,
    setActiveTab,
    openAuthModal,
    bookmarkFolders,
    createBookmarkFolder,
    renameBookmarkFolder,
    deleteBookmarkFolder,
    togglePostInBookmarkFolder,
    setBookmarkFolderPosts
  } = useSocial();

  const [selectedFolderId, setSelectedFolderId] = useState<'all' | 'uncategorized' | string>('all');
  const [isCreatingFolder, setIsCreatingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');

  const [isRenamingFolder, setIsRenamingFolder] = useState(false);
  const [renameValue, setRenameValue] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Per-post folder picker popover
  const [openPickerPostId, setOpenPickerPostId] = useState<string | null>(null);
  const [inlineFolderName, setInlineFolderName] = useState('');
  const pickerRef = useRef<HTMLDivElement>(null);

  // Bulk "Add saved posts to folder" modal/sheet
  const [isManagePostsOpen, setIsManagePostsOpen] = useState(false);
  const [draftPostIds, setDraftPostIds] = useState<string[]>([]);
  const [manageQuery, setManageQuery] = useState('');

  const closeManagePosts = () => setIsManagePostsOpen(false);
  const { sheetProps, handleProps, backdropProps } = useSwipeDownSheet({
    onClose: closeManagePosts,
    enabled: isManagePostsOpen
  });

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setOpenPickerPostId(null);
        setInlineFolderName('');
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  // Reset folder-level UI states when switching tabs
  useEffect(() => {
    setIsRenamingFolder(false);
    setConfirmDeleteId(null);
  }, [selectedFolderId]);

  if (!isAuthenticated || !currentUser) {
    return (
      <div className="text-center py-16 sm:py-20 bg-white dark:bg-slate-900 rounded-2xl sm:rounded-3xl border border-slate-200/80 dark:border-slate-800 p-6 sm:p-8 shadow-xs w-full">
        <Bookmark className="w-12 h-12 text-slate-300 dark:text-slate-600 mx-auto mb-3 stroke-1" />
        <h3 className="text-base font-semibold text-slate-900 dark:text-white">
          Sign In to View Saved Bookmarks
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">
          Save posts from your feed and organize them into custom folders for quick reference.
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

  const savedPosts = posts.filter(p => p.bookmarkedByCurrentUser);
  const savedPostIdSet = new Set(savedPosts.map(p => p.id));

  const categorizedIdSet = new Set<string>();
  bookmarkFolders.forEach(folder => {
    folder.postIds.forEach(id => {
      if (savedPostIdSet.has(id)) {
        categorizedIdSet.add(id);
      }
    });
  });

  const uncategorizedPosts = savedPosts.filter(p => !categorizedIdSet.has(p.id));
  const activeCustomFolder = bookmarkFolders.find(f => f.id === selectedFolderId) || null;
  const effectiveView =
    selectedFolderId === 'all' || selectedFolderId === 'uncategorized'
      ? selectedFolderId
      : activeCustomFolder
        ? activeCustomFolder.id
        : 'all';

  const displayedPosts =
    effectiveView === 'all'
      ? savedPosts
      : effectiveView === 'uncategorized'
        ? uncategorizedPosts
        : savedPosts.filter(p => activeCustomFolder?.postIds.includes(p.id));

  const getFolderSavedCount = (postIds: string[]) =>
    postIds.filter(id => savedPostIdSet.has(id)).length;

  const handleCreateFolderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const created = await createBookmarkFolder(newFolderName);
    if (created) {
      setNewFolderName('');
      setIsCreatingFolder(false);
      setSelectedFolderId(created.id);
    }
  };

  const handleRenameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCustomFolder) return;
    const ok = await renameBookmarkFolder(activeCustomFolder.id, renameValue);
    if (ok) {
      setIsRenamingFolder(false);
    }
  };

  const handleConfirmDelete = async (folderId: string) => {
    await deleteBookmarkFolder(folderId);
    setConfirmDeleteId(null);
    setSelectedFolderId('all');
  };

  const handleInlineCreateAndAssign = async (e: React.FormEvent, postId: string) => {
    e.preventDefault();
    const created = await createBookmarkFolder(inlineFolderName, postId);
    if (created) {
      setInlineFolderName('');
    }
  };

  const openManagePostsSheet = () => {
    if (!activeCustomFolder) return;
    setDraftPostIds(activeCustomFolder.postIds.filter(id => savedPostIdSet.has(id)));
    setManageQuery('');
    setIsManagePostsOpen(true);
  };

  const toggleDraftPost = (postId: string) => {
    setDraftPostIds(prev =>
      prev.includes(postId) ? prev.filter(id => id !== postId) : [...prev, postId]
    );
  };

  const handleSaveManagePosts = async () => {
    if (!activeCustomFolder) return;
    await setBookmarkFolderPosts(activeCustomFolder.id, draftPostIds);
    setIsManagePostsOpen(false);
  };

  const filteredSavedForManage = savedPosts.filter(p => {
    if (!manageQuery.trim()) return true;
    const q = manageQuery.trim().toLowerCase();
    return (
      p.content.toLowerCase().includes(q) ||
      p.author.name.toLowerCase().includes(q) ||
      p.author.handle.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-4 w-full">
      {/* Header & Folder Navigation Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl sm:rounded-3xl p-4 sm:p-5 shadow-xs space-y-3.5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Bookmark className="w-4 h-4 text-emerald-500 fill-emerald-500 shrink-0" />
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Saved Bookmarks
              </h2>
              <span className="text-[11px] font-mono tabular-nums px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                {savedPosts.length}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Organize saved posts, visual studies, and insights into custom folders.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setIsCreatingFolder(prev => !prev);
              setNewFolderName('');
            }}
            className="min-h-[40px] px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-100 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 shadow-2xs"
          >
            <FolderPlus className="w-3.5 h-3.5" />
            <span>New Folder</span>
          </button>
        </div>

        {/* Inline New Folder Form */}
        {isCreatingFolder && (
          <form
            onSubmit={handleCreateFolderSubmit}
            className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80"
          >
            <div className="relative flex-1">
              <Folder className="w-4 h-4 text-emerald-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                autoFocus
                maxLength={32}
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setIsCreatingFolder(false);
                    setNewFolderName('');
                  }
                }}
                placeholder="Folder name (e.g. Design Inspo, Reading List)"
                className="w-full min-h-[40px] pl-9 pr-3 py-1.5 text-base sm:text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:border-emerald-500"
              />
            </div>
            <div className="flex items-center gap-2 justify-end">
              <button
                type="submit"
                disabled={!newFolderName.trim()}
                className="min-h-[40px] px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                Create
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsCreatingFolder(false);
                  setNewFolderName('');
                }}
                className="min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium transition-colors cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {/* Folder Filter Strip */}
        <div className="flex items-center gap-2 overflow-x-auto pb-0.5 -mx-1 px-1">
          <button
            type="button"
            onClick={() => setSelectedFolderId('all')}
            className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer border shrink-0 ${
              effectiveView === 'all'
                ? 'bg-emerald-600 border-emerald-600 text-white shadow-2xs'
                : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200/80 dark:border-slate-700/80 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" />
            <span>All Saved</span>
            <span
              className={`text-[10px] font-mono tabular-nums px-1.5 py-0.5 rounded-md ${
                effectiveView === 'all'
                  ? 'bg-white/20 text-white'
                  : 'bg-slate-200/70 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              {savedPosts.length}
            </span>
          </button>

          {bookmarkFolders.map(folder => {
            const isActive = effectiveView === folder.id;
            const count = getFolderSavedCount(folder.postIds);
            return (
              <button
                key={folder.id}
                type="button"
                onClick={() => setSelectedFolderId(folder.id)}
                className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer border shrink-0 ${
                  isActive
                    ? 'bg-emerald-600 border-emerald-600 text-white shadow-2xs'
                    : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200/80 dark:border-slate-700/80 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {isActive ? (
                  <FolderOpen className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <Folder className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                )}
                <span className="max-w-[140px] truncate">{folder.name}</span>
                <span
                  className={`text-[10px] font-mono tabular-nums px-1.5 py-0.5 rounded-md ${
                    isActive
                      ? 'bg-white/20 text-white'
                      : 'bg-slate-200/70 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}

          {bookmarkFolders.length > 0 && (
            <button
              type="button"
              onClick={() => setSelectedFolderId('uncategorized')}
              className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer border shrink-0 ${
                effectiveView === 'uncategorized'
                  ? 'bg-emerald-600 border-emerald-600 text-white shadow-2xs'
                  : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200/80 dark:border-slate-700/80 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <span>Uncategorized</span>
              <span
                className={`text-[10px] font-mono tabular-nums px-1.5 py-0.5 rounded-md ${
                  effectiveView === 'uncategorized'
                    ? 'bg-white/20 text-white'
                    : 'bg-slate-200/70 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {uncategorizedPosts.length}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Selected Custom Folder Management Toolbar */}
      {activeCustomFolder && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl px-4 py-3 shadow-xs flex flex-wrap items-center justify-between gap-2.5">
          {isRenamingFolder ? (
            <form onSubmit={handleRenameSubmit} className="flex items-center gap-2 flex-1 min-w-[200px]">
              <input
                type="text"
                autoFocus
                maxLength={32}
                value={renameValue}
                onChange={(e) => setRenameValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setIsRenamingFolder(false);
                }}
                className="flex-1 min-h-[38px] px-3 py-1 text-base sm:text-xs rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-hidden focus:border-emerald-500"
              />
              <button
                type="submit"
                disabled={!renameValue.trim()}
                className="min-h-[38px] px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-semibold cursor-pointer"
              >
                Save
              </button>
              <button
                type="button"
                onClick={() => setIsRenamingFolder(false)}
                className="min-h-[38px] px-2.5 py-1 rounded-lg text-xs text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
            </form>
          ) : (
            <div className="flex items-center gap-2 min-w-0">
              <FolderOpen className="w-4 h-4 text-emerald-500 shrink-0" />
              <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                {activeCustomFolder.name}
              </span>
              <span className="text-xs text-slate-400 font-mono tabular-nums shrink-0">
                · {displayedPosts.length} {displayedPosts.length === 1 ? 'post' : 'posts'}
              </span>
            </div>
          )}

          {!isRenamingFolder && (
            <div className="flex items-center gap-1.5 flex-wrap">
              {savedPosts.length > 0 && (
                <button
                  type="button"
                  onClick={openManagePostsSheet}
                  className="min-h-[36px] px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Posts</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setRenameValue(activeCustomFolder.name);
                  setIsRenamingFolder(true);
                  setConfirmDeleteId(null);
                }}
                className="min-h-[36px] px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
                aria-label="Rename folder"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Rename</span>
              </button>

              {confirmDeleteId === activeCustomFolder.id ? (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleConfirmDelete(activeCustomFolder.id)}
                    className="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer"
                  >
                    Confirm Delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(null)}
                    className="min-h-[36px] px-2 py-1.5 rounded-xl text-xs text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(activeCustomFolder.id)}
                  className="min-h-[36px] px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
                  aria-label="Delete folder"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Delete</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Posts List / Empty States */}
      {savedPosts.length === 0 ? (
        <div className="text-center py-14 sm:py-16 bg-white dark:bg-slate-900 rounded-2xl sm:rounded-3xl border border-slate-200/80 dark:border-slate-800 p-6 sm:p-8">
          <Bookmark className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-3 stroke-1" />
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
            No saved posts yet
          </p>
          <p className="text-xs text-slate-400 mt-1 max-w-xs mx-auto">
            Tap the bookmark icon on any post in the feed to save it here and organize it into folders.
          </p>
          <button
            onClick={() => setActiveTab('feed')}
            className="min-h-[44px] mt-4 px-5 py-2.5 bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold rounded-xl hover:bg-slate-800 cursor-pointer"
          >
            Explore Feed
          </button>
        </div>
      ) : displayedPosts.length === 0 ? (
        <div className="text-center py-14 sm:py-16 bg-white dark:bg-slate-900 rounded-2xl sm:rounded-3xl border border-slate-200/80 dark:border-slate-800 p-6 sm:p-8">
          <Folder className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-3 stroke-1" />
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
            {effectiveView === 'uncategorized'
              ? 'Every saved post is organized'
              : `No posts in "${activeCustomFolder?.name}" yet`}
          </p>
          <p className="text-xs text-slate-400 mt-1 max-w-xs mx-auto">
            {effectiveView === 'uncategorized'
              ? 'All of your bookmarked posts have been assigned to custom folders.'
              : 'Add your saved posts here or categorize them directly from the All Saved view.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 mt-4">
            {activeCustomFolder && (
              <button
                type="button"
                onClick={openManagePostsSheet}
                className="min-h-[42px] px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-xl cursor-pointer inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Saved Posts</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setSelectedFolderId('all')}
              className="min-h-[42px] px-4 py-2 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              View All Saved
            </button>
          </div>
        </div>
      ) : (
        displayedPosts.map(post => {
          const assignedFolders = bookmarkFolders.filter(f => f.postIds.includes(post.id));
          const isPickerOpen = openPickerPostId === post.id;

          return (
            <PostCard
              key={post.id}
              post={post}
              extraFooter={
                <div className="mt-2 pt-2.5 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2 flex-wrap">
                  {/* Assigned Folder Tags */}
                  <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                    {assignedFolders.length === 0 ? (
                      <span className="text-[11px] text-slate-400 dark:text-slate-500">
                        Uncategorized
                      </span>
                    ) : (
                      assignedFolders.map(folder => (
                        <button
                          key={folder.id}
                          type="button"
                          onClick={() => setSelectedFolderId(folder.id)}
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                            effectiveView === folder.id
                              ? 'bg-emerald-600 text-white'
                              : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50'
                          }`}
                        >
                          <Folder className="w-3 h-3 shrink-0" />
                          <span className="max-w-[130px] truncate">{folder.name}</span>
                        </button>
                      ))
                    )}
                  </div>

                  {/* Folder Categorization Controls */}
                  <div
                    className="flex items-center gap-1.5 relative"
                    ref={isPickerOpen ? pickerRef : undefined}
                  >
                    {activeCustomFolder && (
                      <button
                        type="button"
                        onClick={() => togglePostInBookmarkFolder(activeCustomFolder.id, post.id)}
                        className="min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-medium text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center gap-1 transition-colors cursor-pointer"
                        title={`Remove from ${activeCustomFolder.name}`}
                      >
                        <FolderMinus className="w-3.5 h-3.5" />
                        <span>Remove</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setOpenPickerPostId(prev => (prev === post.id ? null : post.id));
                        setInlineFolderName('');
                      }}
                      className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1.5 border transition-colors cursor-pointer ${
                        isPickerOpen
                          ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white'
                          : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <FolderPlus className="w-3.5 h-3.5" />
                      <span>Folders</span>
                    </button>

                    {isPickerOpen && (
                      <div className="absolute right-0 bottom-full mb-1.5 w-64 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-2.5 z-30 space-y-2">
                        <div className="flex items-center justify-between px-1">
                          <span className="text-[11px] font-semibold text-slate-900 dark:text-white">
                            Save to Folders
                          </span>
                          <button
                            type="button"
                            onClick={() => setOpenPickerPostId(null)}
                            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                            aria-label="Close folder picker"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {bookmarkFolders.length === 0 ? (
                          <p className="text-[11px] text-slate-400 px-1 py-1">
                            No custom folders yet. Create one below.
                          </p>
                        ) : (
                          <div className="max-h-44 overflow-y-auto space-y-1">
                            {bookmarkFolders.map(folder => {
                              const checked = folder.postIds.includes(post.id);
                              return (
                                <button
                                  key={folder.id}
                                  type="button"
                                  onClick={() => togglePostInBookmarkFolder(folder.id, post.id)}
                                  className={`w-full min-h-[38px] px-2.5 py-1.5 rounded-xl text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                                    checked
                                      ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 font-semibold'
                                      : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                                  }`}
                                >
                                  <span className="flex items-center gap-2 min-w-0">
                                    <Folder className="w-3.5 h-3.5 shrink-0 text-emerald-500" />
                                    <span className="truncate">{folder.name}</span>
                                  </span>
                                  <span
                                    className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 ${
                                      checked
                                        ? 'bg-emerald-600 border-emerald-600 text-white'
                                        : 'border-slate-300 dark:border-slate-600'
                                    }`}
                                  >
                                    {checked && <Check className="w-3 h-3 stroke-[2.5]" />}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        )}

                        <form
                          onSubmit={(e) => handleInlineCreateAndAssign(e, post.id)}
                          className="pt-1.5 border-t border-slate-100 dark:border-slate-800 flex items-center gap-1.5"
                        >
                          <input
                            type="text"
                            maxLength={32}
                            value={inlineFolderName}
                            onChange={(e) => setInlineFolderName(e.target.value)}
                            placeholder="New folder name..."
                            className="flex-1 min-w-0 min-h-[34px] px-2.5 py-1 text-base sm:text-xs rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden"
                          />
                          <button
                            type="submit"
                            disabled={!inlineFolderName.trim()}
                            className="min-h-[34px] px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-semibold cursor-pointer shrink-0"
                          >
                            Add
                          </button>
                        </form>
                      </div>
                    )}
                  </div>
                </div>
              }
            />
          );
        })
      )}

      {/* Bulk Add/Remove Saved Posts Sheet for Active Custom Folder */}
      {isManagePostsOpen && activeCustomFolder && (
        <div
          {...backdropProps}
          onClick={closeManagePosts}
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div
            {...sheetProps}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-lg bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 p-4 pb-sheet space-y-3 max-h-[82dvh] flex flex-col shadow-2xl"
          >
            <div {...handleProps} className="py-1 sm:hidden cursor-grab active:cursor-grabbing">
              <div className="w-11 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto" />
            </div>

            <div {...handleProps} className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                  Organize "{activeCustomFolder.name}"
                </h3>
                <p className="text-[11px] text-slate-400">
                  Select saved posts to include in this folder
                </p>
              </div>
              <button
                type="button"
                onClick={closeManagePosts}
                className="min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={manageQuery}
                onChange={(e) => setManageQuery(e.target.value)}
                placeholder="Filter your saved posts..."
                className="w-full min-h-[40px] pl-9 pr-3 py-1.5 text-base sm:text-xs rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden"
              />
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {filteredSavedForManage.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  No saved posts match your filter.
                </div>
              ) : (
                filteredSavedForManage.map(post => {
                  const selected = draftPostIds.includes(post.id);
                  return (
                    <button
                      key={post.id}
                      type="button"
                      onClick={() => toggleDraftPost(post.id)}
                      className="w-full text-left py-3 px-2 flex items-start gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 rounded-xl transition-colors cursor-pointer"
                    >
                      <UserAvatar
                        src={post.author.avatar}
                        name={post.author.name}
                        className="w-8 h-8 rounded-full object-cover shrink-0 border border-slate-200 dark:border-slate-700 mt-0.5"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 text-xs">
                          <span className="font-semibold text-slate-900 dark:text-white truncate">
                            {post.author.name}
                          </span>
                          <span className="text-slate-400 truncate">@{post.author.handle}</span>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 mt-0.5 break-words">
                          {post.content || (post.images?.length ? 'Image post' : 'Saved post')}
                        </p>
                      </div>
                      <span
                        className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 mt-1 ${
                          selected
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : 'border-slate-300 dark:border-slate-600'
                        }`}
                      >
                        {selected && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                      </span>
                    </button>
                  );
                })
              )}
            </div>

            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
              <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                {draftPostIds.length} selected
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={closeManagePosts}
                  className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveManagePosts}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer shadow-xs"
                >
                  Save Folder
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
