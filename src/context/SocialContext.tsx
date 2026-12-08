import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  User,
  Post,
  Comment,
  UserStory,
  StorySlide,
  StorySticker,
  StoryMusic,
  NotificationItem,
  Conversation,
  DirectMessage,
  StoryReplyReference,
  TrendingTopic,
  BookmarkFolder,
  DraftPost,
  DraftPostStatus,
  DraftPollData,
  Community,
  AdCampaign,
  AnalyticsEvent,
  AnalyticsEventType
} from '../types';
import { pulseDB, UserAccount } from '../db/database';
import { extractPostHashtags } from '../utils/formattedText';
import { censorText, checkGroupModeration } from '../utils/contentModeration';

export const VERIFICATION_FOLLOWER_THRESHOLD = 10000;
export const POST_MAX_CHARS = 400;
export const POLL_QUESTION_MAX_CHARS = 120;
export const POLL_OPTION_MAX_CHARS = 60;

interface SocialContextType {
  currentUser: User | null;
  allUsers: User[];
  isAuthenticated: boolean;
  isInitialLoading: boolean;
  signIn: (identifier: string, password?: string) => Promise<{ success: boolean; error?: string }>;
  signUp: (data: { name: string; handle: string; email: string; password: string; bio?: string; avatar?: string; phoneNumber?: string; location?: string }) => Promise<{ success: boolean; error?: string }>;
  resetAccountPassword: (identifier: string, newPassword: string) => Promise<{ success: boolean; error?: string }>;
  signOut: () => Promise<void>;
  updateCurrentUserProfile: (updated: Partial<User>, options?: { silent?: boolean }) => Promise<void>;
  setAccountVerification: (verified: boolean, category?: string) => Promise<void>;
  submitVerificationApplication: (params: {
    category: string;
    reason: string;
    websiteOrProof?: string;
  }) => Promise<{ success: boolean; error?: string }>;
  withdrawVerificationApplication: () => Promise<void>;
  posts: Post[];
  createPost: (
    content: string,
    images?: string[],
    pollOptions?: { question: string; options: string[] },
    tags?: string[],
    sourceDraftId?: string,
    communityId?: string
  ) => Promise<void>;
  draftPosts: DraftPost[];
  saveDraftPost: (params: {
    id?: string;
    content: string;
    images?: string[];
    poll?: DraftPollData;
    tags?: string[];
    communityId?: string;
    status: DraftPostStatus;
    scheduledForMs?: number;
  }) => Promise<DraftPost | null>;
  publishDraftNow: (draftId: string) => Promise<void>;
  moveScheduledToDraft: (draftId: string) => Promise<void>;
  deleteDraftPost: (draftId: string) => Promise<void>;
  editingDraft: DraftPost | null;
  setEditingDraft: (draft: DraftPost | null) => void;
  openScheduleForDraft: boolean;
  setOpenScheduleForDraft: (open: boolean) => void;
  isDraftsModalOpen: boolean;
  setIsDraftsModalOpen: (open: boolean) => void;
  postManagerTab: 'activity' | 'scheduled' | 'draft';
  setPostManagerTab: (tab: 'activity' | 'scheduled' | 'draft') => void;
  openComposerWithDraft: (draft: DraftPost, options?: { openSchedule?: boolean }) => void;
  toggleLikePost: (postId: string) => Promise<void>;
  toggleRepost: (postId: string) => Promise<void>;
  toggleBookmark: (postId: string) => Promise<void>;
  bookmarkFolders: BookmarkFolder[];
  createBookmarkFolder: (name: string, initialPostId?: string) => Promise<BookmarkFolder | null>;
  renameBookmarkFolder: (folderId: string, newName: string) => Promise<boolean>;
  deleteBookmarkFolder: (folderId: string) => Promise<void>;
  togglePostInBookmarkFolder: (folderId: string, postId: string) => Promise<void>;
  setBookmarkFolderPosts: (folderId: string, postIds: string[]) => Promise<void>;
  votePoll: (postId: string, optionId: string) => Promise<void>;
  deletePost: (postId: string) => Promise<void>;
  comments: Record<string, Comment[]>;
  addComment: (postId: string, content: string) => Promise<void>;
  toggleLikeComment: (postId: string, commentId: string) => Promise<void>;
  stories: UserStory[];
  markStorySeen: (storyId: string) => Promise<void>;
  addStory: (
    mediaUrl?: string,
    text?: string,
    bgColor?: string,
    lifetimeHours?: number,
    displayDurationSec?: number,
    extras?: {
      filter?: string;
      caption?: string;
      hashtags?: string[];
      stickers?: StorySticker[];
      music?: StoryMusic;
      linkUrl?: string;
      linkLabel?: string;
      textPosition?: { x: number; y: number };
      textScale?: number;
      textRotation?: number;
    }
  ) => Promise<void>;
  deleteStorySlide: (storyId: string, slideId: string) => Promise<void>;
  notifications: NotificationItem[];
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  conversations: Conversation[];
  activeConversationId: string | null;
  setActiveConversationId: (id: string | null) => void;
  sendMessage: (
    conversationId: string,
    text: string,
    options?: { image?: string; images?: string[]; storyRef?: StoryReplyReference }
  ) => Promise<void>;
  sendMessageToUser: (
    participant: User,
    text: string,
    options?: { image?: string; images?: string[]; storyRef?: StoryReplyReference }
  ) => Promise<void>;
  startConversation: (participant: User) => Promise<string | null>;
  markConversationRead: (conversationId: string) => Promise<void>;
  communities: Community[];
  createCommunity: (params: { name: string; description: string; category: string; tag: string; icon?: string; banner?: string }) => Promise<Community | null>;
  updateCommunity: (communityId: string, updates: { name?: string; description?: string; category?: string; icon?: string; banner?: string }) => Promise<void>;
  toggleJoinCommunity: (communityId: string) => Promise<void>;
  deleteCommunity: (communityId: string) => Promise<void>;
  selectedCommunityId: string | null;
  setSelectedCommunityId: (id: string | null) => void;
  openCommunity: (communityId: string) => void;
  activeTab: 'feed' | 'explore' | 'groups' | 'messages' | 'bookmarks' | 'analytics' | 'business' | 'profile' | 'auth' | 'signin' | 'signup';
  setActiveTab: (tab: 'feed' | 'explore' | 'groups' | 'messages' | 'bookmarks' | 'analytics' | 'business' | 'profile' | 'auth' | 'signin' | 'signup') => void;
  getProfileVisits: (userId: string) => number;
  recordProfileVisit: (userId: string) => void;
  analyticsEvents: AnalyticsEvent[];
  recordPostView: (postId: string, ownerId: string) => void;
  recordStoryView: (slideId: string, ownerId: string) => void;
  adCampaigns: AdCampaign[];
  saveAdCampaign: (campaign: AdCampaign) => Promise<void>;
  deleteAdCampaign: (campaignId: string) => Promise<void>;
  recordAdImpression: (campaignId: string) => void;
  recordAdClick: (campaignId: string) => void;
  feedFilter: 'for-you' | 'following' | 'media';
  setFeedFilter: (f: 'for-you' | 'following' | 'media') => void;
  exploreFilter: 'all' | 'media' | 'verified' | 'tags';
  setExploreFilter: (f: 'all' | 'media' | 'verified' | 'tags') => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  selectedTag: string | null;
  setSelectedTag: (tag: string | null) => void;
  viewingProfileUser: User | null;
  setViewingProfileUser: (user: User | null) => void;
  isCreatePostModalOpen: boolean;
  setIsCreatePostModalOpen: (open: boolean) => void;
  activeStoryViewer: { userStory: UserStory; initialIndex?: number } | null;
  setActiveStoryViewer: (val: { userStory: UserStory; initialIndex?: number } | null) => void;
  activeCommentPost: Post | null;
  setActiveCommentPost: (post: Post | null) => void;
  lightboxImage: string | null;
  setLightboxImage: (url: string | null) => void;
  followingIds: string[];
  toggleFollowUser: (userId: string) => Promise<void>;
  savedContactNumbers: string[];
  addContactNumbers: (numbers: string[]) => void;
  removeContactNumber: (num: string) => void;
  theme: 'dark' | 'light';
  toggleTheme: () => void;
  toastMessage: string | null;
  showToast: (msg: string) => void;
  authModalOpen: boolean;
  authModalMode: 'signin' | 'signup';
  openAuthModal: (mode?: 'signin' | 'signup') => void;
  closeAuthModal: () => void;
  trendingTopics: TrendingTopic[];
  requireAuth: (callback: () => void) => void;
}

const SocialContext = createContext<SocialContextType | undefined>(undefined);

const hydratePostForUser = (post: Post, userId: string | null): Post => {
  const likedBy = post.likedBy || [];
  const repostedBy = post.repostedBy || [];
  const bookmarkedBy = post.bookmarkedBy || [];
  return {
    ...post,
    likedBy,
    repostedBy,
    bookmarkedBy,
    likedByCurrentUser: userId ? likedBy.includes(userId) : false,
    repostedByCurrentUser: userId ? repostedBy.includes(userId) : false,
    bookmarkedByCurrentUser: userId ? bookmarkedBy.includes(userId) : false
  };
};

const STORY_TTL_MS = 24 * 60 * 60 * 1000;

const getSlideExpiresAtMs = (slide: StorySlide): number => {
  const idTs = Number(slide.id.split('_')[1]);
  const createdMs =
    typeof slide.createdAtMs === 'number' && slide.createdAtMs > 0
      ? slide.createdAtMs
      : Number.isFinite(idTs) && idTs > 0
        ? idTs
        : 0;
  const ttlDeadline = createdMs > 0 ? createdMs + STORY_TTL_MS : 0;
  if (typeof slide.expiresAtMs === 'number' && slide.expiresAtMs > 0) {
    return ttlDeadline > 0 ? Math.min(slide.expiresAtMs, ttlDeadline) : slide.expiresAtMs;
  }
  return ttlDeadline;
};

const hydrateCommentForUser = (comment: Comment, userId: string | null): Comment => {
  const likedBy = comment.likedBy || [];
  return {
    ...comment,
    likedBy,
    likedByCurrentUser: userId ? likedBy.includes(userId) : false
  };
};

const getCanonicalConversationId = (idA: string, idB: string): string => {
  const [first, second] = [idA, idB].sort();
  return `conv_${first}_${second}`;
};

const getMessageSortTime = (msg: DirectMessage): number => {
  const parts = msg.id.split('_');
  const ts = Number(parts[1]);
  return Number.isFinite(ts) ? ts : 0;
};

const resolveConversationParticipantIds = (conv: Conversation, users: User[]): string[] => {
  const ids = new Set<string>();
  if (Array.isArray(conv.participantIds)) {
    for (const id of conv.participantIds) {
      if (id) ids.add(id);
    }
  }
  if (Array.isArray(conv.participants)) {
    for (const p of conv.participants) {
      if (p?.id) ids.add(p.id);
    }
  }
  if (conv.messages && conv.messages.length > 0) {
    for (const m of conv.messages) {
      if (m.senderId) ids.add(m.senderId);
      if (m.receiverId) ids.add(m.receiverId);
    }
  }
  if (conv.id.startsWith('conv_')) {
    const rest = conv.id.slice(5);
    for (const u of users) {
      if (!u.id) continue;
      if (rest === u.id || rest.startsWith(`${u.id}_`) || rest.endsWith(`_${u.id}`)) {
        ids.add(u.id);
      }
    }
  }
  if (conv.participant?.id) {
    ids.add(conv.participant.id);
  }
  return Array.from(ids);
};

const repairMessagesForParticipants = (
  messages: DirectMessage[],
  participantIds: string[]
): { messages: DirectMessage[]; changed: boolean } => {
  if (participantIds.length !== 2) {
    return { messages, changed: false };
  }
  const [idA, idB] = participantIds;
  let changed = false;
  const repaired = messages.map((m) => {
    if (m.senderId && (!m.receiverId || m.receiverId === m.senderId)) {
      const fixedReceiver = m.senderId === idA ? idB : idA;
      if (fixedReceiver && fixedReceiver !== m.receiverId) {
        changed = true;
        return { ...m, receiverId: fixedReceiver };
      }
    }
    return m;
  });
  return { messages: repaired, changed };
};

const formatLastMessagePreview = (msg?: DirectMessage, fallback = 'Start a conversation'): string => {
  if (!msg) return fallback;
  const imgCount = msg.images?.length || (msg.image ? 1 : 0);
  const cleanText = msg.text.trim();
  if (msg.storyRef) {
    if (cleanText) return `Replied to story: ${cleanText}`;
    if (imgCount > 0) return 'Replied to story with a photo';
    return 'Replied to story';
  }
  if (imgCount > 0 && cleanText) {
    return cleanText;
  }
  if (imgCount > 0) {
    return imgCount > 1 ? `Sent ${imgCount} photos` : 'Sent a photo';
  }
  return cleanText || fallback;
};

const hydrateConversationForUser = (
  conv: Conversation,
  viewerId: string,
  users: User[]
): { conv: Conversation; needsSave: boolean } | null => {
  const participantIds = resolveConversationParticipantIds(conv, users);
  if (!participantIds.includes(viewerId)) {
    return null;
  }

  const otherId =
    participantIds.find(id => id !== viewerId) ||
    (conv.participant?.id && conv.participant.id !== viewerId ? conv.participant.id : '');

  const otherUser =
    users.find(u => u.id === otherId) ||
    conv.participants?.find(p => p.id === otherId) ||
    (conv.participant?.id === otherId ? conv.participant : undefined);

  if (!otherUser) {
    return null;
  }

  const viewerUser =
    users.find(u => u.id === viewerId) ||
    conv.participants?.find(p => p.id === viewerId);

  const { messages: repairedMessages, changed: messagesRepaired } = repairMessagesForParticipants(
    conv.messages || [],
    participantIds
  );

  const unreadForViewer = repairedMessages.filter(
    m => m.receiverId === viewerId && !m.isRead
  ).length;

  const participantsList = [viewerUser, otherUser].filter((u): u is User => Boolean(u));
  const idsChanged =
    !conv.participantIds ||
    conv.participantIds.length !== participantIds.length ||
    participantIds.some(id => !conv.participantIds?.includes(id));

  const hydrated: Conversation = {
    ...conv,
    participant: otherUser,
    participantIds,
    participants: participantsList,
    messages: repairedMessages,
    unreadCount: unreadForViewer
  };

  return {
    conv: hydrated,
    needsSave: messagesRepaired || idsChanged
  };
};

export const SocialProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [allUsers, setAllUsers] = useState<User[]>([]);
  const [posts, setPosts] = useState<Post[]>([]);
  const [stories, setStories] = useState<UserStory[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [comments, setComments] = useState<Record<string, Comment[]>>({});
  const [followingIds, setFollowingIds] = useState<string[]>([]);
  const [bookmarkFolders, setBookmarkFolders] = useState<BookmarkFolder[]>([]);
  const [draftPosts, setDraftPosts] = useState<DraftPost[]>([]);
  const [communities, setCommunities] = useState<Community[]>([]);
  const [editingDraft, setEditingDraft] = useState<DraftPost | null>(null);
  const [openScheduleForDraft, setOpenScheduleForDraft] = useState(false);
  const [isDraftsModalOpen, setIsDraftsModalOpen] = useState(false);
  const [postManagerTab, setPostManagerTab] = useState<'activity' | 'scheduled' | 'draft'>('activity');
  const [savedContactNumbers, setSavedContactNumbers] = useState<string[]>([]);
  const [adCampaigns, setAdCampaigns] = useState<AdCampaign[]>([]);
  const [analyticsEvents, setAnalyticsEvents] = useState<AnalyticsEvent[]>([]);
  const recordedViewsRef = React.useRef<Set<string>>(new Set());

  // UI state (URL-synced for public SEO routes)
  const [activeTab, setActiveTabState] = useState<'feed' | 'explore' | 'groups' | 'messages' | 'bookmarks' | 'analytics' | 'business' | 'profile' | 'auth' | 'signin' | 'signup'>(() => {
    if (typeof window === 'undefined') return 'feed';
    const path = window.location.pathname.toLowerCase().replace(/\/+$/, '') || '/';
    if (path === '/explore') return 'explore';
    if (path === '/groups') return 'groups';
    if (path === '/signin') return 'signin';
    if (path === '/signup') return 'signup';
    return 'feed';
  });
  const setActiveTab = useCallback(
    (tab: 'feed' | 'explore' | 'groups' | 'messages' | 'bookmarks' | 'analytics' | 'business' | 'profile' | 'auth' | 'signin' | 'signup') => {
      setActiveTabState(tab);
      if (typeof window !== 'undefined') {
        const currentPath = window.location.pathname.toLowerCase();
        if (!currentPath.startsWith('/admin')) {
          const routeMap: Partial<Record<typeof tab, string>> = {
            feed: '/',
            explore: '/explore',
            groups: '/groups',
            signin: '/signin',
            signup: '/signup'
          };
          const targetPath = routeMap[tab];
          if (targetPath && window.location.pathname !== targetPath) {
            window.history.replaceState(null, '', targetPath);
          }
        }
      }
    },
    []
  );
  const [selectedCommunityId, setSelectedCommunityId] = useState<string | null>(null);
  const openCommunity = (communityId: string) => {
    setSelectedCommunityId(communityId);
    setActiveTab('groups');
  };
  const [feedFilter, setFeedFilter] = useState<'for-you' | 'following' | 'media'>('for-you');
  const [exploreFilter, setExploreFilter] = useState<'all' | 'media' | 'verified' | 'tags'>('all');
  const [searchQuery, setSearchQuery] = useState(() => {
    if (typeof window === 'undefined') return '';
    return new URLSearchParams(window.location.search).get('q') || '';
  });
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [viewingProfileUser, setViewingProfileUser] = useState<User | null>(null);
  const [isCreatePostModalOpen, setIsCreatePostModalOpen] = useState(false);
  const [activeStoryViewer, setActiveStoryViewer] = useState<{ userStory: UserStory; initialIndex?: number } | null>(null);
  const [activeCommentPost, setActiveCommentPost] = useState<Post | null>(null);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Auth modal state
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'signin' | 'signup'>('signin');

  const [theme, setTheme] = useState<'dark' | 'light'>('dark');

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [theme]);

  const toggleTheme = () => {
    setTheme(prev => {
      const next = prev === 'dark' ? 'light' : 'dark';
      void pulseDB.savePreferences({ theme: next });
      return next;
    });
  };

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(prev => prev === msg ? null : prev);
    }, 2800);
  }, []);

  const appendAnalyticsEvent = useCallback(
    (type: AnalyticsEventType, targetId: string, ownerId: string, viewerId?: string) => {
      const evt: AnalyticsEvent = {
        id: `evt_${type}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        type,
        targetId,
        ownerId,
        viewerId,
        timestampMs: Date.now()
      };
      setAnalyticsEvents(prev => [evt, ...prev]);
      void pulseDB.recordAnalyticsEvent(evt);
    },
    []
  );

  const getProfileVisits = useCallback(
    (userId: string) =>
      analyticsEvents.filter(e => e.type === 'profile_visit' && e.ownerId === userId).length,
    [analyticsEvents]
  );

  const lastVisitRef = React.useRef<{ key: string; at: number } | null>(null);
  const recordProfileVisit = useCallback(
    (userId: string) => {
      const key = `${currentUser?.id || 'guest'}_${userId}`;
      const now = Date.now();
      if (lastVisitRef.current && lastVisitRef.current.key === key && now - lastVisitRef.current.at < 2000) {
        return;
      }
      lastVisitRef.current = { key, at: now };
      appendAnalyticsEvent('profile_visit', userId, userId, currentUser?.id);
    },
    [appendAnalyticsEvent, currentUser?.id]
  );

  const recordPostView = useCallback(
    (postId: string, ownerId: string) => {
      const key = `post_${currentUser?.id || 'guest'}_${postId}`;
      if (recordedViewsRef.current.has(key)) return;
      recordedViewsRef.current.add(key);
      appendAnalyticsEvent('post_view', postId, ownerId, currentUser?.id);
    },
    [appendAnalyticsEvent, currentUser?.id]
  );

  const recordStoryView = useCallback(
    (slideId: string, ownerId: string) => {
      const key = `story_${currentUser?.id || 'guest'}_${slideId}`;
      if (recordedViewsRef.current.has(key)) return;
      recordedViewsRef.current.add(key);
      appendAnalyticsEvent('story_view', slideId, ownerId, currentUser?.id);
    },
    [appendAnalyticsEvent, currentUser?.id]
  );

  const saveAdCampaign = useCallback(async (campaign: AdCampaign) => {
    await pulseDB.saveAdCampaign(campaign);
    setAdCampaigns(prev => {
      const exists = prev.some(c => c.id === campaign.id);
      return exists ? prev.map(c => (c.id === campaign.id ? campaign : c)) : [campaign, ...prev];
    });
  }, []);

  const deleteAdCampaign = useCallback(async (campaignId: string) => {
    await pulseDB.deleteAdCampaign(campaignId);
    setAdCampaigns(prev => prev.filter(c => c.id !== campaignId));
  }, []);

  const recordAdImpression = useCallback(
    (campaignId: string) => {
      const key = `ad_imp_${currentUser?.id || 'guest'}_${campaignId}`;
      if (recordedViewsRef.current.has(key)) return;
      recordedViewsRef.current.add(key);
      setAdCampaigns(prev =>
        prev.map(c => {
          if (c.id !== campaignId) return c;
          const nextImpressions = c.impressions + 1;
          const updated: AdCampaign = {
            ...c,
            impressions: nextImpressions,
            spentUsd: Number((c.spentUsd + Math.min(c.dailyBudgetUsd, 0.25)).toFixed(2))
          };
          void pulseDB.saveAdCampaign(updated);
          appendAnalyticsEvent('ad_impression', campaignId, c.ownerId, currentUser?.id);
          return updated;
        })
      );
    },
    [appendAnalyticsEvent, currentUser?.id]
  );

  const recordAdClick = useCallback(
    (campaignId: string) => {
      setAdCampaigns(prev =>
        prev.map(c => {
          if (c.id !== campaignId) return c;
          const updated: AdCampaign = {
            ...c,
            clicks: c.clicks + 1,
            spentUsd: Number((c.spentUsd + Math.min(c.dailyBudgetUsd, 0.5)).toFixed(2))
          };
          void pulseDB.saveAdCampaign(updated);
          appendAnalyticsEvent('ad_click', campaignId, c.ownerId, currentUser?.id);
          return updated;
        })
      );
    },
    [appendAnalyticsEvent, currentUser?.id]
  );

  // Helper to purge expired story slides cleanly (strict 24h TTL)
  const pruneExpiredStories = useCallback(async (storyList: UserStory[]): Promise<UserStory[]> => {
    const now = Date.now();
    const activeViewerId = currentUserRef.current?.id || null;
    const activeStories: UserStory[] = [];

    for (const st of storyList) {
      const validSlides = st.slides.filter(slide => getSlideExpiresAtMs(slide) > now);
      if (validSlides.length === 0) {
        if (activeViewerId && st.user.id === activeViewerId) {
          await pulseDB.deleteStory(st.id).catch(() => undefined);
        }
      } else if (validSlides.length !== st.slides.length) {
        const updated = { ...st, slides: validSlides };
        if (activeViewerId && st.user.id === activeViewerId) {
          await pulseDB.saveStory(updated).catch(() => undefined);
        }
        activeStories.push(updated);
      } else {
        activeStories.push(st);
      }
    }
    return activeStories;
  }, []);

  const conversationsRef = React.useRef<Conversation[]>(conversations);
  useEffect(() => {
    conversationsRef.current = conversations;
  }, [conversations]);

  const allUsersRef = React.useRef<User[]>(allUsers);
  useEffect(() => {
    allUsersRef.current = allUsers;
  }, [allUsers]);

  const currentUserRef = React.useRef<User | null>(currentUser);
  useEffect(() => {
    currentUserRef.current = currentUser;
  }, [currentUser]);

  const publishingScheduleIdsRef = React.useRef<Set<string>>(new Set());

  const buildPublishedPostFromContent = useCallback((
    author: User,
    content: string,
    images?: string[],
    pollOptions?: { question: string; options: string[] },
    tags?: string[],
    communityId?: string
  ): Post => {
    const now = Date.now();
    const extractedTags = extractPostHashtags(content);
    const combinedTags = Array.from(new Set([...(tags || []), ...extractedTags]));

    return {
      id: `post_${now}_${Math.random().toString(36).slice(2, 6)}`,
      author,
      content,
      createdAt: 'Just now',
      images: images && images.length > 0 ? images : undefined,
      poll: pollOptions ? {
        id: `poll_${now}`,
        question: pollOptions.question,
        options: pollOptions.options.map((opt, idx) => ({
          id: `opt_${now}_${idx}`,
          text: opt,
          votes: 0,
          voters: []
        })),
        totalVotes: 0,
        expiresAt: '3 days left'
      } : undefined,
      likesCount: 0,
      commentsCount: 0,
      repostsCount: 0,
      bookmarksCount: 0,
      likedBy: [],
      repostedBy: [],
      bookmarkedBy: [],
      likedByCurrentUser: false,
      repostedByCurrentUser: false,
      bookmarkedByCurrentUser: false,
      tags: combinedTags.length > 0 ? combinedTags : undefined,
      communityId
    };
  }, []);

  const checkAndPublishDueScheduledPosts = useCallback(async (usersOverride?: User[]) => {
    const activeViewerId = currentUserRef.current?.id || null;
    if (!activeViewerId) return;

    const allDrafts = await pulseDB.getAllDraftPosts();
    const now = Date.now();
    const dueDrafts = allDrafts.filter(
      d =>
        d.authorId === activeViewerId &&
        d.status === 'scheduled' &&
        typeof d.scheduledForMs === 'number' &&
        d.scheduledForMs <= now
    );
    if (dueDrafts.length === 0) return;

    const users = usersOverride || (allUsersRef.current.length > 0 ? allUsersRef.current : await pulseDB.getAllUsers());
    const newlyPublishedPosts: Post[] = [];
    const publishedIds = new Set<string>();
    let publishedForViewerCount = 0;

    for (const draft of dueDrafts) {
      if (publishingScheduleIdsRef.current.has(draft.id)) continue;
      publishingScheduleIdsRef.current.add(draft.id);
      try {
        const author = users.find(u => u.id === draft.authorId) || draft.author;
        const newPost = buildPublishedPostFromContent(
          author,
          draft.content,
          draft.images,
          draft.poll,
          draft.tags,
          draft.communityId
        );
        await pulseDB.savePost(newPost);
        await pulseDB.deleteDraftPost(draft.id);
        publishedIds.add(draft.id);
        newlyPublishedPosts.push(hydratePostForUser(newPost, activeViewerId));
        if (activeViewerId && draft.authorId === activeViewerId) {
          publishedForViewerCount += 1;
        }
      } finally {
        publishingScheduleIdsRef.current.delete(draft.id);
      }
    }

    if (newlyPublishedPosts.length > 0) {
      setPosts(prev => [...newlyPublishedPosts, ...prev]);
      setDraftPosts(prev => prev.filter(d => !publishedIds.has(d.id)));
      if (publishedForViewerCount > 0) {
        showToast(
          publishedForViewerCount === 1
            ? 'Scheduled post published to your feed'
            : `${publishedForViewerCount} scheduled posts published`
        );
      }
    }
  }, [buildPublishedPostFromContent, showToast]);

  const syncConversationsForUser = useCallback(async (
    userId: string | null,
    usersOverride?: User[]
  ): Promise<Conversation[]> => {
    if (!userId) {
      setConversations([]);
      setActiveConversationId(null);
      return [];
    }

    const [loadedConvs, loadedUsers] = await Promise.all([
      pulseDB.getAllConversations(),
      usersOverride ? Promise.resolve(usersOverride) : pulseDB.getAllUsers()
    ]);

    // Group conversations belonging to this user by canonical participant pair to merge legacy split threads
    const pairGroups = new Map<string, Conversation[]>();
    for (const conv of loadedConvs) {
      const ids = resolveConversationParticipantIds(conv, loadedUsers);
      if (!ids.includes(userId)) continue;
      const otherId = ids.find(id => id !== userId);
      if (!otherId) continue;
      const pairKey = [userId, otherId].sort().join('::');
      const existingGroup = pairGroups.get(pairKey) || [];
      existingGroup.push(conv);
      pairGroups.set(pairKey, existingGroup);
    }

    const result: Conversation[] = [];
    for (const [, group] of pairGroups.entries()) {
      if (group.length === 1) {
        const res = hydrateConversationForUser(group[0], userId, loadedUsers);
        if (res) {
          if (res.needsSave) {
            await pulseDB.saveConversation(res.conv);
          }
          result.push(res.conv);
        }
      } else {
        // Merge duplicate legacy threads between the same two accounts
        const seenMsgIds = new Set<string>();
        const mergedMessages: DirectMessage[] = [];
        const allParticipantIds = new Set<string>();
        const allParticipantUsers: User[] = [];

        for (const g of group) {
          for (const pid of resolveConversationParticipantIds(g, loadedUsers)) {
            allParticipantIds.add(pid);
          }
          if (g.participant) allParticipantUsers.push(g.participant);
          if (g.participants) allParticipantUsers.push(...g.participants);
          for (const m of g.messages || []) {
            if (!seenMsgIds.has(m.id)) {
              seenMsgIds.add(m.id);
              mergedMessages.push(m);
            }
          }
        }

        mergedMessages.sort((a, b) => getMessageSortTime(a) - getMessageSortTime(b));
        const otherId = Array.from(allParticipantIds).find(id => id !== userId) || '';
        const canonicalId = otherId ? getCanonicalConversationId(userId, otherId) : group[0].id;
        const primary = group.find(g => g.id === canonicalId) || group[0];
        const lastMsg = mergedMessages[mergedMessages.length - 1];

        const mergedRaw: Conversation = {
          ...primary,
          id: canonicalId,
          participantIds: Array.from(allParticipantIds),
          participants: allParticipantUsers,
          messages: mergedMessages,
          lastMessage: formatLastMessagePreview(lastMsg, primary.lastMessage),
          lastTimestamp: lastMsg ? lastMsg.timestamp : primary.lastTimestamp
        };

        const res = hydrateConversationForUser(mergedRaw, userId, loadedUsers);
        if (res) {
          await pulseDB.saveConversation(res.conv);
          for (const g of group) {
            if (g.id !== res.conv.id) {
              await pulseDB.deleteConversation(g.id);
            }
          }
          result.push(res.conv);
        }
      }
    }

    result.sort((a, b) => {
      const lastA = a.messages[a.messages.length - 1];
      const lastB = b.messages[b.messages.length - 1];
      const timeA = lastA ? getMessageSortTime(lastA) : 0;
      const timeB = lastB ? getMessageSortTime(lastB) : 0;
      return timeB - timeA;
    });

    setConversations(result);
    return result;
  }, []);

  // Initialize data from real Database
  useEffect(() => {
    let active = true;
    const initData = async () => {
      const startedAt = Date.now();
      try {
        const [
          loadedUsers,
          loadedPosts,
          loadedStories,
          loadedComments,
          loadedAllDrafts,
          loadedCommunities,
          loadedAdCampaigns,
          loadedAnalyticsEvents,
          loadedPreferences
        ] = await Promise.all([
          pulseDB.getAllUsers(),
          pulseDB.getAllPosts(),
          pulseDB.getAllStories(),
          pulseDB.getAllComments(),
          pulseDB.getAllDraftPosts(),
          pulseDB.getAllCommunities(),
          pulseDB.getAllAdCampaigns(),
          pulseDB.getAllAnalyticsEvents(),
          pulseDB.getPreferences()
        ]);

        const now = Date.now();
        const validStories = loadedStories
          .map(st => ({
            ...st,
            slides: st.slides.filter(slide => getSlideExpiresAtMs(slide) > now)
          }))
          .filter(st => st.slides.length > 0);

        const activeUser = await pulseDB.getSessionUser();
        const uid = activeUser?.id || null;

        // Publish any scheduled posts belonging to the signed-in user whose scheduledForMs has passed
        const dueDrafts = uid
          ? loadedAllDrafts.filter(
              d =>
                d.authorId === uid &&
                d.status === 'scheduled' &&
                typeof d.scheduledForMs === 'number' &&
                d.scheduledForMs <= now
            )
          : [];
        const extraPublishedPosts: Post[] = [];
        const dueIds = new Set<string>();
        for (const draft of dueDrafts) {
          const author = loadedUsers.find(u => u.id === draft.authorId) || draft.author;
          const publishedPost = buildPublishedPostFromContent(
            author,
            draft.content,
            draft.images,
            draft.poll,
            draft.tags,
            draft.communityId
          );
          await pulseDB.savePost(publishedPost);
          await pulseDB.deleteDraftPost(draft.id);
          dueIds.add(draft.id);
          extraPublishedPosts.push(publishedPost);
        }

        const mergedPosts = [...extraPublishedPosts, ...loadedPosts];
        const hydratedPosts = mergedPosts.map(p => hydratePostForUser(p, uid));
        const hydratedComments: Record<string, Comment[]> = {};
        for (const [postId, list] of Object.entries(loadedComments)) {
          hydratedComments[postId] = list.map(c => hydrateCommentForUser(c, uid));
        }

        setAllUsers(loadedUsers);
        setPosts(hydratedPosts);
        setStories(validStories);
        setComments(hydratedComments);
        setCommunities(loadedCommunities);
        setAdCampaigns(loadedAdCampaigns);
        setAnalyticsEvents(loadedAnalyticsEvents);
        if (loadedPreferences.theme === 'dark' || loadedPreferences.theme === 'light') {
          setTheme(loadedPreferences.theme);
        }

        if (activeUser) {
          setCurrentUser(activeUser);
          setFollowingIds(activeUser.followingIds || []);
          const userContacts = loadedPreferences.savedContactsByUser?.[activeUser.id] || [];
          setSavedContactNumbers(userContacts);
          const userDrafts = loadedAllDrafts.filter(
            d => d.authorId === activeUser.id && !dueIds.has(d.id)
          );
          setDraftPosts(userDrafts);
          const [userNotifs, userFolders] = await Promise.all([
            pulseDB.getAllNotifications(activeUser.id),
            pulseDB.getBookmarkFolders(activeUser.id),
            syncConversationsForUser(activeUser.id, loadedUsers)
          ]);
          setNotifications(userNotifs);
          setBookmarkFolders(userFolders);
        } else {
          setConversations([]);
          setDraftPosts([]);
          setSavedContactNumbers([]);
        }
      } catch (err) {
        console.error('Failed to load from database:', err);
      } finally {
        const elapsed = Date.now() - startedAt;
        const minSplashMs = 550;
        const remaining = Math.max(0, minSplashMs - elapsed);
        window.setTimeout(() => {
          if (active) {
            setIsInitialLoading(false);
          }
        }, remaining);
      }
    };
    initData();
    return () => {
      active = false;
    };
  }, [pruneExpiredStories, syncConversationsForUser, buildPublishedPostFromContent]);

  // Periodically check and publish scheduled posts when their time arrives
  useEffect(() => {
    const runCheck = () => {
      checkAndPublishDueScheduledPosts();
    };

    const interval = setInterval(runCheck, 5000);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        runCheck();
      }
    };
    window.addEventListener('focus', runCheck);
    document.addEventListener('visibilitychange', handleVisibility);

    // Also set an exact timer for the soonest upcoming scheduled post for the current user
    let exactTimeout: ReturnType<typeof setTimeout> | undefined;
    const upcomingTimes = draftPosts
      .filter(d => d.status === 'scheduled' && typeof d.scheduledForMs === 'number')
      .map(d => d.scheduledForMs as number);
    if (upcomingTimes.length > 0) {
      const nextMs = Math.min(...upcomingTimes);
      const delay = Math.max(250, nextMs - Date.now() + 150);
      if (delay <= 2147483647) {
        exactTimeout = setTimeout(runCheck, delay);
      }
    }

    return () => {
      clearInterval(interval);
      if (exactTimeout) clearTimeout(exactTimeout);
      window.removeEventListener('focus', runCheck);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [checkAndPublishDueScheduledPosts, draftPosts]);

  const storiesRef = React.useRef<UserStory[]>(stories);
  useEffect(() => {
    storiesRef.current = stories;
  }, [stories]);

  // Periodically expire timed stories and also check when tab becomes active/focused
  useEffect(() => {
    const checkAndPrune = async () => {
      const current = storiesRef.current;
      if (current.length === 0) return;
      const now = Date.now();
      const hasExpired = current.some(
        st => st.slides.length === 0 || st.slides.some(s => getSlideExpiresAtMs(s) <= now)
      );
      if (!hasExpired) return;
      const cleaned = await pruneExpiredStories(current);
      setStories(cleaned);
      setActiveStoryViewer(prev => {
        if (!prev) return null;
        const updated = cleaned.find(s => s.id === prev.userStory.id);
        return updated ? { ...prev, userStory: updated } : null;
      });
    };

    const interval = setInterval(checkAndPrune, 10000);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        checkAndPrune();
      }
    };
    window.addEventListener('focus', checkAndPrune);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', checkAndPrune);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [pruneExpiredStories]);

  const openAuthModal = (mode: 'signin' | 'signup' = 'signin') => {
    setAuthModalMode(mode);
    setAuthModalOpen(true);
  };

  const closeAuthModal = () => {
    setAuthModalOpen(false);
  };

  const requireAuth = (callback: () => void) => {
    if (!currentUser) {
      openAuthModal('signin');
      showToast('Please sign in or create an account to continue');
    } else {
      callback();
    }
  };

  const syncInteractionsForUser = useCallback((userId: string | null) => {
    setPosts(prev => prev.map(p => hydratePostForUser(p, userId)));
    setComments(prev => {
      const next: Record<string, Comment[]> = {};
      for (const [pid, list] of Object.entries(prev)) {
        next[pid] = list.map(c => hydrateCommentForUser(c, userId));
      }
      return next;
    });
  }, []);

  // Auth: Sign In (backed by local database)
  const signIn = async (identifier: string, password?: string): Promise<{ success: boolean; error?: string }> => {
    try {
      const user = await pulseDB.signIn(identifier, password || '');
      const freshUsers = await pulseDB.getAllUsers();
      setAllUsers(freshUsers);
      setCurrentUser(user);
      currentUserRef.current = user;
      setFollowingIds(user.followingIds || []);
      setActiveConversationId(null);
      setEditingDraft(null);
      setOpenScheduleForDraft(false);
      setIsDraftsModalOpen(false);
      syncInteractionsForUser(user.id);
      const [userNotifs, userFolders, userDrafts, prefs] = await Promise.all([
        pulseDB.getAllNotifications(user.id),
        pulseDB.getBookmarkFolders(user.id),
        pulseDB.getDraftPostsByAuthor(user.id),
        pulseDB.getPreferences(),
        syncConversationsForUser(user.id, freshUsers)
      ]);
      setNotifications(userNotifs);
      setBookmarkFolders(userFolders);
      setDraftPosts(userDrafts);
      setSavedContactNumbers(prefs.savedContactsByUser?.[user.id] || []);
      await checkAndPublishDueScheduledPosts(freshUsers);
      return { success: true };
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Error signing in';
      return { success: false, error: msg };
    }
  };

  // Auth: Reset Account Password (backed by local database)
  const resetAccountPassword = async (
    identifier: string,
    newPassword: string
  ): Promise<{ success: boolean; error?: string }> => {
    try {
      const updatedUser = await pulseDB.resetPassword(identifier, newPassword);
      const nextUsers = allUsersRef.current.map(u => u.id === updatedUser.id ? updatedUser : u);
      setAllUsers(nextUsers);
      setCurrentUser(updatedUser);
      currentUserRef.current = updatedUser;
      setFollowingIds(updatedUser.followingIds || []);
      setActiveConversationId(null);
      setEditingDraft(null);
      setOpenScheduleForDraft(false);
      setIsDraftsModalOpen(false);
      syncInteractionsForUser(updatedUser.id);
      const [userNotifs, userFolders, userDrafts] = await Promise.all([
        pulseDB.getAllNotifications(updatedUser.id),
        pulseDB.getBookmarkFolders(updatedUser.id),
        pulseDB.getDraftPostsByAuthor(updatedUser.id),
        syncConversationsForUser(updatedUser.id, nextUsers)
      ]);
      setNotifications(userNotifs);
      setBookmarkFolders(userFolders);
      setDraftPosts(userDrafts);
      await checkAndPublishDueScheduledPosts(nextUsers);
      return { success: true };
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Failed to update password.';
      return { success: false, error: msg };
    }
  };

  // Auth: Sign Up (backed by local database)
  const signUp = async (data: {
    name: string;
    handle: string;
    email: string;
    password: string;
    bio?: string;
    avatar?: string;
    phoneNumber?: string;
    location?: string;
  }): Promise<{ success: boolean; error?: string }> => {
    try {
      const newUser = await pulseDB.signUp(data);
      const nextUsers = [...allUsersRef.current.filter(u => u.id !== newUser.id), newUser];
      setAllUsers(nextUsers);
      setCurrentUser(newUser);
      currentUserRef.current = newUser;
      setFollowingIds([]);
      setActiveConversationId(null);
      setEditingDraft(null);
      setOpenScheduleForDraft(false);
      setIsDraftsModalOpen(false);
      syncInteractionsForUser(newUser.id);
      setNotifications([]);
      setBookmarkFolders([]);
      setDraftPosts([]);
      await syncConversationsForUser(newUser.id, nextUsers);
      return { success: true };
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Error creating account';
      return { success: false, error: msg };
    }
  };

  // Auth: Sign Out
  const signOut = async () => {
    await pulseDB.signOut();
    setCurrentUser(null);
    currentUserRef.current = null;
    setFollowingIds([]);
    setActiveConversationId(null);
    setConversations([]);
    setEditingDraft(null);
    setOpenScheduleForDraft(false);
    setIsDraftsModalOpen(false);
    setDraftPosts([]);
    syncInteractionsForUser(null);
    setNotifications([]);
    setBookmarkFolders([]);
    setSavedContactNumbers([]);
    showToast('Signed out of Loopora');
  };

  const updateCurrentUserProfile = async (
    updated: Partial<User>,
    options?: { silent?: boolean }
  ) => {
    if (!currentUser) return;
    const fullUser = (await pulseDB.getUserById(currentUser.id)) || (currentUser as UserAccount);

    const merged: UserAccount = { ...fullUser, ...updated };
    await pulseDB.saveUser(merged);

    setCurrentUser(merged);
    setAllUsers(prev => prev.map(u => u.id === merged.id ? merged : u));
    setViewingProfileUser(prev => (prev && prev.id === merged.id ? merged : prev));

    // Propagate updated user info to posts, comments, stories, and conversations
    setPosts(prev => prev.map(p => {
      if (p.author.id === merged.id) {
        const nextPost = { ...p, author: { ...p.author, ...updated } };
        pulseDB.savePost(nextPost);
        return nextPost;
      }
      return p;
    }));

    setComments(prev => {
      const next: Record<string, Comment[]> = {};
      for (const [postId, list] of Object.entries(prev)) {
        next[postId] = list.map(c => {
          if (c.author.id === merged.id) {
            const nextComment = { ...c, author: { ...c.author, ...updated } };
            pulseDB.saveComment(nextComment);
            return nextComment;
          }
          return c;
        });
      }
      return next;
    });

    setStories(prev => prev.map(s => {
      if (s.user.id === merged.id) {
        const nextStory = { ...s, user: { ...s.user, ...updated } };
        pulseDB.saveStory(nextStory);
        return nextStory;
      }
      return s;
    }));

    setDraftPosts(prev => prev.map(d => {
      if (d.authorId === merged.id) {
        const nextDraft = { ...d, author: { ...d.author, ...updated } };
        pulseDB.saveDraftPost(nextDraft);
        return nextDraft;
      }
      return d;
    }));

    setConversations(prev => prev.map(c => {
      const updatedParticipants = c.participants?.map(p =>
        p.id === merged.id ? { ...p, ...updated } : p
      );
      const updatedParticipant =
        c.participant.id === merged.id ? { ...c.participant, ...updated } : c.participant;
      if (c.participant.id === merged.id || c.participants?.some(p => p.id === merged.id)) {
        const nextConv = {
          ...c,
          participant: updatedParticipant,
          participants: updatedParticipants
        };
        pulseDB.saveConversation(nextConv);
        return nextConv;
      }
      return c;
    }));

    if (!options?.silent) {
      showToast('Profile updated');
    }
  };

  const setAccountVerification = async (verified: boolean, category?: string) => {
    if (!currentUser) {
      openAuthModal('signin');
      return;
    }
    if (verified && !currentUser.isVerified) {
      if (currentUser.followersCount <= VERIFICATION_FOLLOWER_THRESHOLD) {
        showToast('Verification requires over 10,000 followers');
        return;
      }
      if (currentUser.verificationApplication?.status !== 'approved') {
        showToast('Submit a verification application for review first');
        return;
      }
    }
    const nowLabel = new Date().toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
    await updateCurrentUserProfile(
      {
        isVerified: verified,
        verifiedCategory: verified ? (category?.trim() || 'Creator') : undefined,
        verifiedAt: verified ? nowLabel : undefined
      },
      { silent: true }
    );
    showToast(verified ? 'Badge updated!' : 'Verification removed');
  };

  const submitVerificationApplication = async (params: {
    category: string;
    reason: string;
    websiteOrProof?: string;
  }): Promise<{ success: boolean; error?: string }> => {
    if (!currentUser) {
      openAuthModal('signin');
      return { success: false, error: 'Please sign in first.' };
    }
    if (currentUser.isVerified) {
      return { success: false, error: 'Your account is already verified.' };
    }
    if (currentUser.followersCount <= VERIFICATION_FOLLOWER_THRESHOLD) {
      const msg = 'Over 10,000 followers are required before you can apply for verification.';
      showToast(msg);
      return { success: false, error: msg };
    }
    const cleanReason = params.reason.trim();
    if (cleanReason.length < 10) {
      return {
        success: false,
        error: 'Please provide a brief description (at least 10 characters) explaining why your account should be verified.'
      };
    }

    const nowLabel = new Date().toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });

    await updateCurrentUserProfile(
      {
        verificationApplication: {
          status: 'pending',
          category: params.category.trim() || 'Creator',
          reason: cleanReason,
          websiteOrProof: params.websiteOrProof?.trim() || undefined,
          submittedAt: nowLabel,
          submittedAtMs: Date.now()
        }
      },
      { silent: true }
    );

    showToast('Verification application submitted');
    return { success: true };
  };

  const withdrawVerificationApplication = async () => {
    if (!currentUser) {
      openAuthModal('signin');
      return;
    }
    await updateCurrentUserProfile(
      {
        verificationApplication: undefined
      },
      { silent: true }
    );
    showToast('Verification application withdrawn');
  };

  const toggleFollowUser = async (targetUserId: string) => {
    requireAuth(async () => {
      if (!currentUser || targetUserId === currentUser.id) return;
      const isFollowing = followingIds.includes(targetUserId);
      const nextFollows = isFollowing
        ? followingIds.filter(id => id !== targetUserId)
        : Array.from(new Set([...followingIds, targetUserId]));

      setFollowingIds(nextFollows);
      showToast(isFollowing ? 'Unfollowed user' : 'Following user');

      const fullMe = await pulseDB.getUserById(currentUser.id);
      if (fullMe) {
        const updatedMe: UserAccount = {
          ...fullMe,
          followingIds: nextFollows,
          followingCount: nextFollows.length
        };
        await pulseDB.saveUser(updatedMe);
        setCurrentUser(updatedMe);
        setAllUsers(prev => prev.map(u => u.id === updatedMe.id ? updatedMe : u));
        setViewingProfileUser(prev => (prev && prev.id === updatedMe.id ? updatedMe : prev));
      }

      const target = (await pulseDB.getUserById(targetUserId)) || allUsers.find(u => u.id === targetUserId);
      if (target) {
        const updatedTarget = {
          ...target,
          followersCount: isFollowing ? Math.max(0, target.followersCount - 1) : target.followersCount + 1
        };
        await pulseDB.saveUser(updatedTarget as UserAccount);
        setAllUsers(prev => prev.map(u => u.id === targetUserId ? updatedTarget : u));
        setViewingProfileUser(prev => (prev && prev.id === targetUserId ? updatedTarget : prev));
        if (!isFollowing) {
          appendAnalyticsEvent('follow', targetUserId, targetUserId, currentUser.id);
        }
      }
    });
  };

  const addContactNumbers = useCallback((numbers: string[]) => {
    const cleaned = numbers.map(n => n.trim()).filter(Boolean);
    if (cleaned.length === 0) return;
    setSavedContactNumbers(prev => {
      const next = Array.from(new Set([...prev, ...cleaned]));
      if (currentUser?.id) {
        void pulseDB.savePreferences({
          savedContactsByUser: { [currentUser.id]: next }
        });
      }
      return next;
    });
  }, [currentUser?.id]);

  const removeContactNumber = useCallback((num: string) => {
    setSavedContactNumbers(prev => {
      const next = prev.filter(item => item !== num);
      if (currentUser?.id) {
        void pulseDB.savePreferences({
          savedContactsByUser: { [currentUser.id]: next }
        });
      }
      return next;
    });
  }, [currentUser?.id]);

  // Create Post
  const createPost = async (
    content: string,
    images?: string[],
    pollOptions?: { question: string; options: string[] },
    tags?: string[],
    sourceDraftId?: string,
    communityId?: string
  ) => {
    if (!currentUser) {
      openAuthModal('signin');
      return;
    }

    const boundedContent = content.slice(0, POST_MAX_CHARS);
    const boundedPoll = pollOptions
      ? {
          question: pollOptions.question.slice(0, POLL_QUESTION_MAX_CHARS),
          options: pollOptions.options.map(o => o.slice(0, POLL_OPTION_MAX_CHARS))
        }
      : undefined;

    const newPost = buildPublishedPostFromContent(
      currentUser,
      boundedContent,
      images,
      boundedPoll,
      tags,
      communityId
    );

    await pulseDB.savePost(newPost);
    setPosts(prev => [newPost, ...prev]);

    if (sourceDraftId) {
      await pulseDB.deleteDraftPost(sourceDraftId);
      setDraftPosts(prev => prev.filter(d => d.id !== sourceDraftId));
      setEditingDraft(prev => (prev?.id === sourceDraftId ? null : prev));
    }

    showToast(communityId ? 'Posted to group' : 'Post published to the feed');
  };

  const createCommunity = async (params: {
    name: string;
    description: string;
    category: string;
    tag: string;
    icon?: string;
    banner?: string;
  }): Promise<Community | null> => {
    if (!currentUser) {
      openAuthModal('signin');
      return null;
    }
    const cleanName = params.name.trim();
    const cleanDesc = params.description.trim();
    const cleanTag = params.tag.trim().replace(/^#/, '').replace(/[^a-zA-Z0-9_]/g, '') || cleanName.replace(/[^a-zA-Z0-9]/g, '');
    if (!cleanName) return null;

    const moderation = checkGroupModeration({
      name: cleanName,
      tag: cleanTag,
      description: cleanDesc
    });
    if (!moderation.isClean) {
      showToast(moderation.firstError || 'Group content contains restricted language.');
      return null;
    }

    const safeName = censorText(cleanName);
    const safeDesc = censorText(cleanDesc);
    const now = Date.now();
    const slug = safeName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || `group-${now}`;

    const community: Community = {
      id: `comm_${now}_${Math.random().toString(36).slice(2, 6)}`,
      name: safeName,
      slug,
      description: safeDesc || `A group space for ${safeName}.`,
      category: params.category.trim() || 'Groups',
      tag: cleanTag,
      icon: params.icon || 'compass',
      banner: params.banner || 'emerald-slate',
      creatorId: currentUser.id,
      memberIds: [currentUser.id],
      createdAtMs: now
    };

    await pulseDB.saveCommunity(community);
    setCommunities(prev => [community, ...prev]);
    showToast(`Created ${community.name}`);
    return community;
  };

  const updateCommunity = async (
    communityId: string,
    updates: { name?: string; description?: string; category?: string; icon?: string; banner?: string }
  ) => {
    if (!currentUser) return;
    const target = communities.find(c => c.id === communityId);
    if (!target || target.creatorId !== currentUser.id) return;

    const nextName = updates.name !== undefined ? updates.name.trim() || target.name : target.name;
    const nextDesc = updates.description !== undefined ? updates.description.trim() || target.description : target.description;

    const moderation = checkGroupModeration({
      name: nextName,
      description: nextDesc
    });
    if (!moderation.isClean) {
      showToast(moderation.firstError || 'Group content contains restricted language.');
      return;
    }

    const updated: Community = {
      ...target,
      name: censorText(nextName),
      description: censorText(nextDesc),
      category: updates.category !== undefined ? updates.category.trim() || target.category : target.category,
      icon: updates.icon !== undefined ? updates.icon : target.icon,
      banner: updates.banner !== undefined ? updates.banner : target.banner
    };

    setCommunities(prev => prev.map(c => (c.id === communityId ? updated : c)));
    await pulseDB.saveCommunity(updated);
    showToast('Group appearance updated');
  };

  const toggleJoinCommunity = async (communityId: string) => {
    requireAuth(async () => {
      if (!currentUser) return;
      const target = communities.find(c => c.id === communityId);
      if (!target) return;

      const isMember = target.memberIds.includes(currentUser.id);
      const nextMemberIds = isMember
        ? target.memberIds.filter(id => id !== currentUser.id)
        : Array.from(new Set([...target.memberIds, currentUser.id]));

      const updated: Community = { ...target, memberIds: nextMemberIds };
      setCommunities(prev => prev.map(c => (c.id === communityId ? updated : c)));
      await pulseDB.saveCommunity(updated);
      showToast(isMember ? `Left ${target.name}` : `Joined ${target.name}`);
    });
  };

  const deleteCommunity = async (communityId: string) => {
    if (!currentUser) return;
    const target = communities.find(c => c.id === communityId);
    if (!target || target.creatorId !== currentUser.id) return;
    await pulseDB.deleteCommunity(communityId);
    setCommunities(prev => prev.filter(c => c.id !== communityId));
    showToast('Group removed');
  };

  const saveDraftPost = async (params: {
    id?: string;
    content: string;
    images?: string[];
    poll?: DraftPollData;
    tags?: string[];
    communityId?: string;
    status: DraftPostStatus;
    scheduledForMs?: number;
  }): Promise<DraftPost | null> => {
    if (!currentUser) {
      openAuthModal('signin');
      return null;
    }

    const boundedContent = params.content.slice(0, POST_MAX_CHARS);
    const boundedPoll = params.poll
      ? {
          question: params.poll.question.slice(0, POLL_QUESTION_MAX_CHARS),
          options: params.poll.options.map(o => o.slice(0, POLL_OPTION_MAX_CHARS))
        }
      : undefined;

    const now = Date.now();
    const existing = params.id ? draftPosts.find(d => d.id === params.id) : undefined;
    const extractedTags = extractPostHashtags(boundedContent);
    const combinedTags = Array.from(new Set([...(params.tags || []), ...extractedTags]));

    const draft: DraftPost = {
      id: existing?.id || `draft_${now}_${Math.random().toString(36).slice(2, 6)}`,
      authorId: currentUser.id,
      author: currentUser,
      status: params.status,
      content: boundedContent,
      images: params.images && params.images.length > 0 ? params.images : undefined,
      poll: boundedPoll,
      tags: combinedTags.length > 0 ? combinedTags : undefined,
      communityId: params.communityId ?? existing?.communityId,
      scheduledForMs: params.status === 'scheduled' ? params.scheduledForMs : undefined,
      createdAtMs: existing?.createdAtMs || now,
      updatedAtMs: now
    };

    await pulseDB.saveDraftPost(draft);
    setDraftPosts(prev => [draft, ...prev.filter(d => d.id !== draft.id)]);

    if (params.status === 'scheduled' && params.scheduledForMs) {
      const formatted = new Date(params.scheduledForMs).toLocaleString([], {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit'
      });
      showToast(existing ? `Rescheduled for ${formatted}` : `Post scheduled for ${formatted}`);
    } else {
      showToast(existing ? 'Draft updated' : 'Saved to drafts');
    }

    return draft;
  };

  const publishDraftNow = async (draftId: string) => {
    if (!currentUser) {
      openAuthModal('signin');
      return;
    }
    const target = draftPosts.find(d => d.id === draftId);
    if (!target) return;

    const newPost = buildPublishedPostFromContent(
      currentUser,
      target.content,
      target.images,
      target.poll,
      target.tags,
      target.communityId
    );

    await pulseDB.savePost(newPost);
    await pulseDB.deleteDraftPost(draftId);
    setPosts(prev => [newPost, ...prev]);
    setDraftPosts(prev => prev.filter(d => d.id !== draftId));
    setEditingDraft(prev => (prev?.id === draftId ? null : prev));
    showToast('Post published to the feed');
  };

  const moveScheduledToDraft = async (draftId: string) => {
    if (!currentUser) return;
    const target = draftPosts.find(d => d.id === draftId);
    if (!target) return;

    const updated: DraftPost = {
      ...target,
      status: 'draft',
      scheduledForMs: undefined,
      updatedAtMs: Date.now()
    };

    await pulseDB.saveDraftPost(updated);
    setDraftPosts(prev => [updated, ...prev.filter(d => d.id !== draftId)]);
    showToast('Moved to drafts');
  };

  const deleteDraftPost = async (draftId: string) => {
    await pulseDB.deleteDraftPost(draftId);
    setDraftPosts(prev => prev.filter(d => d.id !== draftId));
    setEditingDraft(prev => (prev?.id === draftId ? null : prev));
    showToast('Removed from drafts & queue');
  };

  const openComposerWithDraft = (draft: DraftPost, options?: { openSchedule?: boolean }) => {
    setIsDraftsModalOpen(false);
    setEditingDraft(draft);
    setOpenScheduleForDraft(!!options?.openSchedule || draft.status === 'scheduled');
    setIsCreatePostModalOpen(true);
  };

  const toggleLikePost = async (postId: string) => {
    requireAuth(async () => {
      if (!currentUser) return;
      const target = posts.find(p => p.id === postId);
      if (!target) return;

      const existingLikedBy = target.likedBy || [];
      const alreadyLiked = target.likedByCurrentUser ?? existingLikedBy.includes(currentUser.id);
      const nextLikedBy = alreadyLiked
        ? existingLikedBy.filter(id => id !== currentUser.id)
        : Array.from(new Set([...existingLikedBy, currentUser.id]));

      const updatedPost: Post = {
        ...target,
        likedBy: nextLikedBy,
        likedByCurrentUser: !alreadyLiked,
        likesCount: !alreadyLiked ? target.likesCount + 1 : Math.max(0, target.likesCount - 1)
      };

      setPosts(prev => prev.map(p => (p.id === postId ? updatedPost : p)));
      await pulseDB.savePost(updatedPost);

      if (!alreadyLiked && target.author.id !== currentUser.id) {
        await pulseDB.saveNotification({
          id: `notif_like_${Date.now()}`,
          type: 'like',
          actor: currentUser,
          postId: target.id,
          postSnippet: target.content.slice(0, 80),
          createdAt: 'Just now',
          isRead: false,
          recipientId: target.author.id
        });
      }
    });
  };

  const toggleRepost = async (postId: string) => {
    requireAuth(async () => {
      if (!currentUser) return;
      const target = posts.find(p => p.id === postId);
      if (!target) return;

      const existingRepostedBy = target.repostedBy || [];
      const alreadyReposted = target.repostedByCurrentUser ?? existingRepostedBy.includes(currentUser.id);
      const nextRepostedBy = alreadyReposted
        ? existingRepostedBy.filter(id => id !== currentUser.id)
        : Array.from(new Set([...existingRepostedBy, currentUser.id]));

      const updatedPost: Post = {
        ...target,
        repostedBy: nextRepostedBy,
        repostedByCurrentUser: !alreadyReposted,
        repostsCount: !alreadyReposted ? target.repostsCount + 1 : Math.max(0, target.repostsCount - 1)
      };

      setPosts(prev => prev.map(p => (p.id === postId ? updatedPost : p)));
      await pulseDB.savePost(updatedPost);
      showToast(!alreadyReposted ? 'Reposted to your feed' : 'Repost removed');

      if (!alreadyReposted && target.author.id !== currentUser.id) {
        await pulseDB.saveNotification({
          id: `notif_repost_${Date.now()}`,
          type: 'repost',
          actor: currentUser,
          postId: target.id,
          postSnippet: target.content.slice(0, 80),
          createdAt: 'Just now',
          isRead: false,
          recipientId: target.author.id
        });
      }
    });
  };

  const toggleBookmark = async (postId: string) => {
    requireAuth(async () => {
      if (!currentUser) return;
      const target = posts.find(p => p.id === postId);
      if (!target) return;

      const existingBookmarkedBy = target.bookmarkedBy || [];
      const alreadyBookmarked = target.bookmarkedByCurrentUser ?? existingBookmarkedBy.includes(currentUser.id);
      const nextBookmarkedBy = alreadyBookmarked
        ? existingBookmarkedBy.filter(id => id !== currentUser.id)
        : Array.from(new Set([...existingBookmarkedBy, currentUser.id]));

      const updatedPost: Post = {
        ...target,
        bookmarkedBy: nextBookmarkedBy,
        bookmarkedByCurrentUser: !alreadyBookmarked,
        bookmarksCount: !alreadyBookmarked ? target.bookmarksCount + 1 : Math.max(0, target.bookmarksCount - 1)
      };

      setPosts(prev => prev.map(p => (p.id === postId ? updatedPost : p)));
      await pulseDB.savePost(updatedPost);

      if (alreadyBookmarked) {
        const affected = bookmarkFolders.filter(f => f.postIds.includes(postId));
        if (affected.length > 0) {
          const updatedFolders = bookmarkFolders.map(f =>
            f.postIds.includes(postId)
              ? { ...f, postIds: f.postIds.filter(id => id !== postId) }
              : f
          );
          setBookmarkFolders(updatedFolders);
          await Promise.all(
            updatedFolders
              .filter(f => affected.some(a => a.id === f.id))
              .map(f => pulseDB.saveBookmarkFolder(f))
          );
        }
      }

      showToast(!alreadyBookmarked ? 'Saved to bookmarks' : 'Removed from bookmarks');
    });
  };

  const createBookmarkFolder = async (name: string, initialPostId?: string): Promise<BookmarkFolder | null> => {
    if (!currentUser) {
      openAuthModal('signin');
      showToast('Please sign in to create folders');
      return null;
    }
    const trimmed = name.trim();
    if (!trimmed) {
      showToast('Enter a folder name');
      return null;
    }
    const duplicate = bookmarkFolders.some(
      f => f.name.trim().toLowerCase() === trimmed.toLowerCase()
    );
    if (duplicate) {
      showToast('A folder with that name already exists');
      return null;
    }

    const newFolder: BookmarkFolder = {
      id: `folder_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      userId: currentUser.id,
      name: trimmed,
      postIds: initialPostId ? [initialPostId] : [],
      createdAtMs: Date.now()
    };

    await pulseDB.saveBookmarkFolder(newFolder);
    setBookmarkFolders(prev => [...prev, newFolder]);
    showToast(`Created folder "${trimmed}"`);
    return newFolder;
  };

  const renameBookmarkFolder = async (folderId: string, newName: string): Promise<boolean> => {
    const trimmed = newName.trim();
    if (!trimmed) {
      showToast('Folder name cannot be empty');
      return false;
    }
    const duplicate = bookmarkFolders.some(
      f => f.id !== folderId && f.name.trim().toLowerCase() === trimmed.toLowerCase()
    );
    if (duplicate) {
      showToast('Another folder already has that name');
      return false;
    }
    const target = bookmarkFolders.find(f => f.id === folderId);
    if (!target) return false;

    const updated: BookmarkFolder = { ...target, name: trimmed };
    await pulseDB.saveBookmarkFolder(updated);
    setBookmarkFolders(prev => prev.map(f => (f.id === folderId ? updated : f)));
    showToast(`Renamed folder to "${trimmed}"`);
    return true;
  };

  const deleteBookmarkFolder = async (folderId: string) => {
    await pulseDB.deleteBookmarkFolder(folderId);
    setBookmarkFolders(prev => prev.filter(f => f.id !== folderId));
    showToast('Folder deleted');
  };

  const togglePostInBookmarkFolder = async (folderId: string, postId: string) => {
    const target = bookmarkFolders.find(f => f.id === folderId);
    if (!target) return;

    const exists = target.postIds.includes(postId);
    const updated: BookmarkFolder = {
      ...target,
      postIds: exists
        ? target.postIds.filter(id => id !== postId)
        : [...target.postIds, postId]
    };

    await pulseDB.saveBookmarkFolder(updated);
    setBookmarkFolders(prev => prev.map(f => (f.id === folderId ? updated : f)));
    showToast(exists ? `Removed from "${target.name}"` : `Added to "${target.name}"`);
  };

  const setBookmarkFolderPosts = async (folderId: string, postIds: string[]) => {
    const target = bookmarkFolders.find(f => f.id === folderId);
    if (!target) return;

    const uniqueIds = Array.from(new Set(postIds));
    const updated: BookmarkFolder = {
      ...target,
      postIds: uniqueIds
    };

    await pulseDB.saveBookmarkFolder(updated);
    setBookmarkFolders(prev => prev.map(f => (f.id === folderId ? updated : f)));
    showToast(`Updated "${target.name}"`);
  };

  const votePoll = async (postId: string, optionId: string) => {
    requireAuth(async () => {
      if (!currentUser) return;
      const target = posts.find(p => p.id === postId);
      if (!target || !target.poll) return;

      const hasVoted = target.poll.options.some(opt => opt.voters.includes(currentUser.id));
      if (hasVoted) return;

      const updatedOptions = target.poll.options.map(opt => {
        if (opt.id === optionId) {
          return {
            ...opt,
            votes: opt.votes + 1,
            voters: [...opt.voters, currentUser.id]
          };
        }
        return opt;
      });

      const updatedPost: Post = {
        ...target,
        poll: {
          ...target.poll,
          options: updatedOptions,
          totalVotes: target.poll.totalVotes + 1
        }
      };

      setPosts(prev => prev.map(p => (p.id === postId ? updatedPost : p)));
      await pulseDB.savePost(updatedPost);
      showToast('Vote recorded');
    });
  };

  const deletePost = async (postId: string) => {
    await pulseDB.deletePost(postId);
    setPosts(prev => prev.filter(p => p.id !== postId));
    setComments(prev => {
      const next = { ...prev };
      delete next[postId];
      return next;
    });
    const affectedFolders = bookmarkFolders.filter(f => f.postIds.includes(postId));
    if (affectedFolders.length > 0) {
      const nextFolders = bookmarkFolders.map(f =>
        f.postIds.includes(postId)
          ? { ...f, postIds: f.postIds.filter(id => id !== postId) }
          : f
      );
      setBookmarkFolders(nextFolders);
      await Promise.all(
        nextFolders
          .filter(f => affectedFolders.some(a => a.id === f.id))
          .map(f => pulseDB.saveBookmarkFolder(f))
      );
    }
    showToast('Post deleted');
  };

  const addComment = async (postId: string, content: string) => {
    requireAuth(async () => {
      if (!currentUser) return;
      const now = Date.now();
      const newComment: Comment = {
        id: `c_${now}`,
        postId,
        author: currentUser,
        content,
        createdAt: 'Just now',
        createdAtMs: now,
        likesCount: 0,
        likedBy: [],
        likedByCurrentUser: false
      };

      await pulseDB.saveComment(newComment);

      setComments(prev => ({
        ...prev,
        [postId]: [...(prev[postId] || []), newComment]
      }));

      const target = posts.find(p => p.id === postId);
      if (target) {
        const updatedPost: Post = { ...target, commentsCount: target.commentsCount + 1 };
        setPosts(prev => prev.map(p => (p.id === postId ? updatedPost : p)));
        setActiveCommentPost(prev => (prev && prev.id === postId ? updatedPost : prev));
        await pulseDB.savePost(updatedPost);

        if (target.author.id !== currentUser.id) {
          await pulseDB.saveNotification({
            id: `notif_comment_${now}`,
            type: 'comment',
            actor: currentUser,
            postId: target.id,
            postSnippet: content.slice(0, 80),
            createdAt: 'Just now',
            isRead: false,
            recipientId: target.author.id
          });
        }
      }

      showToast('Reply published');
    });
  };

  const toggleLikeComment = async (postId: string, commentId: string) => {
    requireAuth(async () => {
      if (!currentUser) return;
      const list = comments[postId] || [];
      const target = list.find(c => c.id === commentId);
      if (!target) return;

      const existingLikedBy = target.likedBy || [];
      const alreadyLiked = target.likedByCurrentUser ?? existingLikedBy.includes(currentUser.id);
      const nextLikedBy = alreadyLiked
        ? existingLikedBy.filter(id => id !== currentUser.id)
        : Array.from(new Set([...existingLikedBy, currentUser.id]));

      const updatedComment: Comment = {
        ...target,
        likedBy: nextLikedBy,
        likedByCurrentUser: !alreadyLiked,
        likesCount: !alreadyLiked ? target.likesCount + 1 : Math.max(0, target.likesCount - 1)
      };

      setComments(prev => ({
        ...prev,
        [postId]: (prev[postId] || []).map(c => (c.id === commentId ? updatedComment : c))
      }));
      await pulseDB.saveComment(updatedComment);
    });
  };

  const markStorySeen = async (storyId: string) => {
    const target = stories.find(s => s.id === storyId);
    if (!target) return;
    const existingSeenBy = target.seenBy || [];
    const nextSeenBy = currentUser
      ? Array.from(new Set([...existingSeenBy, currentUser.id]))
      : existingSeenBy;
    const updated: UserStory = {
      ...target,
      hasUnseen: false,
      seenBy: nextSeenBy
    };
    setStories(prev => prev.map(s => (s.id === storyId ? updated : s)));
    await pulseDB.saveStory(updated);
  };

  const addStory = async (
    mediaUrl?: string,
    text?: string,
    bgColor?: string,
    _lifetimeHours = 24,
    displayDurationSec = 5,
    extras?: {
      filter?: string;
      caption?: string;
      hashtags?: string[];
      stickers?: StorySticker[];
      music?: StoryMusic;
      linkUrl?: string;
      linkLabel?: string;
      textPosition?: { x: number; y: number };
      textScale?: number;
      textRotation?: number;
    }
  ) => {
    requireAuth(async () => {
      if (!currentUser) return;
      const now = Date.now();
      const fixedLifetimeHours = 24;
      const combinedText = `${text || ''} ${extras?.caption || ''}`;
      const inlineTags = combinedText.match(/#[a-zA-Z0-9_]+/g)?.map(t => t.replace('#', '')) || [];
      const mergedHashtags = Array.from(new Set([...(extras?.hashtags || []), ...inlineTags]));

      const newSlide: StorySlide = {
        id: `slide_${now}`,
        mediaUrl,
        text: text?.trim() || undefined,
        textPosition: text?.trim() ? (extras?.textPosition || { x: 50, y: 50 }) : undefined,
        textScale: text?.trim() ? (extras?.textScale ?? 1) : undefined,
        textRotation: text?.trim() ? (extras?.textRotation ?? 0) : undefined,
        stickers: extras?.stickers && extras.stickers.length > 0 ? extras.stickers : undefined,
        music: extras?.music,
        linkUrl: extras?.linkUrl,
        linkLabel: extras?.linkLabel?.trim() || undefined,
        caption: extras?.caption?.trim() || undefined,
        filter: extras?.filter && extras.filter !== 'original' ? extras.filter : undefined,
        hashtags: mergedHashtags.length > 0 ? mergedHashtags : undefined,
        bgColor: bgColor || undefined,
        timestamp: 'Just now',
        createdAtMs: now,
        expiresAtMs: now + fixedLifetimeHours * 60 * 60 * 1000,
        lifetimeHours: fixedLifetimeHours,
        displayDurationSec
      };

      const existingStory = stories.find(s => s.user.id === currentUser.id);
      const validExistingSlides = existingStory
        ? existingStory.slides.filter(slide => getSlideExpiresAtMs(slide) > now)
        : [];
      let updatedStory: UserStory;
      if (existingStory) {
        updatedStory = {
          ...existingStory,
          hasUnseen: true,
          seenBy: [],
          slides: [newSlide, ...validExistingSlides]
        };
        setStories(prev => prev.map(s => s.user.id === currentUser.id ? updatedStory : s));
      } else {
        updatedStory = {
          id: `story_${currentUser.id}`,
          user: currentUser,
          hasUnseen: true,
          seenBy: [],
          slides: [newSlide]
        };
        setStories(prev => [updatedStory, ...prev]);
      }

      await pulseDB.saveStory(updatedStory);
      showToast('Story posted');
    });
  };

  const deleteStorySlide = async (storyId: string, slideId: string) => {
    const targetStory = stories.find(s => s.id === storyId);
    if (!targetStory) return;
    const remainingSlides = targetStory.slides.filter(sl => sl.id !== slideId);
    if (remainingSlides.length === 0) {
      await pulseDB.deleteStory(storyId);
      setStories(prev => prev.filter(s => s.id !== storyId));
      setActiveStoryViewer(null);
    } else {
      const updated = { ...targetStory, slides: remainingSlides };
      await pulseDB.saveStory(updated);
      setStories(prev => prev.map(s => s.id === storyId ? updated : s));
      setActiveStoryViewer(prev => prev ? { userStory: updated, initialIndex: 0 } : null);
    }
    showToast('Story removed');
  };

  const markNotificationRead = async (id: string) => {
    setNotifications(prev => prev.map(n => {
      if (n.id === id) {
        const updated = { ...n, isRead: true };
        pulseDB.saveNotification(updated);
        return updated;
      }
      return n;
    }));
  };

  const markAllNotificationsRead = async () => {
    setNotifications(prev => prev.map(n => {
      const updated = { ...n, isRead: true };
      pulseDB.saveNotification(updated);
      return updated;
    }));
    showToast('All notifications marked as read');
  };

  const sendMessage = async (
    conversationId: string,
    text: string,
    options?: { image?: string; images?: string[]; storyRef?: StoryReplyReference }
  ) => {
    requireAuth(async () => {
      const cleanText = text.trim();
      const normalizedImages =
        options?.images && options.images.length > 0
          ? options.images
          : options?.image
            ? [options.image]
            : undefined;
      if (!currentUser || (!cleanText && !normalizedImages?.length && !options?.storyRef)) return;

      const users = allUsersRef.current.length > 0 ? allUsersRef.current : await pulseDB.getAllUsers();
      let targetConv = conversationsRef.current.find(c => c.id === conversationId);
      if (!targetConv) {
        const allConvs = await pulseDB.getAllConversations();
        targetConv = allConvs.find(c => c.id === conversationId);
      }
      if (!targetConv) return;

      const participantIds = resolveConversationParticipantIds(targetConv, users);
      const recipientId =
        participantIds.find(id => id !== currentUser.id) ||
        (targetConv.participant?.id !== currentUser.id ? targetConv.participant.id : '');

      if (!recipientId || recipientId === currentUser.id) return;

      const recipientUser =
        users.find(u => u.id === recipientId) ||
        targetConv.participants?.find(p => p.id === recipientId) ||
        targetConv.participant;

      const newMsg: DirectMessage = {
        id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        senderId: currentUser.id,
        receiverId: recipientId,
        text: cleanText,
        timestamp: 'Just now',
        image: normalizedImages?.[0],
        images: normalizedImages,
        storyRef: options?.storyRef,
        isRead: false
      };

      const updatedRaw: Conversation = {
        ...targetConv,
        participant: recipientUser,
        participantIds: Array.from(new Set([currentUser.id, recipientId, ...participantIds])),
        participants: [currentUser, recipientUser].filter((u): u is User => Boolean(u)),
        lastMessage: formatLastMessagePreview(newMsg),
        lastTimestamp: 'Just now',
        messages: [...(targetConv.messages || []), newMsg]
      };

      const hydrated = hydrateConversationForUser(updatedRaw, currentUser.id, users);
      const finalConv = hydrated ? hydrated.conv : updatedRaw;

      const nextConvs = [finalConv, ...conversationsRef.current.filter(c => c.id !== finalConv.id)];
      conversationsRef.current = nextConvs;
      setConversations(nextConvs);
      await pulseDB.saveConversation(finalConv);
    });
  };

  const sendMessageToUser = async (
    participant: User,
    text: string,
    options?: { image?: string; images?: string[]; storyRef?: StoryReplyReference }
  ) => {
    requireAuth(async () => {
      const cleanText = text.trim();
      const normalizedImages =
        options?.images && options.images.length > 0
          ? options.images
          : options?.image
            ? [options.image]
            : undefined;
      if (!currentUser || participant.id === currentUser.id) return;
      if (!cleanText && !normalizedImages?.length && !options?.storyRef) return;

      const users = allUsersRef.current.length > 0 ? allUsersRef.current : await pulseDB.getAllUsers();
      const allConvs = await pulseDB.getAllConversations();
      const matchingConvs = allConvs.filter(c => {
        const ids = resolveConversationParticipantIds(c, users);
        return ids.includes(currentUser.id) && ids.includes(participant.id);
      });

      const canonicalId = getCanonicalConversationId(currentUser.id, participant.id);
      let targetConv: Conversation | undefined =
        conversationsRef.current.find(c => {
          const ids = resolveConversationParticipantIds(c, users);
          return ids.includes(currentUser.id) && ids.includes(participant.id);
        }) ||
        matchingConvs.find(c => c.id === canonicalId) ||
        matchingConvs[0];

      // If legacy duplicate threads exist for this pair, consolidate their messages
      if (matchingConvs.length > 1) {
        const seenMsgIds = new Set<string>();
        const mergedMessages: DirectMessage[] = [];
        for (const mc of matchingConvs) {
          for (const m of mc.messages || []) {
            if (!seenMsgIds.has(m.id)) {
              seenMsgIds.add(m.id);
              mergedMessages.push(m);
            }
          }
        }
        mergedMessages.sort((a, b) => getMessageSortTime(a) - getMessageSortTime(b));
        targetConv = {
          ...(targetConv || matchingConvs[0]),
          id: canonicalId,
          messages: mergedMessages
        };
        for (const mc of matchingConvs) {
          if (mc.id !== canonicalId) {
            await pulseDB.deleteConversation(mc.id);
          }
        }
      }

      if (!targetConv) {
        targetConv = {
          id: canonicalId,
          participant,
          participantIds: [currentUser.id, participant.id],
          participants: [currentUser, participant],
          lastMessage: '',
          lastTimestamp: 'Just now',
          unreadCount: 0,
          messages: []
        };
      }

      const newMsg: DirectMessage = {
        id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        senderId: currentUser.id,
        receiverId: participant.id,
        text: cleanText,
        timestamp: 'Just now',
        image: normalizedImages?.[0],
        images: normalizedImages,
        storyRef: options?.storyRef,
        isRead: false
      };

      const updatedRaw: Conversation = {
        ...targetConv,
        participant,
        participantIds: [currentUser.id, participant.id],
        participants: [currentUser, participant],
        lastMessage: formatLastMessagePreview(newMsg),
        lastTimestamp: 'Just now',
        messages: [...(targetConv.messages || []), newMsg]
      };

      const hydrated = hydrateConversationForUser(updatedRaw, currentUser.id, users);
      const finalConv = hydrated ? hydrated.conv : updatedRaw;

      const duplicateIds = new Set(matchingConvs.map(c => c.id));
      duplicateIds.add(finalConv.id);
      const nextConvs = [finalConv, ...conversationsRef.current.filter(c => !duplicateIds.has(c.id))];
      conversationsRef.current = nextConvs;
      setConversations(nextConvs);
      await pulseDB.saveConversation(finalConv);
    });
  };

  const markConversationRead = useCallback(async (conversationId: string) => {
    if (!currentUser) return;
    const targetConv = conversationsRef.current.find(c => c.id === conversationId);
    if (!targetConv) return;

    const hasUnreadForMe = targetConv.messages.some(
      m => m.receiverId === currentUser.id && !m.isRead
    );
    if (!hasUnreadForMe && targetConv.unreadCount === 0) return;

    const readTime = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    const updatedMessages = targetConv.messages.map(m =>
      m.receiverId === currentUser.id && !m.isRead
        ? { ...m, isRead: true, readAt: readTime }
        : m
    );

    const updatedConv: Conversation = {
      ...targetConv,
      unreadCount: 0,
      messages: updatedMessages
    };

    setConversations(prev => prev.map(c => (c.id === conversationId ? updatedConv : c)));
    await pulseDB.saveConversation(updatedConv);
  }, [currentUser]);

  const startConversation = async (participant: User): Promise<string | null> => {
    if (!currentUser) {
      openAuthModal('signin');
      return null;
    }
    if (participant.id === currentUser.id) return null;

    const users = allUsersRef.current.length > 0 ? allUsersRef.current : await pulseDB.getAllUsers();
    const existingInState = conversationsRef.current.find(c => {
      const ids = resolveConversationParticipantIds(c, users);
      return ids.includes(currentUser.id) && ids.includes(participant.id);
    });
    if (existingInState) {
      setActiveConversationId(existingInState.id);
      return existingInState.id;
    }

    const synced = await syncConversationsForUser(currentUser.id, users);
    const existingSynced = synced.find(c => {
      const ids = resolveConversationParticipantIds(c, users);
      return ids.includes(currentUser.id) && ids.includes(participant.id);
    });
    if (existingSynced) {
      setActiveConversationId(existingSynced.id);
      return existingSynced.id;
    }

    const newConv: Conversation = {
      id: getCanonicalConversationId(currentUser.id, participant.id),
      participant,
      participantIds: [currentUser.id, participant.id],
      participants: [currentUser, participant],
      lastMessage: 'Start a conversation',
      lastTimestamp: 'New',
      unreadCount: 0,
      messages: []
    };
    const nextConvs = [newConv, ...conversationsRef.current.filter(c => c.id !== newConv.id)];
    conversationsRef.current = nextConvs;
    setConversations(nextConvs);
    setActiveConversationId(newConv.id);
    await pulseDB.saveConversation(newConv);
    return newConv.id;
  };

  const trendingTopics: TrendingTopic[] = [
    { tag: 'ArchitectureNow', category: 'Design', postsCount: '48.2K posts', isHot: true },
    { tag: 'NordicCraft', category: 'Living', postsCount: '32.1K posts' },
    { tag: 'DesignSystems', category: 'Technology', postsCount: '24.9K posts', isHot: true },
    { tag: 'DocumentaryFilm', category: 'Photography', postsCount: '19.4K posts' },
    { tag: 'CreativeGuilds', category: 'Community', postsCount: '14.8K posts' },
  ];

  return (
    <SocialContext.Provider
      value={{
        currentUser,
        allUsers,
        isAuthenticated: !!currentUser,
        isInitialLoading,
        signIn,
        signUp,
        resetAccountPassword,
        signOut,
        updateCurrentUserProfile,
        setAccountVerification,
        submitVerificationApplication,
        withdrawVerificationApplication,
        posts,
        createPost,
        draftPosts,
        saveDraftPost,
        publishDraftNow,
        moveScheduledToDraft,
        deleteDraftPost,
        editingDraft,
        setEditingDraft,
        openScheduleForDraft,
        setOpenScheduleForDraft,
        isDraftsModalOpen,
        setIsDraftsModalOpen,
        postManagerTab,
        setPostManagerTab,
        openComposerWithDraft,
        toggleLikePost,
        toggleRepost,
        toggleBookmark,
        bookmarkFolders,
        createBookmarkFolder,
        renameBookmarkFolder,
        deleteBookmarkFolder,
        togglePostInBookmarkFolder,
        setBookmarkFolderPosts,
        votePoll,
        deletePost,
        comments,
        addComment,
        toggleLikeComment,
        stories,
        markStorySeen,
        addStory,
        deleteStorySlide,
        notifications,
        markNotificationRead,
        markAllNotificationsRead,
        conversations,
        activeConversationId,
        setActiveConversationId,
        sendMessage,
        sendMessageToUser,
        startConversation,
        markConversationRead,
        communities,
        createCommunity,
        updateCommunity,
        toggleJoinCommunity,
        deleteCommunity,
        selectedCommunityId,
        setSelectedCommunityId,
        openCommunity,
        activeTab,
        setActiveTab,
        getProfileVisits,
        recordProfileVisit,
        analyticsEvents,
        recordPostView,
        recordStoryView,
        adCampaigns,
        saveAdCampaign,
        deleteAdCampaign,
        recordAdImpression,
        recordAdClick,
        feedFilter,
        setFeedFilter,
        exploreFilter,
        setExploreFilter,
        searchQuery,
        setSearchQuery,
        selectedTag,
        setSelectedTag,
        viewingProfileUser,
        setViewingProfileUser,
        isCreatePostModalOpen,
        setIsCreatePostModalOpen,
        activeStoryViewer,
        setActiveStoryViewer,
        activeCommentPost,
        setActiveCommentPost,
        lightboxImage,
        setLightboxImage,
        followingIds,
        toggleFollowUser,
        savedContactNumbers,
        addContactNumbers,
        removeContactNumber,
        theme,
        toggleTheme,
        toastMessage,
        showToast,
        authModalOpen,
        authModalMode,
        openAuthModal,
        closeAuthModal,
        trendingTopics,
        requireAuth
      }}
    >
      {children}
    </SocialContext.Provider>
  );
};

export const useSocial = () => {
  const context = useContext(SocialContext);
  if (!context) {
    throw new Error('useSocial must be used within a SocialProvider');
  }
  return context;
};
