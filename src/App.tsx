import React, { useEffect, useState } from 'react';
import { SocialProvider, useSocial } from './context/SocialContext';
import { Navbar } from './components/Navbar';
import { Sidebar } from './components/Sidebar';
import { RightSidebar } from './components/RightSidebar';
import { FeedView } from './components/FeedView';
import { ExploreView } from './components/ExploreView';
import { GroupsView } from './components/GroupsView';
import { MessagesView } from './components/MessagesView';
import { BookmarksView } from './components/BookmarksView';
import { AnalyticsView } from './components/AnalyticsView';
import { ProfileView } from './components/ProfileView';
import { AuthPage } from './components/AuthPage';
import { MobileBottomNav } from './components/MobileBottomNav';
import { CreatePostBox } from './components/CreatePostBox';
import { CommentModal } from './components/CommentModal';
import { LightboxModal } from './components/LightboxModal';
import { GlobalStoryViewerModal } from './components/StoriesBar';
import { DraftsModal } from './components/DraftsManager';
import { LoadingScreen } from './components/LoadingScreen';
import { AdminPanel } from './components/AdminPanel';
import { BusinessAdsView } from './components/BusinessAdsView';
import { useSeoMetadata } from './utils/seo';

const isOffsiteAdminRoute = (): boolean => {
  if (typeof window === 'undefined') return false;
  const path = window.location.pathname.toLowerCase();
  const hash = window.location.hash.toLowerCase();
  return path === '/admin' || path.startsWith('/admin/') || hash === '#/admin' || hash.startsWith('#/admin/');
};

const MainLayout: React.FC = () => {
  const {
    isInitialLoading,
    activeTab,
    communities,
    selectedCommunityId,
    viewingProfileUser,
    currentUser,
    isCreatePostModalOpen,
    setIsCreatePostModalOpen,
    setEditingDraft,
    setOpenScheduleForDraft,
    toastMessage,
    authModalOpen,
    authModalMode,
    closeAuthModal
  } = useSocial();

  const selectedGroup = selectedCommunityId
    ? communities.find(c => c.id === selectedCommunityId) || null
    : null;
  const profileTarget = viewingProfileUser || currentUser;

  const seoConfig = (() => {
    switch (activeTab) {
      case 'explore':
        return {
          title: 'Explore Trending Posts & Creators – Loopora',
          description:
            'Explore trending posts, photo stories, hashtags, and verified creators across the Loopora community.',
          canonicalPath: '/explore'
        };
      case 'groups':
        return selectedGroup
          ? {
              title: `${selectedGroup.name} – Loopora Group`,
              description:
                selectedGroup.description ||
                `Join ${selectedGroup.name} on Loopora to share posts and connect with ${selectedGroup.memberIds.length} members.`,
              canonicalPath: '/groups'
            }
          : {
              title: 'Groups & Communities – Loopora',
              description:
                'Discover and join creator-led groups, design circles, and topic communities on Loopora.',
              canonicalPath: '/groups'
            };
      case 'profile':
        return profileTarget
          ? {
              title: `${profileTarget.name} (@${profileTarget.handle}) – Loopora`,
              description:
                profileTarget.bio ||
                `View posts, stories, and profile updates from ${profileTarget.name} (@${profileTarget.handle}) on Loopora.`,
              canonicalPath: '/'
            }
          : {
              title: 'Profile – Loopora',
              description: 'Manage your Loopora profile, followers, posts, and bio.',
              canonicalPath: '/',
              robots: 'noindex, follow'
            };
      case 'signin':
      case 'auth':
        return {
          title: 'Sign In – Loopora',
          description:
            'Sign in to your Loopora account to share posts, view photo stories, join groups, and message members.',
          canonicalPath: '/signin'
        };
      case 'signup':
        return {
          title: 'Create Account – Loopora',
          description:
            'Create your free Loopora account to share updates, post stories, join groups, and connect with creators.',
          canonicalPath: '/signup'
        };
      case 'messages':
        return {
          title: 'Messages – Loopora',
          description: 'Direct messages and story replies on Loopora.',
          canonicalPath: '/',
          robots: 'noindex, nofollow'
        };
      case 'bookmarks':
        return {
          title: 'Saved Bookmarks – Loopora',
          description: 'Organize saved posts and folders on Loopora.',
          canonicalPath: '/',
          robots: 'noindex, nofollow'
        };
      case 'analytics':
        return {
          title: 'Creator Analytics – Loopora',
          description: 'View real post reach, story views, profile visits, and follower insights.',
          canonicalPath: '/',
          robots: 'noindex, nofollow'
        };
      case 'business':
        return {
          title: 'Loopora for Business – Ads Manager',
          description: 'Create and track community-scaled ad campaigns on Loopora.',
          canonicalPath: '/',
          robots: 'noindex, nofollow'
        };
      default:
        return {
          title: 'Loopora – Share Stories, Posts & Join Communities',
          description:
            'Share posts, photo stories, and real-time conversations. Discover trending topics and join creator-led communities on Loopora.',
          canonicalPath: '/'
        };
    }
  })();

  useSeoMetadata(seoConfig);

  const renderActiveTab = () => {
    switch (activeTab) {
      case 'feed':
        return <FeedView />;
      case 'explore':
        return <ExploreView />;
      case 'groups':
        return <GroupsView />;
      case 'messages':
        return <MessagesView />;
      case 'bookmarks':
        return <BookmarksView />;
      case 'analytics':
        return <AnalyticsView />;
      case 'business':
        return <BusinessAdsView />;
      case 'profile':
        return <ProfileView />;
      case 'signin':
        return <AuthPage key="signin" initialMode="signin" />;
      case 'signup':
        return <AuthPage key="signup" initialMode="signup" />;
      case 'auth':
        return <AuthPage key="auth" initialMode="signin" />;
      default:
        return <FeedView />;
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col font-sans transition-colors duration-150">
      <LoadingScreen isLoading={isInitialLoading} />

      {/* 3-Zone Top Navigation Bar (Full Width) */}
      <Navbar />

      {/* Main Full-Width Container */}
      <div className="flex-1 w-full px-3 sm:px-6 lg:px-8 flex justify-between gap-6 pb-20 lg:pb-8">
        
        {/* Left Sidebar (Desktop) */}
        <Sidebar />

        {/* Center Main Content Area (Full-Width Responsive Stream) */}
        <main className="flex-1 w-full min-w-0 py-3 sm:py-6">
          {renderActiveTab()}
        </main>

        {/* Right Sidebar (Desktop) */}
        <RightSidebar />

      </div>

      {/* Mobile Bottom Navigation */}
      <MobileBottomNav />

      {/* Global Modals */}
      {isCreatePostModalOpen && (
        <CreatePostBox
          isModal
          onClose={() => {
            setEditingDraft(null);
            setOpenScheduleForDraft(false);
            setIsCreatePostModalOpen(false);
          }}
        />
      )}

      {/* Sign In / Create Account Modal */}
      {authModalOpen && (
        <AuthPage
          key={`modal-${authModalMode}`}
          isModal
          initialMode={authModalMode}
          onClose={closeAuthModal}
        />
      )}

      <CommentModal />
      <LightboxModal />
      <GlobalStoryViewerModal />
      <DraftsModal />

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom,0px))] lg:bottom-10 left-1/2 -translate-x-1/2 z-50 px-4 py-3 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold shadow-xl flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2 duration-150 max-w-[90vw]">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
          <span className="truncate">{toastMessage}</span>
        </div>
      )}

    </div>
  );
};

export default function App() {
  const [isAdminRoute, setIsAdminRoute] = useState<boolean>(isOffsiteAdminRoute);

  useEffect(() => {
    const syncRoute = () => setIsAdminRoute(isOffsiteAdminRoute());
    window.addEventListener('popstate', syncRoute);
    window.addEventListener('hashchange', syncRoute);
    return () => {
      window.removeEventListener('popstate', syncRoute);
      window.removeEventListener('hashchange', syncRoute);
    };
  }, []);

  if (isAdminRoute) {
    return <AdminPanel />;
  }

  return (
    <SocialProvider>
      <MainLayout />
    </SocialProvider>
  );
}
