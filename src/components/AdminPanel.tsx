import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { pulseDB, UserAccount } from '../db/database';
import { useSeoMetadata } from '../utils/seo';
import { Community, Comment, DraftPost, Post, UserStory } from '../types';
import { LooporaLogo } from './LooporaLogo';
import { UserAvatar } from './UserAvatar';
import { VerifiedBadge } from './VerifiedBadge';
import { GroupBannerVisual, GroupIconBadge } from '../utils/groupVisuals';
import {
  LayoutDashboard,
  Users,
  FileText,
  Layers,
  CalendarClock,
  Film,
  Settings,
  RefreshCw,
  Search,
  BadgeCheck,
  Trash2,
  Download,
  Lock,
  Unlock,
  Sun,
  Moon,
  ExternalLink,
  Check,
  X,
  MessageSquare,
  Send,
  Pencil,
  Menu
} from 'lucide-react';

type AdminSection = 'overview' | 'users' | 'posts' | 'groups' | 'queue' | 'stories' | 'system';

const VERIFIED_CATEGORIES = ['Creator', 'Business', 'Brand', 'Media', 'Educator', 'Public Figure'];

export const AdminPanel: React.FC = () => {
  const [section, setSection] = useState<AdminSection>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  const [theme, setTheme] = useState<'dark' | 'light'>('dark');

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  // Optional passcode gate persisted in local database
  const [storedPin, setStoredPin] = useState<string>('');
  const [isUnlocked, setIsUnlocked] = useState<boolean>(true);
  const [pinEntry, setPinEntry] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [newPinInput, setNewPinInput] = useState('');

  // Database state
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [posts, setPosts] = useState<Post[]>([]);
  const [commentsByPost, setCommentsByPost] = useState<Record<string, Comment[]>>({});
  const [groups, setGroups] = useState<Community[]>([]);
  const [drafts, setDrafts] = useState<DraftPost[]>([]);
  const [stories, setStories] = useState<UserStory[]>([]);

  // Filters & confirmation state
  const [userSearch, setUserSearch] = useState('');
  const [userFilter, setUserFilter] = useState<'all' | 'verified' | 'standard'>('all');
  const [postSearch, setPostSearch] = useState('');
  const [postFilter, setPostFilter] = useState<'all' | 'media' | 'polls' | 'groups'>('all');
  const [expandedPostId, setExpandedPostId] = useState<string | null>(null);
  const [groupSearch, setGroupSearch] = useState('');
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [groupEditDraft, setGroupEditDraft] = useState({ name: '', category: '', description: '' });
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);

  const notify = (msg: string) => {
    setStatusBanner(msg);
    window.setTimeout(() => {
      setStatusBanner(prev => (prev === msg ? null : prev));
    }, 3200);
  };

  const loadAll = useCallback(async () => {
    setIsLoading(true);
    try {
      const [loadedUsers, loadedPosts, loadedComments, loadedGroups, loadedDrafts, loadedStories, prefs] =
        await Promise.all([
          pulseDB.getAllUsers(),
          pulseDB.getAllPosts(),
          pulseDB.getAllComments(),
          pulseDB.getAllCommunities(),
          pulseDB.getAllDraftPosts(),
          pulseDB.getAllStories(),
          pulseDB.getPreferences()
        ]);
      setUsers(loadedUsers);
      setPosts(loadedPosts);
      setCommentsByPost(loadedComments);
      setGroups(loadedGroups);
      setDrafts(loadedDrafts);
      setStories(loadedStories);
      if (prefs.adminTheme === 'dark' || prefs.adminTheme === 'light') {
        setTheme(prefs.adminTheme);
      }
      if (prefs.hasAdminPin) {
        setStoredPin('configured');
        setIsUnlocked(false);
      } else {
        setStoredPin('');
        setIsUnlocked(false);
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const totalComments = useMemo(
    () => Object.values(commentsByPost).reduce((sum, list) => sum + list.length, 0),
    [commentsByPost]
  );

  const totalStorySlides = useMemo(
    () => stories.reduce((sum, s) => sum + s.slides.length, 0),
    [stories]
  );

  const verifiedUsersCount = useMemo(
    () => users.filter(u => u.isVerified).length,
    [users]
  );

  const estimatedBytes = useMemo(() => {
    try {
      const payload = JSON.stringify({ users, posts, commentsByPost, groups, drafts, stories });
      return payload.length;
    } catch {
      return 0;
    }
  }, [users, posts, commentsByPost, groups, drafts, stories]);

  const formatBytes = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  // --- Admin Mutations ---
  const handleToggleUserVerified = async (user: UserAccount, category?: string) => {
    const nextVerified = category ? true : !user.isVerified;
    const nowLabel = new Date().toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
    const updated: UserAccount = {
      ...user,
      isVerified: nextVerified,
      verifiedCategory: nextVerified
        ? category || user.verifiedCategory || user.verificationApplication?.category || 'Business'
        : undefined,
      verifiedAt: nextVerified
        ? user.verifiedAt || nowLabel
        : undefined,
      verificationApplication:
        nextVerified && user.verificationApplication?.status === 'pending'
          ? {
              ...user.verificationApplication,
              status: 'approved',
              reviewedAt: nowLabel
            }
          : user.verificationApplication
    };
    await pulseDB.saveUser(updated);
    setUsers(prev => prev.map(u => (u.id === user.id ? updated : u)));
    notify(
      updated.isVerified
        ? `Verified @${updated.handle} (${updated.verifiedCategory})`
        : `Removed verification from @${updated.handle}`
    );
  };

  const handleReviewVerificationApplication = async (
    user: UserAccount,
    decision: 'approved' | 'rejected'
  ) => {
    const nowLabel = new Date().toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
    const app = user.verificationApplication;
    if (!app) return;

    const updated: UserAccount =
      decision === 'approved'
        ? {
            ...user,
            isVerified: true,
            verifiedCategory: app.category || 'Creator',
            verifiedAt: nowLabel,
            verificationApplication: {
              ...app,
              status: 'approved',
              reviewedAt: nowLabel
            }
          }
        : {
            ...user,
            isVerified: false,
            verificationApplication: {
              ...app,
              status: 'rejected',
              reviewedAt: nowLabel
            }
          };

    await pulseDB.saveUser(updated);
    setUsers(prev => prev.map(u => (u.id === user.id ? updated : u)));
    notify(
      decision === 'approved'
        ? `Approved verification for @${updated.handle}`
        : `Rejected verification application for @${updated.handle}`
    );
  };

  const handleDeleteUser = async (userId: string) => {
    await pulseDB.deleteUser(userId);
    setUsers(prev => prev.filter(u => u.id !== userId));
    setConfirmDeleteKey(null);
    notify('Account removed from database');
  };

  const handleDeletePost = async (postId: string) => {
    await pulseDB.deletePost(postId);
    setPosts(prev => prev.filter(p => p.id !== postId));
    setCommentsByPost(prev => {
      const copy = { ...prev };
      delete copy[postId];
      return copy;
    });
    setConfirmDeleteKey(null);
    notify('Post deleted');
  };

  const handleDeleteComment = async (postId: string, commentId: string) => {
    await pulseDB.deleteComment(commentId);
    setCommentsByPost(prev => ({
      ...prev,
      [postId]: (prev[postId] || []).filter(c => c.id !== commentId)
    }));
    const targetPost = posts.find(p => p.id === postId);
    if (targetPost) {
      const updatedPost: Post = {
        ...targetPost,
        commentsCount: Math.max(0, targetPost.commentsCount - 1)
      };
      await pulseDB.savePost(updatedPost);
      setPosts(prev => prev.map(p => (p.id === postId ? updatedPost : p)));
    }
    notify('Comment deleted');
  };

  const handleSaveGroupEdit = async (group: Community) => {
    const updated: Community = {
      ...group,
      name: groupEditDraft.name.trim() || group.name,
      category: groupEditDraft.category.trim() || group.category,
      description: groupEditDraft.description.trim() || group.description
    };
    await pulseDB.saveCommunity(updated);
    setGroups(prev => prev.map(g => (g.id === group.id ? updated : g)));
    setEditingGroupId(null);
    notify(`Updated group "${updated.name}"`);
  };

  const handleDeleteGroup = async (groupId: string) => {
    await pulseDB.deleteCommunity(groupId);
    setGroups(prev => prev.filter(g => g.id !== groupId));
    setConfirmDeleteKey(null);
    notify('Group deleted');
  };

  const handleForcePublishDraft = async (draft: DraftPost) => {
    const author = users.find(u => u.id === draft.authorId) || draft.author;
    const now = Date.now();
    const newPost: Post = {
      id: `post_${now}_${Math.random().toString(36).slice(2, 6)}`,
      author,
      content: draft.content,
      images: draft.images,
      poll: draft.poll
        ? {
            id: `poll_${now}`,
            question: draft.poll.question,
            options: draft.poll.options.map((text, idx) => ({
              id: `opt_${idx + 1}`,
              text,
              votes: 0,
              voters: []
            })),
            totalVotes: 0,
            expiresAt: '24h left'
          }
        : undefined,
      tags: draft.tags,
      communityId: draft.communityId,
      createdAt: 'Just now',
      likesCount: 0,
      commentsCount: 0,
      repostsCount: 0,
      bookmarksCount: 0,
      likedBy: [],
      repostedBy: [],
      bookmarkedBy: []
    };

    await pulseDB.savePost(newPost);
    await pulseDB.deleteDraftPost(draft.id);
    setPosts(prev => [newPost, ...prev]);
    setDrafts(prev => prev.filter(d => d.id !== draft.id));
    notify('Queued item published to live feed');
  };

  const handleDeleteDraft = async (draftId: string) => {
    await pulseDB.deleteDraftPost(draftId);
    setDrafts(prev => prev.filter(d => d.id !== draftId));
    setConfirmDeleteKey(null);
    notify('Queued item removed');
  };

  const handleDeleteStorySlide = async (story: UserStory, slideId: string) => {
    const remaining = story.slides.filter(s => s.id !== slideId);
    if (remaining.length === 0) {
      await pulseDB.deleteStory(story.id);
      setStories(prev => prev.filter(s => s.id !== story.id));
    } else {
      const updated = { ...story, slides: remaining };
      await pulseDB.saveStory(updated);
      setStories(prev => prev.map(s => (s.id === story.id ? updated : s)));
    }
    notify('Story slide removed');
  };

  const handlePruneExpiredStories = async () => {
    const now = Date.now();
    let removedCount = 0;
    const nextStories: UserStory[] = [];
    for (const story of stories) {
      const activeSlides = story.slides.filter(s => !s.expiresAtMs || s.expiresAtMs > now);
      removedCount += story.slides.length - activeSlides.length;
      if (activeSlides.length === 0) {
        await pulseDB.deleteStory(story.id);
      } else if (activeSlides.length !== story.slides.length) {
        const updated = { ...story, slides: activeSlides };
        await pulseDB.saveStory(updated);
        nextStories.push(updated);
      } else {
        nextStories.push(story);
      }
    }
    setStories(nextStories);
    notify(removedCount > 0 ? `Pruned ${removedCount} expired story slides` : 'No expired story slides found');
  };

  const handleExportSnapshot = () => {
    const snapshot = {
      exportedAt: new Date().toISOString(),
      users: users.map(({ passwordHash: _pw, ...safeUser }) => safeUser),
      posts,
      commentsByPost,
      groups,
      drafts,
      stories
    };
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `loopora-admin-snapshot-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    notify('Database snapshot downloaded');
  };

  useSeoMetadata({
    title: 'Admin Console – Loopora',
    description: 'Internal moderation and operations console for Loopora.',
    canonicalPath: '/admin',
    robots: 'noindex, nofollow'
  });

  const handleUnlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!storedPin) {
      if (pinEntry.trim().length < 4) {
        setPinError('Please choose a passcode of at least 4 characters.');
        return;
      }
      const claimed = await pulseDB.claimAdminPin(pinEntry.trim());
      if (claimed) {
        setStoredPin('configured');
        setIsUnlocked(true);
        setPinEntry('');
        setPinError(null);
        notify('Admin passcode saved to local database');
      } else {
        setPinError('Unable to claim admin passcode. Please refresh and try again.');
      }
      return;
    }

    const valid = await pulseDB.verifyAdminPin(pinEntry);
    if (valid) {
      setIsUnlocked(true);
      setPinEntry('');
      setPinError(null);
    } else {
      setPinError('Incorrect access passcode.');
    }
  };

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newPinInput.trim();
    try {
      await pulseDB.savePreferences({ adminPin: cleaned });
      if (cleaned) {
        setStoredPin('configured');
        setNewPinInput('');
        notify('Admin passcode updated in local database');
      } else {
        setStoredPin('');
        notify('Admin passcode cleared');
      }
    } catch {
      notify('Unable to update passcode in local database');
    }
  };

  // Filtered lists
  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter(u => {
      if (userFilter === 'verified' && !u.isVerified) return false;
      if (userFilter === 'standard' && u.isVerified) return false;
      if (q) {
        const hay = `${u.name} ${u.handle} ${u.email} ${u.location || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [users, userSearch, userFilter]);

  const filteredPosts = useMemo(() => {
    const q = postSearch.trim().toLowerCase();
    return posts.filter(p => {
      if (postFilter === 'media' && !(p.images && p.images.length > 0)) return false;
      if (postFilter === 'polls' && !p.poll) return false;
      if (postFilter === 'groups' && !p.communityId) return false;
      if (q) {
        const hay = `${p.author.name} ${p.author.handle} ${p.content} ${(p.tags || []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [posts, postSearch, postFilter]);

  const filteredGroups = useMemo(() => {
    const q = groupSearch.trim().toLowerCase();
    return groups.filter(g => {
      if (!q) return true;
      return `${g.name} ${g.category} ${g.tag} ${g.description}`.toLowerCase().includes(q);
    });
  }, [groups, groupSearch]);

  if (!isUnlocked) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex items-center justify-center p-4">
        <div className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <LooporaLogo size="sm" />
            <span className="text-xs font-mono text-slate-400">Console Lock</span>
          </div>
          <div className="space-y-1">
            <h1 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Lock className="w-4 h-4 text-emerald-500" />
              <span>{storedPin ? 'Offsite Admin Access' : 'Set Admin Passcode'}</span>
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {storedPin
                ? 'Enter your configured console passcode to unlock administration tools.'
                : 'Create an access passcode (4+ characters) to protect the local administration console.'}
            </p>
          </div>
          <form onSubmit={handleUnlockSubmit} className="space-y-3">
            {pinError && (
              <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-500">
                {pinError}
              </div>
            )}
            <input
              type="password"
              value={pinEntry}
              onChange={(e) => setPinEntry(e.target.value)}
              placeholder={storedPin ? 'Enter passcode' : 'Choose a passcode (4+ chars)'}
              autoFocus
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-hidden focus:border-emerald-500"
            />
            <button
              type="submit"
              className="w-full min-h-[44px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer transition-colors"
            >
              {storedPin ? 'Unlock Console' : 'Save Passcode & Unlock'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const navItems: { id: AdminSection; label: string; icon: React.ElementType; count?: number }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'users', label: 'Accounts', icon: Users, count: users.length },
    { id: 'posts', label: 'Posts', icon: FileText, count: posts.length },
    { id: 'groups', label: 'Groups', icon: Layers, count: groups.length },
    { id: 'queue', label: 'Queue', icon: CalendarClock, count: drafts.length },
    { id: 'stories', label: 'Stories', icon: Film, count: totalStorySlides },
    { id: 'system', label: 'System', icon: Settings }
  ];

  const sectionTitle = navItems.find(i => i.id === section)?.label || 'Overview';

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col justify-between border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 sticky top-0 h-screen">
        <div className="space-y-6">
          <div className="px-2 pt-1 space-y-1">
            <LooporaLogo size="sm" />
            <p className="text-[11px] font-mono text-slate-400">
              Offsite Operations Console
            </p>
          </div>

          <nav className="space-y-1">
            {navItems.map(item => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={`w-full min-h-[40px] px-3 py-2 rounded-xl text-xs font-medium flex items-center justify-between transition-colors cursor-pointer ${
                    active
                      ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  {item.count !== undefined && (
                    <span className="font-mono text-[11px] tabular-nums opacity-75">
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
          <a
            href="/"
            className="w-full min-h-[38px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-600 dark:text-slate-300 flex items-center justify-between transition-colors"
          >
            <span>Public Feed</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div
          onClick={() => setMobileNavOpen(false)}
          className="fixed inset-0 z-50 bg-black/50 lg:hidden"
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            className="w-64 h-full bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 p-4 flex flex-col justify-between"
          >
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <LooporaLogo size="sm" />
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(false)}
                  className="p-2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                  aria-label="Close navigation"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <nav className="space-y-1">
                {navItems.map(item => {
                  const Icon = item.icon;
                  const active = section === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setSection(item.id);
                        setMobileNavOpen(false);
                      }}
                      className={`w-full min-h-[42px] px-3 py-2 rounded-xl text-xs font-medium flex items-center justify-between cursor-pointer ${
                        active
                          ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className="w-4 h-4" />
                        <span>{item.label}</span>
                      </span>
                      {item.count !== undefined && (
                        <span className="font-mono text-[11px] tabular-nums opacity-75">
                          {item.count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>
            </div>
            <a
              href="/"
              className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-600 dark:text-slate-300 flex items-center justify-between"
            >
              <span>Public Feed</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-14 sm:h-16 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-950/95 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden min-w-[40px] min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 text-xs min-w-0">
              <span className="text-slate-400 whitespace-nowrap hidden sm:inline">Offsite Console</span>
              <span className="text-slate-300 dark:text-slate-700 hidden sm:inline">/</span>
              <h1 className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                {sectionTitle}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {storedPin && (
              <button
                type="button"
                onClick={() => setIsUnlocked(false)}
                className="min-h-[38px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5 cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Lock</span>
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                setTheme(prev => {
                  const next = prev === 'dark' ? 'light' : 'dark';
                  void pulseDB.savePreferences({ adminTheme: next });
                  return next;
                })
              }
              className="w-9 h-9 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={loadAll}
              className="min-h-[38px] px-3 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold flex items-center gap-1.5 hover:bg-slate-800 dark:hover:bg-slate-100 cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              <span>Sync Data</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-6xl w-full mx-auto space-y-6">
          {statusBanner && (
            <div className="px-4 py-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs font-medium text-emerald-700 dark:text-emerald-300 flex items-center justify-between gap-2">
              <span>{statusBanner}</span>
              <button
                type="button"
                onClick={() => setStatusBanner(null)}
                className="text-emerald-600 dark:text-emerald-400 cursor-pointer"
                aria-label="Dismiss"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* OVERVIEW */}
          {section === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
                  <div className="text-xs text-slate-500 dark:text-slate-400">Accounts</div>
                  <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
                    {users.length}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1 font-mono tabular-nums">
                    {verifiedUsersCount} verified
                  </div>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
                  <div className="text-xs text-slate-500 dark:text-slate-400">Published Posts</div>
                  <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
                    {posts.length}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1 font-mono tabular-nums">
                    {totalComments} comments
                  </div>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
                  <div className="text-xs text-slate-500 dark:text-slate-400">Groups</div>
                  <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
                    {groups.length}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1 font-mono tabular-nums">
                    {totalStorySlides} active story slides
                  </div>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
                  <div className="text-xs text-slate-500 dark:text-slate-400">Queue &amp; Storage</div>
                  <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
                    {drafts.length}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1 font-mono tabular-nums">
                    {formatBytes(estimatedBytes)} payload
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Recent Accounts */}
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                      Registered Accounts
                    </h2>
                    <button
                      type="button"
                      onClick={() => setSection('users')}
                      className="text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                    >
                      Manage all
                    </button>
                  </div>
                  {users.length === 0 ? (
                    <p className="text-xs text-slate-400 py-6 text-center">No accounts stored.</p>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                      {users.slice(0, 5).map(u => (
                        <div key={u.id} className="py-2.5 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <UserAvatar
                              src={u.avatar}
                              name={u.name}
                              className="w-8 h-8 rounded-full object-cover shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1">
                                <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                                  {u.name}
                                </span>
                                {u.isVerified && <VerifiedBadge size="xs" />}
                              </div>
                              <div className="text-[11px] text-slate-400 truncate">
                                @{u.handle} · {u.email}
                              </div>
                            </div>
                          </div>
                          <span className="text-[11px] font-mono tabular-nums text-slate-500 shrink-0">
                            {u.followersCount} followers
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Recent Posts */}
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                      Latest Posts
                    </h2>
                    <button
                      type="button"
                      onClick={() => setSection('posts')}
                      className="text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                    >
                      Moderate posts
                    </button>
                  </div>
                  {posts.length === 0 ? (
                    <p className="text-xs text-slate-400 py-6 text-center">No posts stored.</p>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                      {posts.slice(0, 5).map(p => (
                        <div key={p.id} className="py-2.5 space-y-1">
                          <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                            <span className="font-medium text-slate-700 dark:text-slate-300">
                              @{p.author.handle}
                            </span>
                            <span className="font-mono tabular-nums">{p.createdAt}</span>
                          </div>
                          <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-1">
                            {p.content || (p.images?.length ? 'Media post' : 'Poll')}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ACCOUNTS */}
          {section === 'users' && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-sm">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Search name, handle, or email..."
                    className="w-full min-h-[40px] pl-9 pr-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-hidden"
                  />
                </div>

                <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs self-start">
                  {(['all', 'verified', 'standard'] as const).map(f => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setUserFilter(f)}
                      className={`min-h-[32px] px-3 rounded-lg font-medium capitalize cursor-pointer ${
                        userFilter === f
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 font-medium">
                      <th className="py-2.5 pr-4">Account</th>
                      <th className="py-2.5 px-3">Email</th>
                      <th className="py-2.5 px-3 text-right">Followers</th>
                      <th className="py-2.5 px-3">Verification</th>
                      <th className="py-2.5 pl-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredUsers.map(u => {
                      const confirmKey = `user:${u.id}`;
                      return (
                        <tr key={u.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className="py-3 pr-4">
                            <div className="flex items-center gap-2.5 min-w-[180px]">
                              <UserAvatar
                                src={u.avatar}
                                name={u.name}
                                className="w-8 h-8 rounded-full object-cover shrink-0"
                              />
                              <div className="min-w-0">
                                <div className="flex items-center gap-1 font-semibold text-slate-900 dark:text-white">
                                  <span className="truncate">{u.name}</span>
                                  {u.isVerified && <VerifiedBadge size="xs" />}
                                </div>
                                <div className="text-[11px] text-slate-400">@{u.handle}</div>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-3 text-slate-600 dark:text-slate-300 font-mono text-[11px]">
                            {u.email}
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-200">
                            {u.followersCount.toLocaleString()}
                          </td>
                          <td className="py-3 px-3">
                            <div className="space-y-1.5">
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleToggleUserVerified(u)}
                                  className={`min-h-[30px] px-2.5 rounded-lg text-[11px] font-medium border cursor-pointer transition-colors whitespace-nowrap ${
                                    u.isVerified
                                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                                      : 'border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:border-emerald-500'
                                  }`}
                                >
                                  {u.isVerified ? 'Verified' : 'Verify'}
                                </button>
                                {u.isVerified && (
                                  <select
                                    value={u.verifiedCategory || 'Creator'}
                                    onChange={(e) => handleToggleUserVerified(u, e.target.value)}
                                    className="min-h-[30px] px-2 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] text-slate-700 dark:text-slate-200"
                                  >
                                    {VERIFIED_CATEGORIES.map(cat => (
                                      <option key={cat} value={cat}>
                                        {cat}
                                      </option>
                                    ))}
                                  </select>
                                )}
                              </div>
                              {!u.isVerified && u.verificationApplication?.status === 'pending' && (
                                <div className="flex items-center gap-1.5 text-[11px]">
                                  <span className="text-amber-600 dark:text-amber-400 font-medium">
                                    App ({u.verificationApplication.category})
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => handleReviewVerificationApplication(u, 'approved')}
                                    className="px-2 py-0.5 rounded-md bg-emerald-600 text-white font-semibold cursor-pointer"
                                  >
                                    Approve
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleReviewVerificationApplication(u, 'rejected')}
                                    className="px-2 py-0.5 rounded-md border border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-400 font-semibold cursor-pointer"
                                  >
                                    Reject
                                  </button>
                                </div>
                              )}
                            </div>
                          </td>
                          <td className="py-3 pl-3 text-right">
                            {confirmDeleteKey === confirmKey ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleDeleteUser(u.id)}
                                  className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-semibold cursor-pointer"
                                >
                                  Confirm
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteKey(null)}
                                  className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteKey(confirmKey)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                                aria-label={`Delete ${u.name}`}
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {filteredUsers.length === 0 && (
                  <p className="text-center py-8 text-xs text-slate-400">
                    No matching accounts found.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* POSTS MODERATION */}
          {section === 'posts' && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-sm">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={postSearch}
                    onChange={(e) => setPostSearch(e.target.value)}
                    placeholder="Search posts, authors, or #tags..."
                    className="w-full min-h-[40px] pl-9 pr-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-hidden"
                  />
                </div>

                <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs self-start">
                  {(['all', 'media', 'polls', 'groups'] as const).map(f => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setPostFilter(f)}
                      className={`min-h-[32px] px-3 rounded-lg font-medium capitalize cursor-pointer ${
                        postFilter === f
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredPosts.map(post => {
                  const postComments = commentsByPost[post.id] || [];
                  const expanded = expandedPostId === post.id;
                  const confirmKey = `post:${post.id}`;

                  return (
                    <div key={post.id} className="py-3.5 space-y-2.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0 flex-1">
                          <UserAvatar
                            src={post.author.avatar}
                            name={post.author.name}
                            className="w-8 h-8 rounded-full object-cover shrink-0 mt-0.5"
                          />
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <span className="font-semibold text-slate-900 dark:text-white">
                                {post.author.name}
                              </span>
                              <span className="text-slate-400">@{post.author.handle}</span>
                              <span className="text-slate-300 dark:text-slate-700">·</span>
                              <span className="font-mono text-[11px] text-slate-400">{post.createdAt}</span>
                              {post.communityId && (
                                <>
                                  <span className="text-slate-300 dark:text-slate-700">·</span>
                                  <span className="text-[11px] text-emerald-600 dark:text-emerald-400">
                                    Group Post
                                  </span>
                                </>
                              )}
                            </div>
                            <p className="text-xs text-slate-700 dark:text-slate-200 whitespace-pre-wrap break-words">
                              {post.content || '(No caption text)'}
                            </p>
                            <div className="flex items-center gap-4 text-[11px] font-mono tabular-nums text-slate-400 pt-0.5">
                              <span>{post.likesCount} likes</span>
                              <span>{postComments.length} comments</span>
                              <span>{post.repostsCount} reposts</span>
                              {post.images && post.images.length > 0 && (
                                <span>{post.images.length} images</span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {postComments.length > 0 && (
                            <button
                              type="button"
                              onClick={() => setExpandedPostId(expanded ? null : post.id)}
                              className="min-h-[32px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1 cursor-pointer"
                            >
                              <MessageSquare className="w-3 h-3" />
                              <span>{expanded ? 'Hide' : 'Comments'}</span>
                            </button>
                          )}

                          {confirmDeleteKey === confirmKey ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleDeletePost(post.id)}
                                className="px-2.5 py-1.5 rounded-lg bg-rose-600 text-white text-[11px] font-semibold cursor-pointer"
                              >
                                Delete
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteKey(null)}
                                className="px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteKey(confirmKey)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                              aria-label="Delete post"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>

                      {expanded && postComments.length > 0 && (
                        <div className="ml-11 pl-3 border-l border-slate-200 dark:border-slate-800 space-y-2">
                          {postComments.map(c => (
                            <div key={c.id} className="flex items-center justify-between gap-2 text-xs py-1">
                              <div className="min-w-0">
                                <span className="font-semibold text-slate-800 dark:text-slate-200 mr-1.5">
                                  @{c.author.handle}
                                </span>
                                <span className="text-slate-600 dark:text-slate-300 break-words">
                                  {c.content}
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleDeleteComment(post.id, c.id)}
                                className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer shrink-0"
                                aria-label="Delete comment"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
                {filteredPosts.length === 0 && (
                  <p className="text-center py-8 text-xs text-slate-400">
                    No matching posts found.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* GROUPS MANAGEMENT */}
          {section === 'groups' && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
              <div className="relative max-w-sm">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={groupSearch}
                  onChange={(e) => setGroupSearch(e.target.value)}
                  placeholder="Search groups..."
                  className="w-full min-h-[40px] pl-9 pr-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-hidden"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {filteredGroups.map(group => {
                  const isEditing = editingGroupId === group.id;
                  const confirmKey = `group:${group.id}`;

                  return (
                    <div
                      key={group.id}
                      className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30"
                    >
                      <GroupBannerVisual group={group} className="h-16 w-full" />
                      <div className="p-4 pt-0 space-y-3">
                        <div className="flex items-end justify-between gap-2 -mt-5 relative">
                          <GroupIconBadge group={group} size="sm" />
                          <div className="flex items-center gap-1.5 pt-5">
                            <button
                              type="button"
                              onClick={() => {
                                if (isEditing) {
                                  setEditingGroupId(null);
                                } else {
                                  setEditingGroupId(group.id);
                                  setGroupEditDraft({
                                    name: group.name,
                                    category: group.category,
                                    description: group.description
                                  });
                                }
                              }}
                              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                              aria-label="Edit group"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            {confirmDeleteKey === confirmKey ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleDeleteGroup(group.id)}
                                  className="px-2 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-semibold cursor-pointer"
                                >
                                  Delete
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteKey(null)}
                                  className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteKey(confirmKey)}
                                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-400 hover:text-rose-500 cursor-pointer"
                                aria-label="Delete group"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        {isEditing ? (
                          <div className="space-y-2">
                            <input
                              type="text"
                              value={groupEditDraft.name}
                              onChange={(e) => setGroupEditDraft(prev => ({ ...prev, name: e.target.value }))}
                              className="w-full min-h-[36px] px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                            />
                            <input
                              type="text"
                              value={groupEditDraft.category}
                              onChange={(e) => setGroupEditDraft(prev => ({ ...prev, category: e.target.value }))}
                              className="w-full min-h-[36px] px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                            />
                            <textarea
                              value={groupEditDraft.description}
                              onChange={(e) => setGroupEditDraft(prev => ({ ...prev, description: e.target.value }))}
                              rows={2}
                              className="w-full p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs resize-none"
                            />
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setEditingGroupId(null)}
                                className="px-3 py-1.5 rounded-lg text-xs border border-slate-200 dark:border-slate-700 cursor-pointer"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSaveGroupEdit(group)}
                                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white flex items-center gap-1 cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>Save</span>
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-1">
                            <div className="text-sm font-semibold text-slate-900 dark:text-white">
                              {group.name}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              {group.category} · #{group.tag} · {group.memberIds.length} members
                            </div>
                            <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                              {group.description}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
              {filteredGroups.length === 0 && (
                <p className="text-center py-8 text-xs text-slate-400">No groups found.</p>
              )}
            </div>
          )}

          {/* QUEUE */}
          {section === 'queue' && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Scheduled &amp; Draft Queue ({drafts.length})
              </h2>
              {drafts.length === 0 ? (
                <p className="text-xs text-slate-400 py-8 text-center">
                  No scheduled or drafted posts in queue.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {drafts.map(draft => (
                    <div key={draft.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-semibold text-slate-900 dark:text-white">
                            @{draft.author.handle}
                          </span>
                          <span className="text-slate-300 dark:text-slate-700">·</span>
                          <span className={draft.status === 'scheduled' ? 'text-emerald-600 dark:text-emerald-400 font-medium' : 'text-slate-400'}>
                            {draft.status === 'scheduled' && draft.scheduledForMs
                              ? `Scheduled ${new Date(draft.scheduledForMs).toLocaleString()}`
                              : 'Draft'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                          {draft.content || '(Attachment / Poll only)'}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleForcePublishDraft(draft)}
                          className="min-h-[34px] px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                        >
                          <Send className="w-3 h-3" />
                          <span>Publish Now</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteDraft(draft.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                          aria-label="Delete draft"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* STORIES */}
          {section === 'stories' && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Active Stories ({totalStorySlides} slides)
                </h2>
                <button
                  type="button"
                  onClick={handlePruneExpiredStories}
                  className="min-h-[34px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Prune Expired
                </button>
              </div>
              {stories.length === 0 ? (
                <p className="text-xs text-slate-400 py-8 text-center">No active stories.</p>
              ) : (
                <div className="space-y-3">
                  {stories.map(story => (
                    <div key={story.id} className="border border-slate-200 dark:border-slate-800 rounded-xl p-3 space-y-2">
                      <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-white">
                        <UserAvatar src={story.user.avatar} name={story.user.name} className="w-6 h-6 rounded-full object-cover" />
                        <span>{story.user.name}</span>
                        <span className="text-slate-400 font-normal">@{story.user.handle}</span>
                      </div>
                      <div className="divide-y divide-slate-100 dark:divide-slate-800">
                        {story.slides.map(slide => (
                          <div key={slide.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                            <div className="min-w-0">
                              <span className="text-slate-700 dark:text-slate-200 truncate block">
                                {slide.caption || slide.text || (slide.mediaUrl ? 'Media slide' : 'Story slide')}
                              </span>
                              <span className="text-[11px] text-slate-400 font-mono">
                                {slide.timestamp}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleDeleteStorySlide(story, slide.id)}
                              className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer"
                              aria-label="Delete slide"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* SYSTEM & SECURITY */}
          {section === 'system' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                  <Download className="w-4 h-4 text-emerald-500" />
                  <span>Database Backup &amp; Maintenance</span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Export a JSON snapshot of accounts, posts, comments, groups, drafts, and stories stored in the local database.
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleExportSnapshot}
                    className="min-h-[40px] px-4 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold flex items-center gap-2 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export Snapshot</span>
                  </button>
                  <button
                    type="button"
                    onClick={handlePruneExpiredStories}
                    className="min-h-[40px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Prune Expired Stories
                  </button>
                </div>
              </div>

              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                  {storedPin ? <Lock className="w-4 h-4 text-emerald-500" /> : <Unlock className="w-4 h-4 text-slate-400" />}
                  <span>Console Passcode Lock</span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {storedPin
                    ? 'A passcode is currently required to unlock this offsite console. Leave blank and save to remove.'
                    : 'Optionally set a local passcode to lock this offsite console.'}
                </p>
                <form onSubmit={handleSavePin} className="flex items-center gap-2 pt-1">
                  <input
                    type="password"
                    value={newPinInput}
                    onChange={(e) => setNewPinInput(e.target.value)}
                    placeholder={storedPin ? 'New passcode (blank removes)' : 'Set console passcode'}
                    className="flex-1 min-h-[40px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-hidden"
                  />
                  <button
                    type="submit"
                    className="min-h-[40px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
                  >
                    Save
                  </button>
                </form>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};
