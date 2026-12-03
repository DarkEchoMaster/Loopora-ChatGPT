import React from 'react';
import { Check } from 'lucide-react';

interface VerifiedBadgeProps {
  size?: 'xs' | 'sm' | 'md';
  title?: string;
  className?: string;
}

export const VerifiedBadge: React.FC<VerifiedBadgeProps> = ({
  size = 'sm',
  title = 'Verified account',
  className = '',
}) => {
  const sizeClasses =
    size === 'md'
      ? 'w-4 h-4'
      : size === 'xs'
        ? 'w-3 h-3'
        : 'w-3.5 h-3.5';

  const iconClasses =
    size === 'md'
      ? 'w-2.5 h-2.5 stroke-[3]'
      : size === 'xs'
        ? 'w-2 h-2 stroke-[3]'
        : 'w-2.5 h-2.5 stroke-[3]';

  return (
    <span
      title={title}
      aria-label={title}
      className={`${sizeClasses} rounded-full bg-emerald-500 text-white inline-flex items-center justify-center shrink-0 shadow-2xs ${className}`}
    >
      <Check className={iconClasses} />
    </span>
  );
};
