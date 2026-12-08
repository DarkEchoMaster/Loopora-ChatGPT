export type VerificationApplicationStatus = 'pending' | 'approved' | 'rejected';

export interface VerificationApplication {
  status: VerificationApplicationStatus;
  category: string;
  reason: string;
  websiteOrProof?: string;
  submittedAt: string;
  submittedAtMs: number;
  reviewedAt?: string;
  reviewerNote?: string;
}

export interface User {
  id: string;
  name: string;
  handle: string;
  avatar: string;
  banner?: string;
  bio: string;
  location?: string;
  coordinates?: { lat: number; lng: number };
  phoneNumber?: string;
  website?: string;
  joinedDate: string;
  followersCount: number;
  followingCount: number;
  followingIds?: string[];
  isVerified?: boolean;
  verifiedCategory?: string;
  verifiedAt?: string;
  verificationApplication?: VerificationApplication;
}

export interface PollOption {
  id: string;
  text: string;
  votes: number;
  voters: string[]; // user IDs who voted
}

export interface Poll {
  id: string;
  question: string;
  options: PollOption[];
  totalVotes: number;
  expiresAt: string;
}

export interface Comment {
  id: string;
  postId: string;
  author: User;
  content: string;
  createdAt: string;
  createdAtMs?: number;
  likesCount: number;
  likedBy?: string[];
  likedByCurrentUser?: boolean;
}

export interface Post {
  id: string;
  author: User;
  content: string;
  createdAt: string;
  images?: string[];
  poll?: Poll;
  likesCount: number;
  commentsCount: number;
  repostsCount: number;
  bookmarksCount: number;
  likedBy?: string[];
  repostedBy?: string[];
  bookmarkedBy?: string[];
  likedByCurrentUser?: boolean;
  repostedByCurrentUser?: boolean;
  bookmarkedByCurrentUser?: boolean;
  tags?: string[];
  communityId?: string;
  repostOf?: Post; // If this is a quote or repost
}

export interface StorySticker {
  id: string;
  kind?: 'emoji' | 'sticker' | 'icon';
  emoji: string;
  label?: string;
  iconName?: string;
  bgColor?: string;
  x: number;
  y: number;
  scale?: number;
  rotation?: number;
}

export interface StoryMusic {
  title: string;
  artist: string;
  x?: number;
  y?: number;
  scale?: number;
  rotation?: number;
}

export interface StorySlide {
  id: string;
  mediaUrl?: string;
  text?: string;
  textPosition?: { x: number; y: number };
  textScale?: number;
  textRotation?: number;
  stickers?: StorySticker[];
  music?: StoryMusic;
  linkUrl?: string;
  linkLabel?: string;
  caption?: string;
  filter?: string;
  hashtags?: string[];
  bgColor?: string;
  timestamp: string;
  createdAtMs?: number;
  expiresAtMs?: number;
  lifetimeHours?: number; // 24h
  displayDurationSec?: number; // Timed slide playback interval in seconds (e.g. 3, 5, 10, 15)
}

export interface UserStory {
  id: string;
  user: User;
  hasUnseen: boolean;
  seenBy?: string[];
  slides: StorySlide[];
}

export interface NotificationItem {
  id: string;
  type: 'like' | 'comment' | 'follow' | 'repost' | 'mention';
  actor: User;
  postSnippet?: string;
  postId?: string;
  createdAt: string;
  isRead: boolean;
}

export interface StoryReplyReference {
  storyId: string;
  slideId: string;
  authorId: string;
  authorName: string;
  authorHandle: string;
  authorAvatar?: string;
  mediaUrl?: string;
  filter?: string;
  text?: string;
  caption?: string;
  bgColor?: string;
  timestamp: string;
  expiresAtMs?: number;
}

export interface DirectMessage {
  id: string;
  senderId: string;
  receiverId: string;
  text: string;
  timestamp: string;
  image?: string;
  images?: string[];
  storyRef?: StoryReplyReference;
  isRead?: boolean;
  readAt?: string;
}

export interface Conversation {
  id: string;
  participant: User;
  participantIds?: string[];
  participants?: User[];
  lastMessage: string;
  lastTimestamp: string;
  unreadCount: number;
  messages: DirectMessage[];
}

export interface TrendingTopic {
  tag: string;
  category: string;
  postsCount: string;
  isHot?: boolean;
}

export interface BookmarkFolder {
  id: string;
  userId: string;
  name: string;
  postIds: string[];
  createdAtMs: number;
}

export type DraftPostStatus = 'draft' | 'scheduled';

export interface DraftPollData {
  question: string;
  options: string[];
}

export interface DraftPost {
  id: string;
  authorId: string;
  author: User;
  status: DraftPostStatus;
  content: string;
  images?: string[];
  poll?: DraftPollData;
  tags?: string[];
  communityId?: string;
  scheduledForMs?: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface Community {
  id: string;
  name: string;
  slug: string;
  description: string;
  category: string;
  tag: string;
  icon?: string;
  banner?: string;
  creatorId: string;
  memberIds: string[];
  createdAtMs: number;
}

export type AdObjective = 'Reach' | 'Website Traffic' | 'Engagement' | 'Group Growth';
export type AdStatus = 'active' | 'paused' | 'draft';

export interface AdCampaign {
  id: string;
  ownerId: string;
  name: string;
  objective: AdObjective;
  status: AdStatus;
  dailyBudgetUsd: number;
  durationDays: number;
  targetTopic: string;
  headline: string;
  body: string;
  destinationUrl?: string;
  ctaLabel: string;
  promotedPostId?: string;
  impressions: number;
  clicks: number;
  spentUsd: number;
  createdAtMs: number;
}

export type AnalyticsEventType =
  | 'post_view'
  | 'story_view'
  | 'profile_visit'
  | 'follow'
  | 'ad_impression'
  | 'ad_click';

export interface AnalyticsEvent {
  id: string;
  type: AnalyticsEventType;
  targetId: string;
  ownerId: string;
  viewerId?: string;
  timestampMs: number;
}

export interface AppPreferences {
  theme?: 'dark' | 'light';
  adminTheme?: 'dark' | 'light';
  adminPinHash?: string;
  hasAdminPin?: boolean;
  savedContactsByUser?: Record<string, string[]>;
}

