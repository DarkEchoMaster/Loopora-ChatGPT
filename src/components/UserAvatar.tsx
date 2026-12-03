import React from 'react';
import { User as UserIcon } from 'lucide-react';

interface UserAvatarProps {
  src?: string;
  name?: string;
  className?: string;
  iconClassName?: string;
}

const getInitials = (name?: string): string => {
  if (!name) return '';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

export const UserAvatar: React.FC<UserAvatarProps> = ({
  src,
  name = '',
  className = 'w-9 h-9 rounded-full object-cover border border-slate-200 dark:border-slate-700',
  iconClassName = 'w-4 h-4'
}) => {
  const cleanSrc = src?.trim();

  if (cleanSrc) {
    return (
      <img
        src={cleanSrc}
        alt={name || 'User avatar'}
        referrerPolicy="no-referrer"
        className={className}
      />
    );
  }

  const initials = getInitials(name);

  return (
    <div
      aria-label={name || 'User avatar'}
      className={`${className} bg-emerald-600/15 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 flex items-center justify-center font-semibold select-none`}
    >
      {initials ? (
        <span className="text-[11px] leading-none tracking-tight">{initials}</span>
      ) : (
        <UserIcon className={iconClassName} />
      )}
    </div>
  );
};
