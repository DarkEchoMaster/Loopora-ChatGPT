import React, { useMemo, useRef, useState } from 'react';
import { useSocial } from '../context/SocialContext';
import { useSwipeDownSheet } from '../hooks/useSwipeDownSheet';
import { Community, Post } from '../types';
import { PostCard } from './PostCard';
import { CreatePostBox } from './CreatePostBox';
import { UserAvatar } from './UserAvatar';
import { VerifiedBadge } from './VerifiedBadge';
import {
  GROUP_BANNER_PRESETS,
  GROUP_ICON_OPTIONS,
  GroupBannerVisual,
  GroupIconBadge,
  isCustomBannerImage,
  isCustomIconImage,
  readGroupImageFile
} from '../utils/groupVisuals';
import { censorText, checkGroupModeration } from '../utils/contentModeration';
import {
  Users,
  Plus,
  Search,
  ArrowLeft,
  Hash,
  Heart,
  MessageCircle,
  UserPlus,
  Repeat2,
  CheckCheck,
  Trash2,
  X,
  Check,
  Sparkles,
  ImagePlus,
  Pencil,
  Camera,
  ShieldAlert,
  Loader2
} from 'lucide-react';

const GROUP_CATEGORIES = [
  'All',
  'Design',
  'Photography',
  'Technology',
  'Living',
  'Groups'
];

export const GroupsView: React.FC = () => {
  const {
    communities: groups,
    createCommunity: createGroup,
    updateCommunity: updateGroup,
    toggleJoinCommunity: toggleJoinGroup,
    deleteCommunity: deleteGroup,
    posts,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    allUsers,
    currentUser,
    isAuthenticated,
    openAuthModal,
    setActiveCommentPost,
    setViewingProfileUser,
    setActiveTab,
    selectedCommunityId: selectedGroupId,
    setSelectedCommunityId: setSelectedGroupId
  } = useSocial();

  const [subTab, setSubTab] = useState<'discover' | 'joined' | 'activity'>('discover');
  const [activityFilter, setActivityFilter] = useState<'all' | 'unread'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');

  // Create / Edit group modal state
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState('Design');
  const [newTag, setNewTag] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newIcon, setNewIcon] = useState('compass');
  const [newBanner, setNewBanner] = useState('emerald-slate');
  const [createError, setCreateError] = useState<string | null>(null);
  const [isUploadingMedia, setIsUploadingMedia] = useState<'banner' | 'icon' | null>(null);
  const bannerFileInputRef = useRef<HTMLInputElement>(null);
  const iconFileInputRef = useRef<HTMLInputElement>(null);

  const closeCreateModal = () => {
    setIsCreateOpen(false);
    setEditingGroupId(null);
    setCreateError(null);
    setIsUploadingMedia(null);
  };

  const { sheetProps, handleProps, backdropProps } = useSwipeDownSheet({
    onClose: closeCreateModal,
    enabled: isCreateOpen
  });

  const unreadNotifCount = notifications.filter(n => !n.isRead).length;

  const selectedGroup = useMemo(
    () => (selectedGroupId ? groups.find(g => g.id === selectedGroupId) || null : null),
    [groups, selectedGroupId]
  );

  const getGroupPosts = (group: Community): Post[] => {
    const tagLower = group.tag.toLowerCase();
    return posts.filter(
      p =>
        p.communityId === group.id ||
        p.tags?.some(t => t.toLowerCase() === tagLower)
    );
  };

  const filteredGroups = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return groups.filter(g => {
      if (subTab === 'joined') {
        if (!currentUser || !g.memberIds.includes(currentUser.id)) return false;
      }
      if (selectedCategory !== 'All' && g.category.toLowerCase() !== selectedCategory.toLowerCase()) {
        return false;
      }
      if (query) {
        const hay = `${g.name} ${g.description} ${g.category} ${g.tag}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
  }, [groups, subTab, currentUser, selectedCategory, searchTerm]);

  const joinedCount = useMemo(
    () => (currentUser ? groups.filter(g => g.memberIds.includes(currentUser.id)).length : 0),
    [groups, currentUser]
  );

  const handleOpenCreateModal = () => {
    if (!isAuthenticated) {
      openAuthModal('signin');
      return;
    }
    setEditingGroupId(null);
    setNewName('');
    setNewCategory('Design');
    setNewTag('');
    setNewDescription('');
    setNewIcon('compass');
    setNewBanner('emerald-slate');
    setCreateError(null);
    setIsCreateOpen(true);
  };

  const handleOpenEditModal = (group: Community) => {
    setEditingGroupId(group.id);
    setNewName(group.name);
    setNewCategory(group.category);
    setNewTag(group.tag);
    setNewDescription(group.description);
    setNewIcon(group.icon || 'compass');
    setNewBanner(group.banner || 'emerald-slate');
    setCreateError(null);
    setIsCreateOpen(true);
  };

  const handleBannerUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setCreateError('Please select an image file for the group banner.');
      return;
    }
    setIsUploadingMedia('banner');
    setCreateError(null);
    try {
      const dataUrl = await readGroupImageFile(file, 1400);
      setNewBanner(dataUrl);
      setCreateError(null);
    } catch (err) {
      setCreateError(
        err instanceof Error ? err.message : 'Could not verify the selected banner image.'
      );
    } finally {
      setIsUploadingMedia(null);
    }
  };

  const handleIconUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setCreateError('Please select an image file for the group icon.');
      return;
    }
    setIsUploadingMedia('icon');
    setCreateError(null);
    try {
      const dataUrl = await readGroupImageFile(file, 320);
      setNewIcon(dataUrl);
      setCreateError(null);
    } catch (err) {
      setCreateError(
        err instanceof Error ? err.message : 'Could not verify the selected icon image.'
      );
    } finally {
      setIsUploadingMedia(null);
    }
  };

  const derivedTagForCheck = useMemo(() => {
    if (editingGroupId) return '';
    return (
      newTag.trim().replace(/^#/, '').replace(/[^a-zA-Z0-9_]/g, '') ||
      newName.trim().replace(/[^a-zA-Z0-9]/g, '')
    );
  }, [editingGroupId, newTag, newName]);

  const groupModeration = useMemo(
    () =>
      checkGroupModeration({
        name: newName,
        tag: derivedTagForCheck,
        description: newDescription
      }),
    [newName, derivedTagForCheck, newDescription]
  );

  const handleCensorFlaggedFields = () => {
    if (groupModeration.nameViolations.length > 0) {
      setNewName(prev => censorText(prev));
    }
    if (groupModeration.descriptionViolations.length > 0) {
      setNewDescription(prev => censorText(prev));
    }
    setCreateError(null);
  };

  const handleCreateOrEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) {
      setCreateError('Enter a group name.');
      return;
    }

    if (!groupModeration.isClean) {
      setCreateError(groupModeration.firstError || 'Group details contain restricted language.');
      return;
    }

    if (editingGroupId) {
      await updateGroup(editingGroupId, {
        name: newName,
        description: newDescription,
        category: newCategory,
        icon: newIcon,
        banner: newBanner
      });
      closeCreateModal();
      return;
    }

    const cleanTag = derivedTagForCheck;
    if (!cleanTag) {
      setCreateError('Enter a valid topic tag.');
      return;
    }

    const created = await createGroup({
      name: newName,
      description: newDescription,
      category: newCategory,
      tag: cleanTag,
      icon: newIcon,
      banner: newBanner
    });

    if (created) {
      closeCreateModal();
      setSelectedGroupId(created.id);
    }
  };

  const getNotifIcon = (type: string) => {
    switch (type) {
      case 'like':
        return <Heart className="w-3.5 h-3.5 fill-rose-500 text-rose-500" />;
      case 'comment':
        return <MessageCircle className="w-3.5 h-3.5 text-emerald-500" />;
      case 'follow':
        return <UserPlus className="w-3.5 h-3.5 text-indigo-500" />;
      case 'repost':
        return <Repeat2 className="w-3.5 h-3.5 text-emerald-500" />;
      default:
        return null;
    }
  };

  const getNotifLabel = (type: string) => {
    switch (type) {
      case 'like':
        return 'liked your post';
      case 'comment':
        return 'replied to your post';
      case 'follow':
        return 'started following you';
      case 'repost':
        return 'reposted your insight';
      default:
        return 'interacted with you';
    }
  };

  const handleClickNotif = (notif: typeof notifications[0]) => {
    markNotificationRead(notif.id);
    if (notif.postId) {
      const targetPost = posts.find(p => p.id === notif.postId);
      if (targetPost) {
        setActiveCommentPost(targetPost);
      }
    } else {
      setViewingProfileUser(notif.actor);
      setActiveTab('profile');
    }
  };

  const createModal = isCreateOpen && (
    <div
      {...backdropProps}
      onClick={closeCreateModal}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in"
    >
      <div
        {...sheetProps}
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden max-h-[92dvh] flex flex-col"
      >
        <div {...handleProps} className="pt-3 pb-1 sm:hidden cursor-grab active:cursor-grabbing shrink-0">
          <div className="w-11 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto" />
        </div>

        <div {...handleProps} className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between shrink-0">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            {editingGroupId ? 'Customize Group' : 'Create Group'}
          </h3>
          <button
            type="button"
            onClick={closeCreateModal}
            className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleCreateOrEditSubmit} className="p-4 pb-sheet sm:pb-5 space-y-3.5 overflow-y-auto">
          {createError && (
            <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 text-xs flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                <span>{createError}</span>
              </span>
              {(groupModeration.nameViolations.length > 0 ||
                groupModeration.descriptionViolations.length > 0) &&
                groupModeration.tagViolations.length === 0 && (
                  <button
                    type="button"
                    onClick={handleCensorFlaggedFields}
                    className="px-2 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-semibold shrink-0 cursor-pointer hover:bg-rose-500"
                  >
                    Censor Text
                  </button>
                )}
            </div>
          )}

          {/* Live Group Banner + Icon Preview */}
          <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40">
            <div className="relative">
              <GroupBannerVisual
                group={{
                  id: editingGroupId || 'preview',
                  name: newName || 'New Group',
                  category: newCategory,
                  banner: newBanner
                }}
                className="h-24 w-full"
              />
              <button
                type="button"
                disabled={isUploadingMedia !== null}
                onClick={() => bannerFileInputRef.current?.click()}
                className="absolute top-2.5 right-2.5 min-h-[32px] px-2.5 rounded-lg bg-black/50 hover:bg-black/65 text-white backdrop-blur-xs text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60"
              >
                {isUploadingMedia === 'banner' ? (
                  <Loader2 className="w-3.5 h-3.5 text-emerald-400 animate-spin" />
                ) : (
                  <ImagePlus className="w-3.5 h-3.5 text-emerald-400" />
                )}
                <span>{isUploadingMedia === 'banner' ? 'Checking...' : 'Upload Banner'}</span>
              </button>
            </div>
            <div className="px-3.5 pb-3 -mt-6 relative flex items-end justify-between gap-2">
              <div className="flex items-end gap-2.5 min-w-0">
                <div className="relative shrink-0">
                  <GroupIconBadge
                    group={{
                      id: editingGroupId || 'preview',
                      name: newName || 'New Group',
                      category: newCategory,
                      icon: newIcon,
                      banner: newBanner
                    }}
                    size="md"
                  />
                  <button
                    type="button"
                    disabled={isUploadingMedia !== null}
                    onClick={() => iconFileInputRef.current?.click()}
                    title="Upload custom group icon"
                    aria-label="Upload custom group icon"
                    className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-emerald-600 dark:text-emerald-400 shadow-xs flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-60"
                  >
                    {isUploadingMedia === 'icon' ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Camera className="w-3 h-3" />
                    )}
                  </button>
                </div>
                <div className="min-w-0 pt-6">
                  <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                    {censorText(newName.trim()) || 'Group Preview'}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {newCategory}
                  </div>
                </div>
              </div>
              <button
                type="button"
                disabled={isUploadingMedia !== null}
                onClick={() => iconFileInputRef.current?.click()}
                className="min-h-[34px] px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-60"
              >
                {isUploadingMedia === 'icon' ? (
                  <Loader2 className="w-3.5 h-3.5 text-emerald-500 animate-spin" />
                ) : (
                  <ImagePlus className="w-3.5 h-3.5 text-emerald-500" />
                )}
                <span>{isUploadingMedia === 'icon' ? 'Checking...' : 'Upload Icon'}</span>
              </button>
              <input
                ref={bannerFileInputRef}
                type="file"
                accept="image/*"
                onChange={handleBannerUpload}
                className="hidden"
              />
              <input
                ref={iconFileInputRef}
                type="file"
                accept="image/*"
                onChange={handleIconUpload}
                className="hidden"
              />
            </div>
          </div>

          {/* Banner Presets */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Group Banner
              </label>
              <div className="flex items-center gap-2">
                {isCustomBannerImage(newBanner) && (
                  <button
                    type="button"
                    onClick={() => setNewBanner('emerald-slate')}
                    className="text-[11px] font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer"
                  >
                    Reset
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => bannerFileInputRef.current?.click()}
                  className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <ImagePlus className="w-3 h-3" />
                  <span>{isCustomBannerImage(newBanner) ? 'Replace Banner' : 'Upload Custom'}</span>
                </button>
              </div>
            </div>
            <div className="grid grid-cols-6 gap-1.5">
              {GROUP_BANNER_PRESETS.map(preset => {
                const selected = newBanner === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setNewBanner(preset.id)}
                    title={preset.label}
                    aria-label={preset.label}
                    className={`h-8 rounded-lg ${preset.gradientClass} cursor-pointer transition-transform flex items-center justify-center ${
                      selected ? 'ring-2 ring-emerald-500 ring-offset-2 dark:ring-offset-slate-900 scale-95' : 'opacity-85 hover:opacity-100'
                    }`}
                  >
                    {selected && <Check className="w-3.5 h-3.5 text-white drop-shadow" />}
                  </button>
                );
              })}
            </div>
            {isCustomBannerImage(newBanner) && (
              <p className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-1">
                Custom banner image selected. Tap any color above to switch back to a preset.
              </p>
            )}
          </div>

          {/* Icon Selector */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Group Icon
              </label>
              <div className="flex items-center gap-2">
                {isCustomIconImage(newIcon) && (
                  <button
                    type="button"
                    onClick={() => setNewIcon('compass')}
                    className="text-[11px] font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer"
                  >
                    Reset
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => iconFileInputRef.current?.click()}
                  className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <ImagePlus className="w-3 h-3" />
                  <span>{isCustomIconImage(newIcon) ? 'Replace Icon' : 'Upload Custom'}</span>
                </button>
              </div>
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {GROUP_ICON_OPTIONS.map(opt => {
                const IconComp = opt.icon;
                const selected = newIcon === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setNewIcon(opt.id)}
                    title={opt.label}
                    aria-label={opt.label}
                    className={`h-9 rounded-xl flex items-center justify-center border transition-colors cursor-pointer ${
                      selected
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-transparent hover:border-slate-300 dark:hover:border-slate-600'
                    }`}
                  >
                    <IconComp className="w-4 h-4" />
                  </button>
                );
              })}
            </div>
            {isCustomIconImage(newIcon) && (
              <p className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-1">
                Custom icon image selected. Tap any icon above to switch back to a preset.
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Group Name
            </label>
            <input
              type="text"
              value={newName}
              onChange={(e) => {
                setNewName(e.target.value);
                if (createError) setCreateError(null);
              }}
              placeholder="e.g., Creative Technologists"
              maxLength={50}
              className={`w-full min-h-[44px] px-3 py-2 text-base sm:text-xs rounded-xl bg-slate-100 dark:bg-slate-800 border text-slate-900 dark:text-white focus:outline-hidden ${
                groupModeration.nameViolations.length > 0
                  ? 'border-rose-400 dark:border-rose-600'
                  : 'border-transparent focus:border-slate-300 dark:focus:border-slate-700'
              }`}
            />
            {groupModeration.nameViolations.length > 0 && (
              <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-rose-600 dark:text-rose-400">
                <span>Restricted language detected in group name.</span>
                <button
                  type="button"
                  onClick={() => setNewName(prev => censorText(prev))}
                  className="font-semibold underline cursor-pointer shrink-0"
                >
                  Censor
                </button>
              </div>
            )}
          </div>

          <div className={`grid grid-cols-1 ${editingGroupId ? '' : 'sm:grid-cols-2'} gap-3`}>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Category
              </label>
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 text-base sm:text-xs rounded-xl bg-slate-100 dark:bg-slate-800 border border-transparent focus:border-slate-300 dark:focus:border-slate-700 text-slate-900 dark:text-white focus:outline-hidden"
              >
                {GROUP_CATEGORIES.filter(c => c !== 'All').map(cat => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            {!editingGroupId && (
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Topic Hashtag
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-emerald-500 text-xs font-semibold">
                    #
                  </span>
                  <input
                    type="text"
                    value={newTag}
                    onChange={(e) => {
                      setNewTag(e.target.value.replace(/^#/, ''));
                      if (createError) setCreateError(null);
                    }}
                    placeholder="CreativeTech"
                    maxLength={28}
                    className={`w-full min-h-[44px] pl-6 pr-3 py-2 text-base sm:text-xs rounded-xl bg-slate-100 dark:bg-slate-800 border text-slate-900 dark:text-white focus:outline-hidden ${
                      groupModeration.tagViolations.length > 0
                        ? 'border-rose-400 dark:border-rose-600'
                        : 'border-transparent focus:border-slate-300 dark:focus:border-slate-700'
                    }`}
                  />
                </div>
                {groupModeration.tagViolations.length > 0 && (
                  <p className="mt-1 text-[11px] text-rose-600 dark:text-rose-400">
                    Topic hashtag contains restricted language.
                  </p>
                )}
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Description
            </label>
            <textarea
              value={newDescription}
              onChange={(e) => {
                setNewDescription(e.target.value);
                if (createError) setCreateError(null);
              }}
              placeholder="What is this group about?"
              rows={2}
              maxLength={220}
              className={`w-full p-3 text-base sm:text-xs rounded-xl bg-slate-100 dark:bg-slate-800 border text-slate-900 dark:text-white focus:outline-hidden resize-none ${
                groupModeration.descriptionViolations.length > 0
                  ? 'border-rose-400 dark:border-rose-600'
                  : 'border-transparent focus:border-slate-300 dark:focus:border-slate-700'
              }`}
            />
            {groupModeration.descriptionViolations.length > 0 && (
              <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-rose-600 dark:text-rose-400">
                <span>Restricted language detected in description.</span>
                <button
                  type="button"
                  onClick={() => setNewDescription(prev => censorText(prev))}
                  className="font-semibold underline cursor-pointer shrink-0"
                >
                  Censor
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={closeCreateModal}
              className="min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isUploadingMedia !== null}
              className="min-h-[44px] px-5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer shadow-xs disabled:opacity-50"
            >
              {isUploadingMedia ? 'Checking image...' : editingGroupId ? 'Save Changes' : 'Create Group'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );

  // Group Detail View
  if (selectedGroup) {
    const isMember = !!currentUser && selectedGroup.memberIds.includes(currentUser.id);
    const isCreator = !!currentUser && selectedGroup.creatorId === currentUser.id;
    const groupPosts = getGroupPosts(selectedGroup);

    return (
      <div className="space-y-4 w-full">
        {/* Group Header Card with Banner & Overlapping Icon */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl sm:rounded-3xl overflow-hidden shadow-xs">
          {/* Full-width Group Banner */}
          <div className="relative">
            <GroupBannerVisual group={selectedGroup} className="h-32 sm:h-40 w-full" />

            <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setSelectedGroupId(null)}
                className="min-h-[38px] px-3 rounded-xl text-xs font-semibold text-white bg-black/45 hover:bg-black/60 backdrop-blur-xs flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>All Groups</span>
              </button>

              <div className="flex items-center gap-2">
                {isCreator && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleOpenEditModal(selectedGroup)}
                      className="min-h-[38px] px-3 rounded-xl text-xs font-semibold text-white bg-black/45 hover:bg-black/60 backdrop-blur-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteGroup(selectedGroup.id);
                        setSelectedGroupId(null);
                      }}
                      className="min-h-[38px] px-3 rounded-xl text-xs font-semibold text-rose-200 bg-black/45 hover:bg-rose-600/80 backdrop-blur-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="p-4 sm:p-5 space-y-4">
            <div className="flex items-end justify-between gap-3 -mt-11 sm:-mt-12 relative">
              <GroupIconBadge group={selectedGroup} size="lg" />

              <button
                type="button"
                onClick={() => toggleJoinGroup(selectedGroup.id)}
                className={`min-h-[44px] sm:min-h-[38px] px-4 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                  isMember
                    ? 'border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                    : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs'
                }`}
              >
                {isMember ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                    <span>Joined</span>
                  </>
                ) : (
                  <>
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Join Group</span>
                  </>
                )}
              </button>
            </div>

            <div className="space-y-2">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  {selectedGroup.category}
                </span>
                <span className="text-slate-300 dark:text-slate-700">·</span>
                <span className="inline-flex items-center gap-0.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <Hash className="w-3.5 h-3.5 text-emerald-500" />
                  {selectedGroup.tag}
                </span>
              </div>

              <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white tracking-tight">
                {censorText(selectedGroup.name)}
              </h1>

              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {censorText(selectedGroup.description)}
              </p>

              <div className="flex items-center gap-4 pt-1 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                <span>{selectedGroup.memberIds.length} members</span>
                <span>{groupPosts.length} posts</span>
              </div>
            </div>
          </div>
        </div>

        {/* Standard Create Post Composer scoped to this group */}
        <CreatePostBox
          communityId={selectedGroup.id}
          defaultTag={selectedGroup.tag}
          placeholder={`Share an update, poll, photo, or link in ${selectedGroup.name}...`}
        />

        {/* Group Posts Feed */}
        {groupPosts.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-10 text-center space-y-2">
            <Sparkles className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto stroke-1" />
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              No discussions in {selectedGroup.name} yet
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Start the conversation above or include #{selectedGroup.tag} in any post.
            </p>
          </div>
        ) : (
          <div>
            {groupPosts.map(post => (
              <PostCard key={post.id} post={post} />
            ))}
          </div>
        )}

        {createModal}
      </div>
    );
  }

  // Main Groups Hub
  const filteredActivity = notifications.filter(n => (activityFilter === 'unread' ? !n.isRead : true));

  return (
    <div className="space-y-4 w-full">
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl sm:rounded-3xl p-4 sm:p-5 shadow-xs">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h1 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-emerald-500" />
              <span>Groups</span>
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Join topic groups, share links and ideas, and follow group activity.
            </p>
          </div>

          <button
            type="button"
            onClick={handleOpenCreateModal}
            className="min-h-[44px] sm:min-h-[38px] px-4 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0 shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span>Create Group</span>
          </button>
        </div>

        {/* Segmented Sub-tabs */}
        <div className="pt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="grid grid-cols-3 sm:flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setSubTab('discover')}
              className={`min-h-[40px] sm:min-h-[34px] px-3.5 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer ${
                subTab === 'discover'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              Discover ({groups.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('joined')}
              className={`min-h-[40px] sm:min-h-[34px] px-3.5 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer ${
                subTab === 'joined'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              Joined ({joinedCount})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('activity')}
              className={`min-h-[40px] sm:min-h-[34px] px-3.5 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
                subTab === 'activity'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <span>Activity</span>
              {isAuthenticated && unreadNotifCount > 0 && (
                <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-emerald-500 text-white leading-none">
                  {unreadNotifCount}
                </span>
              )}
            </button>
          </div>

          {subTab !== 'activity' && (
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search groups..."
                className="w-full min-h-[44px] sm:min-h-[36px] pl-9 pr-3 py-1.5 text-base sm:text-xs rounded-xl bg-slate-100 dark:bg-slate-800 border border-transparent focus:border-slate-300 dark:focus:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden"
              />
            </div>
          )}
        </div>

        {/* Category Filter Bar for Discover / Joined */}
        {subTab !== 'activity' && (
          <div className="flex items-center gap-1.5 overflow-x-auto pt-3 pb-1 no-scrollbar">
            {GROUP_CATEGORIES.map(cat => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-700'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        )}

        {/* Tab Content */}
        {subTab === 'activity' ? (
          <div className="pt-4">
            {!isAuthenticated || !currentUser ? (
              <div className="text-center py-12 px-4 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800">
                <Users className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-2.5 stroke-1" />
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Sign in to track group activity
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">
                  See replies, likes, reposts, and new followers from your groups.
                </p>
                <div className="flex items-center justify-center gap-2.5 mt-4">
                  <button
                    type="button"
                    onClick={() => openAuthModal('signin')}
                    className="min-h-[44px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => openAuthModal('signup')}
                    className="min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
                  >
                    Create Account
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between gap-2 pb-3 mb-2 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs">
                    <button
                      type="button"
                      onClick={() => setActivityFilter('all')}
                      className={`min-h-[34px] px-3 rounded-lg font-semibold transition-colors cursor-pointer ${
                        activityFilter === 'all'
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      All ({notifications.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setActivityFilter('unread')}
                      className={`min-h-[34px] px-3 rounded-lg font-semibold transition-colors cursor-pointer ${
                        activityFilter === 'unread'
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      Unread ({unreadNotifCount})
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={markAllNotificationsRead}
                    className="min-h-[36px] px-3 rounded-xl text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <CheckCheck className="w-4 h-4" />
                    <span>Mark all read</span>
                  </button>
                </div>

                <div className="divide-y divide-slate-100 dark:divide-slate-800/60">
                  {filteredActivity.length === 0 ? (
                    <div className="text-center py-12 text-xs text-slate-400">
                      {activityFilter === 'unread'
                        ? 'You are all caught up on group activity.'
                        : 'No group activity yet.'}
                    </div>
                  ) : (
                    filteredActivity.map((notif) => {
                      const actor = allUsers.find(u => u.id === notif.actor.id) || notif.actor;
                      return (
                        <div
                          key={notif.id}
                          onClick={() => handleClickNotif(notif)}
                          className={`min-h-[60px] py-3.5 px-2.5 sm:px-3 flex items-start gap-3 rounded-xl transition-colors cursor-pointer ${
                            !notif.isRead
                              ? 'bg-emerald-500/5 dark:bg-emerald-500/10 hover:bg-emerald-500/10'
                              : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                          }`}
                        >
                          <div className="relative shrink-0">
                            <UserAvatar
                              src={actor.avatar}
                              name={actor.name}
                              className="w-10 h-10 rounded-full object-cover border border-slate-200 dark:border-slate-700"
                            />
                            <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-center shadow-xs">
                              {getNotifIcon(notif.type)}
                            </div>
                          </div>

                          <div className="flex-1 min-w-0 text-xs">
                            <div className="leading-relaxed">
                              <span className="inline-flex items-center gap-1 font-semibold text-slate-900 dark:text-white mr-1.5 align-bottom">
                                <span>{actor.name}</span>
                                {actor.isVerified && <VerifiedBadge size="xs" />}
                              </span>
                              <span className="text-slate-600 dark:text-slate-300">
                                {getNotifLabel(notif.type)}
                              </span>
                              <span className="text-slate-400 mx-1.5" aria-hidden="true">·</span>
                              <span className="text-slate-400 font-mono text-[11px]">
                                {notif.createdAt}
                              </span>
                            </div>

                            {notif.postSnippet && (
                              <p className="mt-1 text-slate-500 dark:text-slate-400 italic line-clamp-1">
                                "{notif.postSnippet}"
                              </p>
                            )}
                          </div>

                          {!notif.isRead && (
                            <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0 mt-2" />
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </>
            )}
          </div>
        ) : (
          <div className="pt-4">
            {subTab === 'joined' && !isAuthenticated ? (
              <div className="text-center py-12 px-4 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800">
                <Users className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-2.5 stroke-1" />
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Sign in to see your joined groups
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">
                  Join topic groups to keep track of conversations you care about.
                </p>
                <button
                  type="button"
                  onClick={() => openAuthModal('signin')}
                  className="mt-4 min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
                >
                  Sign In
                </button>
              </div>
            ) : filteredGroups.length === 0 ? (
              <div className="text-center py-12 px-4 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 space-y-2">
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  {subTab === 'joined'
                    ? 'You have not joined any groups yet'
                    : groups.length === 0
                      ? 'No groups yet'
                      : 'No groups match your filter'}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {subTab === 'joined'
                    ? 'Switch to Discover to join a group or create your own.'
                    : groups.length === 0
                      ? 'Create a group to start topic-based discussions.'
                      : 'Try another search term or category.'}
                </p>
                {subTab === 'joined' ? (
                  <button
                    type="button"
                    onClick={() => setSubTab('discover')}
                    className="mt-2 min-h-[40px] px-4 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold cursor-pointer"
                  >
                    Browse Groups
                  </button>
                ) : groups.length === 0 ? (
                  <button
                    type="button"
                    onClick={handleOpenCreateModal}
                    className="mt-2 min-h-[40px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
                  >
                    Create Group
                  </button>
                ) : null}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {filteredGroups.map(group => {
                  const isMember = !!currentUser && group.memberIds.includes(currentUser.id);
                  const postCount = getGroupPosts(group).length;

                  return (
                    <div
                      key={group.id}
                      onClick={() => setSelectedGroupId(group.id)}
                      className="rounded-2xl overflow-hidden border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 hover:border-slate-300 dark:hover:border-slate-700 transition-colors cursor-pointer flex flex-col justify-between"
                    >
                      {/* Group Banner */}
                      <div className="relative">
                        <GroupBannerVisual group={group} className="h-20 w-full" />
                        <span className="absolute top-2.5 right-2.5 text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-md bg-black/45 text-white backdrop-blur-xs">
                          {group.category}
                        </span>
                      </div>

                      <div className="p-4 pt-0 flex-1 flex flex-col justify-between gap-3">
                        <div className="space-y-1.5">
                          {/* Overlapping Group Icon + Hashtag */}
                          <div className="flex items-end justify-between gap-2 -mt-5 relative mb-1">
                            <GroupIconBadge group={group} size="md" />
                            <span className="text-[11px] text-slate-400 font-medium flex items-center gap-0.5 pb-0.5">
                              <Hash className="w-3 h-3 text-emerald-500" />
                              {group.tag}
                            </span>
                          </div>

                          <h3 className="text-sm font-semibold text-slate-900 dark:text-white leading-snug">
                            {censorText(group.name)}
                          </h3>

                          <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">
                            {censorText(group.description)}
                          </p>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-slate-200/60 dark:border-slate-700/50">
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums flex items-center gap-2.5">
                            <span>{group.memberIds.length} members</span>
                            <span>·</span>
                            <span>{postCount} posts</span>
                          </div>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleJoinGroup(group.id);
                            }}
                            className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                              isMember
                                ? 'border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                                : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                            }`}
                          >
                            {isMember ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-500" />
                                <span>Joined</span>
                              </>
                            ) : (
                              <span>Join</span>
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {createModal}
    </div>
  );
};
