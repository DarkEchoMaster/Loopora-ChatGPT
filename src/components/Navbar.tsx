import React, { useState } from 'react';
import { useSocial } from '../context/SocialContext';
import { Sun, Moon, Plus, LogIn } from 'lucide-react';
import { GlobalSearch } from './GlobalSearch';
import { LooporaLogo } from './LooporaLogo';
import { UserAvatar } from './UserAvatar';
import { ProfileMenuOverlay } from './ProfileMenuOverlay';

export const Navbar: React.FC = () => {
  const {
    currentUser,
    isAuthenticated,
    setActiveTab,
    setSelectedTag,
    setIsCreatePostModalOpen,
    theme,
    toggleTheme,
    setViewingProfileUser
  } = useSocial();

  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);

  const handleGoHome = () => {
    setSelectedTag(null);
    setViewingProfileUser(null);
    setActiveTab('feed');
  };

  return (
    <>
      <header className="sticky top-0 z-40 w-full border-b border-slate-200/75 dark:border-slate-800/80 bg-white/90 dark:bg-slate-950/90 backdrop-blur-md transition-colors pt-safe">
        <div className="w-full px-3 sm:px-6 lg:px-8 h-14 sm:h-16 grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:flex sm:items-center sm:justify-between sm:gap-6">
          
          {/* Zone 1: Loopora Brand Anchor (Centered on mobile, Left-anchored on sm+) */}
          <button
            onClick={handleGoHome}
            className="order-2 sm:order-1 justify-self-center sm:justify-self-auto flex items-center hover:opacity-85 transition-opacity text-left cursor-pointer shrink-0 min-h-[44px]"
            aria-label="Loopora Home"
          >
            <LooporaLogo size="sm" />
          </button>

          {/* Zone 2: Left utility pair on mobile (Search + Theme) / Centered Search on sm+ */}
          <div className="order-1 sm:order-2 justify-self-start sm:justify-self-auto sm:flex-1 flex items-center justify-start sm:justify-center gap-1.5 min-w-0">
            <GlobalSearch />

            {/* Mobile Theme Switch (keeps 2 balanced buttons left & 2 right of centered logo) */}
            <button
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="sm:hidden w-9 h-9 rounded-full border border-slate-200/80 dark:border-slate-800 flex items-center justify-center text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors cursor-pointer shrink-0"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-slate-700" />
              )}
            </button>
          </div>

          {/* Zone 3: Primary Actions (Right side) */}
          <div className="order-3 justify-self-end sm:justify-self-auto flex items-center justify-end gap-1.5 sm:gap-2.5 shrink-0">
            {/* Desktop/Tablet Theme Switch */}
            <button
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="hidden sm:flex w-10 h-10 rounded-full border border-slate-200/80 dark:border-slate-800 items-center justify-center text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors cursor-pointer shrink-0"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-slate-700" />
              )}
            </button>

            {isAuthenticated && currentUser ? (
              <>
                {/* Primary Post Action */}
                <button
                  onClick={() => setIsCreatePostModalOpen(true)}
                  aria-label="New Post"
                  className="w-9 h-9 sm:w-auto sm:h-10 sm:px-4 rounded-full sm:rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-100 text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shadow-xs active:scale-[0.96] shrink-0"
                >
                  <Plus className="w-4 h-4 stroke-[2.4]" />
                  <span className="hidden sm:inline">New Post</span>
                </button>

                {/* Profile Menu Trigger */}
                <button
                  type="button"
                  onClick={() => setIsUserMenuOpen(true)}
                  className="flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-full hover:ring-2 hover:ring-slate-300 dark:hover:ring-slate-700 transition-all cursor-pointer shrink-0"
                  aria-label="Open profile menu"
                >
                  <UserAvatar
                    src={currentUser.avatar}
                    name={currentUser.name}
                    className="w-9 h-9 sm:w-10 sm:h-10 rounded-full object-cover border border-slate-200 dark:border-slate-800"
                  />
                </button>
              </>
            ) : (
            <button
              onClick={() => setActiveTab('signin')}
              className="h-9 sm:h-10 px-2.5 sm:px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <LogIn className="w-3.5 h-3.5 shrink-0" />
              <span>Sign In</span>
            </button>
          )}
        </div>

      </div>
    </header>

      <ProfileMenuOverlay
        isOpen={isUserMenuOpen}
        onClose={() => setIsUserMenuOpen(false)}
      />
    </>
  );
};
