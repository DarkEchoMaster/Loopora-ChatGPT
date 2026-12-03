import React from 'react';
import { useSocial } from '../context/SocialContext';
import { Home, Compass, Users, MessageSquare, User } from 'lucide-react';

export const MobileBottomNav: React.FC = () => {
  const {
    activeTab,
    setActiveTab,
    notifications,
    conversations,
    setViewingProfileUser,
    currentUser,
    isAuthenticated,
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
    id: 'feed' | 'explore' | 'groups' | 'messages' | 'profile';
    label: string;
    icon: React.ElementType;
    badge?: number;
    requireAuth?: boolean;
  }

  const navItems: NavItem[] = [
    { id: 'feed', label: 'Feed', icon: Home },
    { id: 'explore', label: 'Explore', icon: Compass },
    { id: 'groups', label: 'Groups', icon: Users, badge: isAuthenticated && unreadNotifs > 0 ? unreadNotifs : undefined },
    { id: 'messages', label: 'Chat', icon: MessageSquare, badge: unreadMessages > 0 ? unreadMessages : undefined, requireAuth: true },
    { id: 'profile', label: 'Profile', icon: User, requireAuth: true },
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
    <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-950/95 backdrop-blur-md border-t border-slate-200/80 dark:border-slate-800 transition-colors pb-safe">
      <div className="grid grid-cols-5 h-14 items-center px-1.5 max-w-lg mx-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => handleNav(item)}
              className={`flex flex-col items-center justify-center min-h-[44px] min-w-[44px] py-1 cursor-pointer transition-colors relative ${
                isActive
                  ? 'text-slate-900 dark:text-white'
                  : 'text-slate-400 dark:text-slate-500 hover:text-slate-600'
              }`}
              aria-label={item.label}
            >
              <div className="relative">
                <Icon className={`w-5 h-5 ${isActive ? 'stroke-[2.5]' : 'stroke-[1.8]'}`} />
                {item.badge !== undefined && (
                  <span className="absolute -top-1 -right-2 min-w-[16px] h-4 px-1 bg-emerald-500 text-white text-[9px] font-bold rounded-full flex items-center justify-center">
                    {item.badge > 99 ? '99+' : item.badge}
                  </span>
                )}
              </div>
              <span className="text-[9.5px] sm:text-[10px] font-medium tracking-tight mt-0.5 leading-none truncate max-w-full px-0.5">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
