import React from 'react';
import {
  Compass,
  Camera,
  Code2,
  Palette,
  Sparkles,
  Flame,
  Music,
  BookOpen,
  Globe,
  Cpu,
  Layers,
  Coffee,
  Building2,
  Hammer
} from 'lucide-react';
import { Community } from '../types';
import { processAndModerateImageFile } from './imageModeration';

export interface GroupIconOption {
  id: string;
  label: string;
  icon: React.ElementType;
}

export const GROUP_ICON_OPTIONS: GroupIconOption[] = [
  { id: 'compass', label: 'Explore', icon: Compass },
  { id: 'building', label: 'Architecture', icon: Building2 },
  { id: 'camera', label: 'Photography', icon: Camera },
  { id: 'code', label: 'Code', icon: Code2 },
  { id: 'layers', label: 'Systems', icon: Layers },
  { id: 'hammer', label: 'Craft', icon: Hammer },
  { id: 'palette', label: 'Design', icon: Palette },
  { id: 'cpu', label: 'Tech', icon: Cpu },
  { id: 'sparkles', label: 'Ideas', icon: Sparkles },
  { id: 'music', label: 'Audio', icon: Music },
  { id: 'book', label: 'Writing', icon: BookOpen },
  { id: 'coffee', label: 'Living', icon: Coffee },
  { id: 'globe', label: 'World', icon: Globe },
  { id: 'flame', label: 'Trending', icon: Flame }
];

export interface GroupBannerPreset {
  id: string;
  label: string;
  gradientClass: string;
  accentBgClass: string;
}

export const GROUP_BANNER_PRESETS: GroupBannerPreset[] = [
  {
    id: 'emerald-slate',
    label: 'Emerald Slate',
    gradientClass: 'bg-gradient-to-br from-emerald-600 via-teal-700 to-slate-900',
    accentBgClass: 'bg-emerald-600 text-white'
  },
  {
    id: 'amber-dusk',
    label: 'Amber Dusk',
    gradientClass: 'bg-gradient-to-br from-amber-500 via-orange-600 to-rose-800',
    accentBgClass: 'bg-amber-600 text-white'
  },
  {
    id: 'indigo-horizon',
    label: 'Indigo Horizon',
    gradientClass: 'bg-gradient-to-br from-indigo-600 via-violet-700 to-slate-900',
    accentBgClass: 'bg-indigo-600 text-white'
  },
  {
    id: 'nordic-pine',
    label: 'Nordic Pine',
    gradientClass: 'bg-gradient-to-br from-stone-600 via-emerald-800 to-slate-950',
    accentBgClass: 'bg-teal-700 text-white'
  },
  {
    id: 'ocean-glass',
    label: 'Ocean Glass',
    gradientClass: 'bg-gradient-to-br from-sky-500 via-cyan-600 to-slate-900',
    accentBgClass: 'bg-sky-600 text-white'
  },
  {
    id: 'crimson-studio',
    label: 'Studio Rose',
    gradientClass: 'bg-gradient-to-br from-rose-500 via-pink-600 to-slate-900',
    accentBgClass: 'bg-rose-600 text-white'
  }
];

const DEFAULT_ICON_BY_GROUP_OR_CATEGORY: Record<string, string> = {
  design: 'palette',
  photography: 'camera',
  technology: 'code',
  living: 'coffee',
  groups: 'compass'
};

const DEFAULT_BANNER_BY_GROUP_OR_CATEGORY: Record<string, string> = {
  design: 'emerald-slate',
  photography: 'amber-dusk',
  technology: 'indigo-horizon',
  living: 'nordic-pine',
  groups: 'ocean-glass'
};

export function isCustomImageValue(value?: string): boolean {
  if (!value) return false;
  return value.startsWith('data:image/') || value.startsWith('http://') || value.startsWith('https://');
}

export function isCustomBannerImage(banner?: string): boolean {
  return isCustomImageValue(banner);
}

export function isCustomIconImage(icon?: string): boolean {
  return isCustomImageValue(icon);
}

export async function readGroupImageFile(file: File, maxDimension: number): Promise<string> {
  const result = await processAndModerateImageFile(file, {
    maxDimension,
    quality: 0.86,
    context: maxDimension <= 400 ? 'group icon' : 'group banner'
  });
  if (!result.ok) {
    throw new Error(result.error);
  }
  return result.dataUrl;
}

export function resolveGroupIconOption(group: Pick<Community, 'id' | 'category' | 'icon'>): GroupIconOption {
  const custom = isCustomIconImage(group.icon);
  const targetId =
    (!custom && group.icon) ||
    DEFAULT_ICON_BY_GROUP_OR_CATEGORY[group.id] ||
    DEFAULT_ICON_BY_GROUP_OR_CATEGORY[group.category.toLowerCase()] ||
    'compass';

  return GROUP_ICON_OPTIONS.find(o => o.id === targetId) || GROUP_ICON_OPTIONS[0];
}

export function resolveGroupBannerPreset(group: Pick<Community, 'id' | 'category' | 'banner'>): GroupBannerPreset {
  const fallbackId =
    DEFAULT_BANNER_BY_GROUP_OR_CATEGORY[group.id] ||
    DEFAULT_BANNER_BY_GROUP_OR_CATEGORY[group.category.toLowerCase()] ||
    'emerald-slate';

  const presetId = group.banner && !isCustomBannerImage(group.banner) ? group.banner : fallbackId;
  return GROUP_BANNER_PRESETS.find(p => p.id === presetId) || GROUP_BANNER_PRESETS[0];
}

export const GroupBannerVisual: React.FC<{
  group: Pick<Community, 'id' | 'name' | 'category' | 'banner'>;
  className?: string;
}> = ({ group, className = 'h-24 w-full' }) => {
  if (isCustomBannerImage(group.banner)) {
    return (
      <div className={`relative overflow-hidden bg-slate-200 dark:bg-slate-800 ${className}`}>
        <img
          src={group.banner}
          alt={`${group.name} banner`}
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent pointer-events-none" />
      </div>
    );
  }

  const preset = resolveGroupBannerPreset(group);
  return (
    <div className={`relative overflow-hidden ${preset.gradientClass} ${className}`}>
      <div className="absolute -right-6 -top-6 w-28 h-28 rounded-full bg-white/10 blur-xl pointer-events-none" />
      <div className="absolute -left-6 -bottom-6 w-24 h-24 rounded-full bg-black/15 blur-lg pointer-events-none" />
    </div>
  );
};

export const GroupIconBadge: React.FC<{
  group: Pick<Community, 'id' | 'category' | 'icon' | 'banner'> & { name?: string };
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}> = ({ group, size = 'md', className = '' }) => {
  const sizeClasses =
    size === 'lg'
      ? 'w-14 h-14 rounded-2xl'
      : size === 'sm'
        ? 'w-9 h-9 rounded-xl'
        : size === 'xs'
          ? 'w-5 h-5 rounded-md'
          : 'w-11 h-11 rounded-xl';

  const frameClasses =
    size === 'xs'
      ? 'ring-1 ring-black/10 dark:ring-white/10'
      : 'shadow-md ring-3 ring-white dark:ring-slate-900';

  if (isCustomIconImage(group.icon)) {
    return (
      <div
        className={`${sizeClasses} bg-slate-100 dark:bg-slate-800 overflow-hidden ${frameClasses} shrink-0 ${className}`}
      >
        <img
          src={group.icon}
          alt={group.name ? `${group.name} icon` : 'Group icon'}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  const iconOption = resolveGroupIconOption(group);
  const bannerPreset = resolveGroupBannerPreset(group);
  const Icon = iconOption.icon;

  const iconSizeClasses =
    size === 'lg'
      ? 'w-7 h-7'
      : size === 'sm'
        ? 'w-4 h-4'
        : size === 'xs'
          ? 'w-3 h-3'
          : 'w-5 h-5';

  return (
    <div
      className={`${sizeClasses} ${bannerPreset.accentBgClass} flex items-center justify-center ${frameClasses} shrink-0 ${className}`}
    >
      <Icon className={iconSizeClasses} />
    </div>
  );
};
