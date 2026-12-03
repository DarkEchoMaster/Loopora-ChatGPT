import React from 'react';
import { useSocial } from '../context/SocialContext';
import { Home, Compass, Users, MessageSquare, Bookmark, BarChart3, User, Plus, LogIn, UserPlus, LogOut, FolderClock } from 'lucide-react';
import { UserAvatar } from './UserAvatar';
import { VerifiedBadge } from './VerifiedBadge';

export const Sidebar: React.FC = () => {
  const {
    currentUser,
    isAuthenticated,
    signOut,
    activeTab,
    setActiveTab,
    notifications,
    conversations,
    draftPosts,
    setIsDraftsModalOpen,
    setPostManagerTab,
    setIsCreatePostModalOpen,
    setViewingProfileUser,
    openAuthModal
  } = useSocial();

  const unreadNotifs = notifications.filter(n => !n.isRead).length;
  const unreadMessages = currentUser
    ? conversations.reduce(
        (acc, c) => acc + c.messages.filter(m => m.receiverId === currentUser.id && !m.isRead).length,
        0
      )
    : 0;

  interface NavItem {
    id: 'feed' | 'explore' | 'groups' | 'messages' | 'bookmarks' | 'analytics' | 'profile';
    label: string;
    icon: React.ElementType;
    badge?: number;
    requireAuth?: boolean;
  }

  const navItems: NavItem[] = [
    { id: 'feed', label: 'Home Feed', icon: Home },
    { id: 'explore', label: 'Explore', icon: Compass },
    {
      id: 'groups',
      label: 'Groups',
      icon: Users,
      badge: isAuthenticated && unreadNotifs > 0 ? unreadNotifs : undefined
    },
    {
      id: 'messages',
      label: 'Messages',
      icon: MessageSquare,
      badge: unreadMessages > 0 ? unreadMessages : undefined,
      requireAuth: true
    },
    { id: 'bookmarks', label: 'Bookmarks', icon: Bookmark, requireAuth: true },
    { id: 'analytics', label: 'Analytics', icon: BarChart3, requireAuth: true },
    { id: 'profile', label: 'My Profile', icon: User, requireAuth: true },
  ];

  const handleNav = (item: NavItem) => {
    if (item.requireAuth && !isAuthenticated) {
      openAuthModal('signin');
      return;
    }
    if (item.id === 'profile' && currentUser) {
      setViewingProfileUser(currentUser);
    }
    setActiveTab(item.id);
  };

  return (
    <aside className="w-64 shrink-0 hidden lg:flex flex-col justify-between py-6 pr-4 sticky top-14 h-[calc(100vh-3.5rem)] overflow-y-auto">
      <div className="space-y-6">
        
        {/* Navigation list */}
        <nav className="space-y-1">
          {navItems.map(item => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleNav(item)}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer group ${
                  isActive
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-900'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Icon className={`w-4 h-4 ${isActive ? 'text-inherit' : 'text-slate-500 group-hover:text-slate-900 dark:text-slate-400 dark:group-hover:text-white'}`} />
                  <span>{item.label}</span>
                </div>
                {item.badge !== undefined && (
                  <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                    isActive
                      ? 'bg-white/20 text-white dark:bg-slate-900/20 dark:text-slate-900'
                      : 'bg-emerald-500 text-white'
                  }`}>
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Primary CTA button */}
        {isAuthenticated ? (
          <div className="space-y-2">
            <button
              onClick={() => setIsCreatePostModalOpen(true)}
              className="w-full py-3 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-xs transition-colors cursor-pointer active:scale-[0.98]"
            >
              <Plus className="w-4 h-4" />
              <span>Publish Post</span>
            </button>

            <button
              onClick={() => {
                setPostManagerTab('activity');
                setIsDraftsModalOpen(true);
              }}
              className="w-full py-2.5 px-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-900 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center justify-between transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <FolderClock className="w-4 h-4 text-emerald-500" />
                <span>Post Manager</span>
              </span>
              {draftPosts.length > 0 && (
                <span className="text-[11px] font-mono tabular-nums px-2 py-0.5 rounded-full bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                  {draftPosts.length}
                </span>
              )}
            </button>
          </div>
        ) : (
          <div className="p-4 rounded-2xl bg-slate-100 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 space-y-2.5 text-center">
            <h4 className="text-xs font-semibold text-slate-900 dark:text-white">
              Join Loopora
            </h4>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-normal">
              Create an account to post, vote in polls, and connect with creators.
            </p>
            <div className="space-y-1.5 pt-1">
              <button
                onClick={() => openAuthModal('signup')}
                className="w-full py-2 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer shadow-xs transition-colors"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Create Account</span>
              </button>
              <button
                onClick={() => openAuthModal('signin')}
                className="w-full py-2 px-3 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign In</span>
              </button>
            </div>
          </div>
        )}

      </div>

      {/* Current User bottom card (if authenticated) */}
      {currentUser && (
        <div className="mt-6 p-2.5 rounded-2xl border border-slate-200/80 dark:border-slate-800/90 bg-slate-50/60 dark:bg-slate-900/40 flex items-center justify-between gap-3">
          <div
            onClick={() => {
              setViewingProfileUser(currentUser);
              setActiveTab('profile');
            }}
            className="flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer hover:opacity-85 transition-opacity"
          >
            <UserAvatar
              src={currentUser.avatar}
              name={currentUser.name}
              className="w-9 h-9 rounded-full object-cover shrink-0 border border-slate-200 dark:border-slate-700"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1 min-w-0">
                <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                  {currentUser.name}
                </span>
                {currentUser.isVerified && <VerifiedBadge size="xs" />}
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                @{currentUser.handle}
              </div>
            </div>
          </div>

          <button
            onClick={() => signOut()}
            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            title="Sign out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      )}
    </aside>
  );
};
