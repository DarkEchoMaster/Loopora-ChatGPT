import React, { useState, useRef, useEffect } from 'react';
import { useSocial, VERIFICATION_FOLLOWER_THRESHOLD } from '../context/SocialContext';
import { useSwipeDownSheet } from '../hooks/useSwipeDownSheet';
import { PostCard } from './PostCard';
import { UserAvatar } from './UserAvatar';
import { VerifiedBadge } from './VerifiedBadge';
import {
  MapPin,
  Link as LinkIcon,
  Calendar,
  Check,
  Edit3,
  X,
  ArrowLeft,
  User as UserIcon,
  Camera,
  ImagePlus,
  MessageSquare,
  Phone,
  BadgeCheck,
  ShieldCheck,
  Clock,
  Lock,
  Loader2
} from 'lucide-react';
import { processAndModerateImageFile } from '../utils/imageModeration';

const VERIFICATION_CATEGORIES = [
  'Creator',
  'Designer',
  'Developer',
  'Photographer',
  'Journalist',
  'Founder',
  'Community'
];

export const ProfileView: React.FC = () => {
  const {
    currentUser,
    allUsers,
    viewingProfileUser,
    posts,
    followingIds,
    toggleFollowUser,
    updateCurrentUserProfile,
    setAccountVerification,
    submitVerificationApplication,
    withdrawVerificationApplication,
    setActiveTab,
    openAuthModal,
    startConversation,
    recordProfileVisit,
    showToast
  } = useSocial();

  const rawUser = viewingProfileUser || currentUser;
  const user = rawUser ? (allUsers.find(u => u.id === rawUser.id) || rawUser) : null;
  const isMe = !!user && !!currentUser && user.id === currentUser.id;
  const isFollowing = !!user && followingIds.includes(user.id);

  useEffect(() => {
    if (user?.id && currentUser?.id !== user.id) {
      recordProfileVisit(user.id);
    }
  }, [user?.id, currentUser?.id, recordProfileVisit]);

  const [activeTab, setSubTab] = useState<'posts' | 'media' | 'likes'>('posts');
  useEffect(() => {
    if (!isMe && activeTab === 'likes') {
      setSubTab('posts');
    }
  }, [isMe, activeTab]);
  const [isEditingOnPage, setIsEditingOnPage] = useState(false);
  const [isVerifyModalOpen, setIsVerifyModalOpen] = useState(false);
  const [verifyCategory, setVerifyCategory] = useState('Creator');
  const [verifyReason, setVerifyReason] = useState('');
  const [verifyProofUrl, setVerifyProofUrl] = useState('');
  const [verifyError, setVerifyError] = useState<string | null>(null);

  const closeVerifyModal = () => {
    setIsVerifyModalOpen(false);
    setVerifyError(null);
  };
  const {
    sheetProps: verifySheetProps,
    handleProps: verifyHandleProps,
    backdropProps: verifyBackdropProps
  } = useSwipeDownSheet({
    onClose: closeVerifyModal,
    enabled: isVerifyModalOpen
  });

  // On-page inline edit states (details only — header banner and profile image stay on their own controls)
  const [editName, setEditName] = useState('');
  const [editBio, setEditBio] = useState('');
  const [editLocation, setEditLocation] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editWebsite, setEditWebsite] = useState('');

  const [uploadingField, setUploadingField] = useState<'avatar' | 'banner' | null>(null);

  const avatarInputRef = useRef<HTMLInputElement>(null);
  const bannerInputRef = useRef<HTMLInputElement>(null);

  const startInlineEdit = () => {
    if (!user) return;
    setEditName(user.name || '');
    setEditBio(user.bio || '');
    setEditLocation(user.location || '');
    setEditPhone(user.phoneNumber || '');
    setEditWebsite(user.website || '');
    setIsEditingOnPage(true);
  };

  if (!user) {
    return (
      <div className="text-center py-16 sm:py-20 bg-white dark:bg-slate-900 rounded-2xl sm:rounded-3xl border border-slate-200/80 dark:border-slate-800 p-6 sm:p-8 shadow-xs">
        <UserIcon className="w-12 h-12 text-slate-300 dark:text-slate-600 mx-auto mb-3 stroke-1" />
        <h3 className="text-base font-semibold text-slate-900 dark:text-white">
          Sign In to View Your Profile
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">
          Create an account or sign in to customize your profile, view your posts, and follow creators.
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

  const userPosts = posts.filter(p => p.author.id === user.id);
  const mediaPosts = userPosts.filter(p => p.images && p.images.length > 0);
  const likedPosts = posts.filter(p => p.likedByCurrentUser && isMe);

  const handleImageUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    field: 'avatar' | 'banner'
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !isMe) return;

    setUploadingField(field);
    try {
      const result = await processAndModerateImageFile(file, {
        maxDimension: field === 'avatar' ? 600 : 1400,
        context: field === 'avatar' ? 'profile avatar' : 'profile cover banner'
      });

      if (!result.ok) {
        showToast(result.error);
        return;
      }

      updateCurrentUserProfile(
        field === 'avatar' ? { avatar: result.dataUrl } : { banner: result.dataUrl }
      );
      showToast(field === 'avatar' ? 'Profile photo updated' : 'Cover banner updated');
    } finally {
      setUploadingField(null);
    }
  };

  const handleSaveInlineProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateCurrentUserProfile({
      name: editName.trim() || user.name,
      bio: editBio.trim(),
      location: editLocation.trim() || undefined,
      phoneNumber: editPhone.trim() || undefined,
      website: editWebsite.trim() || undefined
    });
    setIsEditingOnPage(false);
  };

  const handleMessageUser = async () => {
    if (!user) return;
    const convId = await startConversation(user);
    if (convId) {
      setActiveTab('messages');
    }
  };

  const displayedBanner = user.banner;
  const displayedAvatar = user.avatar;

  return (
    <div className="space-y-4 sm:space-y-6 w-full">
      
      {/* Back button if viewing another user */}
      {!isMe && (
        <button
          onClick={() => setActiveTab('feed')}
          className="min-h-[40px] flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Feed</span>
        </button>
      )}

      {/* Hidden File Inputs for Direct On-Page Uploads */}
      <input
        ref={bannerInputRef}
        type="file"
        accept="image/*"
        onChange={(e) => handleImageUpload(e, 'banner')}
        className="hidden"
      />
      <input
        ref={avatarInputRef}
        type="file"
        accept="image/*"
        onChange={(e) => handleImageUpload(e, 'avatar')}
        className="hidden"
      />

      {/* Profile Header Card with Direct On-Page Editing */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl sm:rounded-3xl overflow-hidden shadow-xs w-full">
        
        {/* Banner with Direct On-Page Upload Controls */}
        <div className="h-32 sm:h-52 w-full bg-slate-200 dark:bg-slate-800 relative group">
          {displayedBanner ? (
            <img
              src={displayedBanner}
              alt="Profile cover banner"
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-r from-emerald-900 via-slate-900 to-indigo-950" />
          )}

          {isMe && (
            <div className="absolute top-3 right-3 flex items-center gap-1.5">
              <button
                type="button"
                disabled={uploadingField !== null}
                onClick={() => bannerInputRef.current?.click()}
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-black/55 hover:bg-black/75 backdrop-blur-md text-white text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer border border-white/15 disabled:opacity-60"
                aria-label="Upload cover banner"
              >
                {uploadingField === 'banner' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <ImagePlus className="w-3.5 h-3.5" />
                )}
                <span className="hidden sm:inline">
                  {uploadingField === 'banner' ? 'Checking...' : 'Change Cover'}
                </span>
              </button>
            </div>
          )}
        </div>

        {/* Profile Info Section */}
        <div className="px-4 sm:px-6 pb-5 sm:pb-6 pt-0 relative">
          
          {/* Avatar Row */}
          <div className="flex items-end justify-between -mt-10 sm:-mt-16 mb-3 sm:mb-4 gap-2">
            <div className="relative shrink-0">
              <UserAvatar
                src={displayedAvatar}
                name={user.name}
                className="w-20 h-20 sm:w-28 sm:h-28 rounded-full object-cover border-4 border-white dark:border-slate-900 shadow-md bg-white dark:bg-slate-800"
                iconClassName="w-8 h-8"
              />
              {isMe && (
                <button
                  type="button"
                  disabled={uploadingField !== null}
                  onClick={() => avatarInputRef.current?.click()}
                  className="absolute bottom-0 right-0 w-9 h-9 rounded-full bg-slate-900 dark:bg-white text-white dark:text-slate-900 flex items-center justify-center border-2 border-white dark:border-slate-900 shadow-sm cursor-pointer hover:scale-105 transition-transform disabled:opacity-60"
                  aria-label="Change profile photo"
                >
                  {uploadingField === 'avatar' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Camera className="w-4 h-4" />
                  )}
                </button>
              )}
            </div>
          </div>

          {/* Inline On-Page Profile Editing Mode OR Display Mode */}
          {isMe && isEditingOnPage ? (
            <form onSubmit={handleSaveInlineProfile} className="space-y-3.5 mb-4 pt-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Display Name
                  </label>
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-2 text-base sm:text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-hidden focus:border-emerald-500"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Location
                  </label>
                  <input
                    type="text"
                    value={editLocation}
                    onChange={(e) => setEditLocation(e.target.value)}
                    placeholder="e.g. Seattle, WA"
                    className="w-full min-h-[42px] px-3 py-2 text-base sm:text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-hidden focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Phone Number (Optional)
                  </label>
                  <div className="relative">
                    <Phone className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="tel"
                      value={editPhone}
                      onChange={(e) => setEditPhone(e.target.value)}
                      placeholder="(555) 234-5678"
                      className="w-full min-h-[42px] pl-9 pr-3 py-2 text-base sm:text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-hidden focus:border-emerald-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Website URL
                  </label>
                  <input
                    type="text"
                    value={editWebsite}
                    onChange={(e) => setEditWebsite(e.target.value)}
                    placeholder="https://..."
                    className="w-full min-h-[42px] px-3 py-2 text-base sm:text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-hidden focus:border-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Bio
                </label>
                <textarea
                  value={editBio}
                  onChange={(e) => setEditBio(e.target.value)}
                  rows={3}
                  placeholder="Tell the community about your work..."
                  className="w-full px-3 py-2.5 text-base sm:text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-hidden focus:border-emerald-500 resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setIsEditingOnPage(false)}
                  className="min-h-[42px] px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl flex items-center gap-1 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Cancel</span>
                </button>
                <button
                  type="submit"
                  className="min-h-[42px] px-5 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl flex items-center gap-1.5 cursor-pointer transition-colors shadow-xs"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Save Changes</span>
                </button>
              </div>
            </form>
          ) : (
            <>
              {/* Names, Bio & Header Actions */}
              <div className="space-y-1.5 sm:space-y-2 mb-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <h1 className="text-lg sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight truncate">
                        {user.name}
                      </h1>
                      {user.isVerified && (
                        <VerifiedBadge
                          size="md"
                          title={user.verifiedCategory ? `Verified · ${user.verifiedCategory}` : 'Verified account'}
                        />
                      )}
                    </div>
                    <p className="text-xs text-slate-400 truncate">
                      @{user.handle}
                    </p>
                  </div>

                  {isMe ? (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={startInlineEdit}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                      >
                        <Edit3 className="w-3.5 h-3.5 text-emerald-500" />
                        <span>Edit Details</span>
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={handleMessageUser}
                        className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        aria-label={`Message ${user.name}`}
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>Message</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleFollowUser(user.id)}
                        className={`min-h-[38px] px-4 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                          isFollowing
                            ? 'border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:text-rose-600'
                            : 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:bg-slate-800'
                        }`}
                      >
                        {isFollowing ? 'Following' : 'Follow'}
                      </button>
                    </div>
                  )}
                </div>

                {user.bio ? (
                  <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed max-w-2xl whitespace-pre-line">
                    {user.bio}
                  </p>
                ) : (
                  isMe ? (
                    <button
                      type="button"
                      onClick={startInlineEdit}
                      className="text-xs text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                    >
                      + Add a bio on your profile
                    </button>
                  ) : (
                    <p className="text-xs text-slate-400 italic">No bio added yet.</p>
                  )
                )}
              </div>

              {/* Metadata Row */}
              <div className="flex flex-wrap items-center gap-y-1.5 gap-x-3 text-xs text-slate-500 dark:text-slate-400 mb-4">
                {user.location && (
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-slate-400" />
                    <span>{user.location}</span>
                  </span>
                )}
                {user.website && (
                  <span className="flex items-center gap-1">
                    <LinkIcon className="w-3.5 h-3.5 text-emerald-500" />
                    <a
                      href={user.website}
                      target="_blank"
                      rel="noreferrer"
                      className="hover:underline text-emerald-600 dark:text-emerald-400 truncate max-w-[200px]"
                    >
                      {user.website.replace('https://', '')}
                    </a>
                  </span>
                )}
                {!isMe && user.isVerified && (
                  <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>
                      Verified{user.verifiedCategory ? ` · ${user.verifiedCategory}` : ''}
                    </span>
                  </span>
                )}
                <span className="flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  <span>{user.joinedDate}</span>
                </span>
              </div>
            </>
          )}

          {/* Follower Stats & Verification Trigger */}
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs pt-3 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-4 sm:gap-5">
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-slate-900 dark:text-white font-mono tabular-nums">
                  {user.followingCount.toLocaleString()}
                </span>
                <span className="text-slate-500 dark:text-slate-400">Following</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-slate-900 dark:text-white font-mono tabular-nums">
                  {user.followersCount.toLocaleString()}
                </span>
                <span className="text-slate-500 dark:text-slate-400">Followers</span>
              </div>
            </div>

            {isMe && !isEditingOnPage && (
              <button
                type="button"
                onClick={() => {
                  setVerifyCategory(user.verificationApplication?.category || user.verifiedCategory || 'Creator');
                  setVerifyReason(user.verificationApplication?.reason || '');
                  setVerifyProofUrl(user.verificationApplication?.websiteOrProof || user.website || '');
                  setVerifyError(null);
                  setIsVerifyModalOpen(true);
                }}
                className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 ${
                  user.isVerified
                    ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/70 hover:bg-emerald-100 dark:hover:bg-emerald-950'
                    : user.verificationApplication?.status === 'pending'
                      ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/70'
                      : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-emerald-500 hover:text-emerald-600 dark:hover:text-emerald-400'
                }`}
              >
                {user.verificationApplication?.status === 'pending' && !user.isVerified ? (
                  <Clock className="w-3.5 h-3.5 text-amber-500" />
                ) : (
                  <BadgeCheck className="w-3.5 h-3.5 text-emerald-500" />
                )}
                <span>
                  {user.isVerified
                    ? `Verified${user.verifiedCategory ? ` · ${user.verifiedCategory}` : ''}`
                    : user.verificationApplication?.status === 'pending'
                      ? 'Application Pending'
                      : user.followersCount > VERIFICATION_FOLLOWER_THRESHOLD
                        ? 'Apply for Verification'
                        : 'Get Verified'}
                </span>
              </button>
            )}
          </div>

        </div>

        {/* Tab Navigation */}
        <div className="flex border-t border-slate-200/80 dark:border-slate-800 px-2 sm:px-6 overflow-x-auto scrollbar-none">
          <button
            onClick={() => setSubTab('posts')}
            className={`min-h-[44px] py-3 px-4 text-xs font-semibold border-b-2 cursor-pointer transition-colors whitespace-nowrap ${
              activeTab === 'posts'
                ? 'border-slate-900 dark:border-white text-slate-900 dark:text-white'
                : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Posts ({userPosts.length})
          </button>
          <button
            onClick={() => setSubTab('media')}
            className={`min-h-[44px] py-3 px-4 text-xs font-semibold border-b-2 cursor-pointer transition-colors whitespace-nowrap ${
              activeTab === 'media'
                ? 'border-slate-900 dark:border-white text-slate-900 dark:text-white'
                : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Visuals ({mediaPosts.length})
          </button>
          {isMe && (
            <button
              onClick={() => setSubTab('likes')}
              className={`min-h-[44px] py-3 px-4 text-xs font-semibold border-b-2 cursor-pointer transition-colors whitespace-nowrap ${
                activeTab === 'likes'
                  ? 'border-slate-900 dark:border-white text-slate-900 dark:text-white'
                  : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Likes ({likedPosts.length})
            </button>
          )}
        </div>

      </div>

      {/* Profile Content Stream */}
      <div className="w-full">
        {activeTab === 'posts' && (
          userPosts.length === 0 ? (
            <div className="text-center py-12 text-xs text-slate-400 bg-white dark:bg-slate-900 rounded-2xl sm:rounded-3xl border border-slate-200/80 dark:border-slate-800 p-8">
              No posts shared yet.
            </div>
          ) : (
            userPosts.map(post => <PostCard key={post.id} post={post} />)
          )
        )}

        {activeTab === 'media' && (
          mediaPosts.length === 0 ? (
            <div className="text-center py-12 text-xs text-slate-400 bg-white dark:bg-slate-900 rounded-2xl sm:rounded-3xl border border-slate-200/80 dark:border-slate-800 p-8">
              No media attachments yet.
            </div>
          ) : (
            mediaPosts.map(post => <PostCard key={post.id} post={post} />)
          )
        )}

        {activeTab === 'likes' && (
          likedPosts.length === 0 ? (
            <div className="text-center py-12 text-xs text-slate-400 bg-white dark:bg-slate-900 rounded-2xl sm:rounded-3xl border border-slate-200/80 dark:border-slate-800 p-8">
              No liked posts yet.
            </div>
          ) : (
            likedPosts.map(post => <PostCard key={post.id} post={post} />)
          )
        )}
      </div>

      {/* Account Verification Modal */}
      {isVerifyModalOpen && isMe && (
        <div
          {...verifyBackdropProps}
          onClick={closeVerifyModal}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in"
        >
          <div
            {...verifySheetProps}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 pb-sheet shadow-2xl space-y-4"
          >
            <div {...verifyHandleProps} className="py-1 sm:hidden cursor-grab active:cursor-grabbing">
              <div className="w-11 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto" />
            </div>

            <div {...verifyHandleProps} className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BadgeCheck className="w-5 h-5 text-emerald-500" />
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  {user.isVerified
                    ? 'Verified Account'
                    : user.verificationApplication?.status === 'pending'
                      ? 'Verification Application'
                      : 'Apply for Verification'}
                </h3>
              </div>
              <button
                type="button"
                onClick={closeVerifyModal}
                className="min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Live Badge Preview Card */}
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70 flex items-center gap-3">
              <UserAvatar
                src={user.avatar}
                name={user.name}
                className="w-11 h-11 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                    {user.name}
                  </span>
                  <VerifiedBadge size="sm" />
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  @{user.handle} · {verifyCategory}
                </div>
              </div>
            </div>

            {user.isVerified ? (
              <div className="space-y-4">
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Your account carries an active verified badge across posts, comments, stories, search results, and direct messages
                  {user.verifiedAt ? ` since ${user.verifiedAt}` : ''}.
                </p>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Account Category
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {VERIFICATION_CATEGORIES.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setVerifyCategory(cat)}
                        className={`min-h-[36px] px-2.5 py-1.5 rounded-xl text-xs font-medium transition-colors cursor-pointer border ${
                          verifyCategory === cat
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={async () => {
                      await setAccountVerification(false);
                      setIsVerifyModalOpen(false);
                    }}
                    className="min-h-[42px] px-4 py-2 rounded-xl border border-rose-200 dark:border-rose-900/60 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer"
                  >
                    Remove Verification
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await setAccountVerification(true, verifyCategory);
                      setIsVerifyModalOpen(false);
                    }}
                    className="flex-1 min-h-[42px] px-4 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold hover:bg-slate-800 dark:hover:bg-slate-100 transition-colors cursor-pointer"
                  >
                    Save Category
                  </button>
                </div>
              </div>
            ) : user.followersCount <= VERIFICATION_FOLLOWER_THRESHOLD ? (
              <div className="space-y-4">
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40 p-4 space-y-3">
                  <div className="flex items-start gap-2.5">
                    <Lock className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <div className="text-xs font-semibold text-slate-900 dark:text-white">
                        Over 10,000 Followers Required
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                        Verified account status is unlocked once your profile passes 10,000 followers. After reaching this milestone, you can submit a verification application for review.
                      </p>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                      <span className="text-slate-700 dark:text-slate-200 font-semibold">
                        {user.followersCount.toLocaleString()} / 10,001 followers
                      </span>
                      <span className="text-slate-400">
                        {(VERIFICATION_FOLLOWER_THRESHOLD + 1 - user.followersCount).toLocaleString()} needed
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-500 transition-all"
                        style={{
                          width: `${Math.min(
                            100,
                            Math.max(2, Math.round((user.followersCount / (VERIFICATION_FOLLOWER_THRESHOLD + 1)) * 100))
                          )}%`
                        }}
                      />
                    </div>
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={closeVerifyModal}
                    className="min-h-[42px] px-5 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold cursor-pointer"
                  >
                    Got It
                  </button>
                </div>
              </div>
            ) : user.verificationApplication?.status === 'pending' ? (
              <div className="space-y-4">
                <div className="rounded-2xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/30 p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" />
                      <span>Pending Application Review</span>
                    </span>
                    <span className="text-[11px] font-mono text-amber-700 dark:text-amber-400">
                      {user.verificationApplication.submittedAt}
                    </span>
                  </div>
                  <div className="text-xs text-slate-700 dark:text-slate-300">
                    Category: <span className="font-semibold">{user.verificationApplication.category}</span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {user.verificationApplication.reason}
                  </p>
                  {user.verificationApplication.websiteOrProof && (
                    <div className="text-[11px] text-emerald-700 dark:text-emerald-400 truncate">
                      {user.verificationApplication.websiteOrProof}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await withdrawVerificationApplication();
                      setIsVerifyModalOpen(false);
                    }}
                    className="min-h-[42px] px-4 py-2 rounded-xl border border-rose-200 dark:border-rose-900/60 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                  >
                    Withdraw Application
                  </button>
                  <button
                    type="button"
                    onClick={closeVerifyModal}
                    className="min-h-[42px] px-5 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3.5">
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-700 dark:text-emerald-300 flex items-center justify-between gap-2">
                  <span className="font-semibold">Eligible to apply</span>
                  <span className="font-mono tabular-nums">
                    {user.followersCount.toLocaleString()} followers
                  </span>
                </div>

                {user.verificationApplication?.status === 'rejected' && (
                  <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-600 dark:text-rose-400">
                    Your previous verification application was not approved. Update your details and re-submit below.
                  </div>
                )}

                {verifyError && (
                  <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-600 dark:text-rose-400">
                    {verifyError}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Select Account Category
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {VERIFICATION_CATEGORIES.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setVerifyCategory(cat)}
                        className={`min-h-[36px] px-2.5 py-1.5 rounded-xl text-xs font-medium transition-colors cursor-pointer border ${
                          verifyCategory === cat
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Why should this account be verified?
                  </label>
                  <textarea
                    value={verifyReason}
                    onChange={(e) => {
                      setVerifyReason(e.target.value);
                      if (verifyError) setVerifyError(null);
                    }}
                    placeholder="Share your brand, public presence, or creator work..."
                    rows={3}
                    maxLength={280}
                    className="w-full p-3 text-base sm:text-xs rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden resize-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Official Website or Reference Link (Optional)
                  </label>
                  <input
                    type="url"
                    value={verifyProofUrl}
                    onChange={(e) => setVerifyProofUrl(e.target.value)}
                    placeholder="https://example.com"
                    className="w-full min-h-[42px] px-3 py-2 text-base sm:text-xs rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={closeVerifyModal}
                    className="min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await submitVerificationApplication({
                        category: verifyCategory,
                        reason: verifyReason,
                        websiteOrProof: verifyProofUrl
                      });
                      if (!res.success) {
                        setVerifyError(res.error || 'Could not submit application.');
                        return;
                      }
                      setIsVerifyModalOpen(false);
                    }}
                    className="min-h-[42px] px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    <BadgeCheck className="w-4 h-4" />
                    <span>Submit Application</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

    </div>
  );
};
