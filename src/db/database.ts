import {
  User,
  Post,
  Comment,
  UserStory,
  NotificationItem,
  Conversation,
  BookmarkFolder,
  DraftPost,
  Community,
  AdCampaign,
  AnalyticsEvent,
  AppPreferences
} from '../types';

export interface UserAccount extends User {
  passwordHash?: string;
  email: string;
}

interface LocalDbSnapshot {
  version: number;
  users: UserAccount[];
  posts: Post[];
  comments: Comment[];
  stories: UserStory[];
  conversations: Conversation[];
  notifications: (NotificationItem & { recipientId?: string })[];
  bookmarkFolders: BookmarkFolder[];
  draftPosts: DraftPost[];
  communities: Community[];
  adCampaigns: AdCampaign[];
  analyticsEvents: AnalyticsEvent[];
  deletedIds: Record<string, string[]>;
  preferences: AppPreferences;
}

type CollectionKey =
  | 'users'
  | 'posts'
  | 'comments'
  | 'stories'
  | 'conversations'
  | 'notifications'
  | 'bookmarkFolders'
  | 'draftPosts'
  | 'communities'
  | 'adCampaigns'
  | 'analyticsEvents';

const LEGACY_IDB_NAME = 'PulseSocial_Database';

const LEGACY_LS_KEYS = [
  'loopora_session_user_id',
  'loopora_localdb_v1_session',
  'loopora_localdb_v1_users',
  'loopora_localdb_v1_posts',
  'loopora_localdb_v1_comments',
  'loopora_localdb_v1_stories',
  'loopora_localdb_v1_notifications',
  'loopora_localdb_v1_conversations',
  'loopora_localdb_v1_bookmarkFolders',
  'loopora_localdb_v1_draftPosts',
  'loopora_localdb_v1_communities',
  'loopora_localdb_v1_deleted_conversations',
  'loopora_localdb_v1_deleted_posts',
  'loopora_localdb_v1_deleted_stories',
  'loopora_localdb_v1_deleted_folders',
  'loopora_localdb_v1_deleted_drafts',
  'loopora_localdb_v1_deleted_communities',
  'loopora_ad_campaigns_v1',
  'loopora_profile_visits_v1',
  'loopora_saved_contacts_v1',
  'pulse_theme_v2',
  'loopora_theme',
  'loopora_offsite_admin_pin_v1',
  'loopora_communities_seeded_v1'
] as const;

const safeGetStorage = (): Storage | null => {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Restricted storage
  }
  return null;
};

const readLocalJSON = <T>(key: string, fallback: T): T => {
  const storage = safeGetStorage();
  if (!storage) return fallback;
  try {
    const raw = storage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
};

async function readLegacyIndexedDb(): Promise<Partial<Record<CollectionKey, unknown[]>>> {
  if (typeof indexedDB === 'undefined') {
    return {};
  }

  return await new Promise((resolve) => {
    let settled = false;
    const finish = (val: Partial<Record<CollectionKey, unknown[]>>) => {
      if (settled) return;
      settled = true;
      resolve(val);
    };

    const timer = window.setTimeout(() => finish({}), 1200);

    try {
      const req = indexedDB.open(LEGACY_IDB_NAME);
      req.onerror = () => {
        window.clearTimeout(timer);
        finish({});
      };
      req.onblocked = () => {
        window.clearTimeout(timer);
        finish({});
      };
      req.onsuccess = () => {
        const db = req.result;
        const result: Partial<Record<CollectionKey, unknown[]>> = {};
        const stores: CollectionKey[] = [
          'users',
          'posts',
          'comments',
          'stories',
          'conversations',
          'notifications',
          'bookmarkFolders',
          'draftPosts',
          'communities'
        ];

        const existingStores = stores.filter(s => db.objectStoreNames.contains(s));
        if (existingStores.length === 0) {
          window.clearTimeout(timer);
          db.close();
          finish(result);
          return;
        }

        try {
          const tx = db.transaction(existingStores, 'readonly');
          for (const storeName of existingStores) {
            const getAllReq = tx.objectStore(storeName).getAll();
            getAllReq.onsuccess = () => {
              result[storeName] = Array.isArray(getAllReq.result) ? getAllReq.result : [];
            };
          }
          tx.oncomplete = () => {
            window.clearTimeout(timer);
            db.close();
            finish(result);
          };
          tx.onerror = () => {
            window.clearTimeout(timer);
            db.close();
            finish(result);
          };
        } catch {
          window.clearTimeout(timer);
          db.close();
          finish(result);
        }
      };
    } catch {
      window.clearTimeout(timer);
      finish({});
    }
  });
}

async function sha256Hex(input: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(input);
    const hashBuffer = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(hashBuffer))
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return input;
}

class PulseDatabase {
  private initPromise: Promise<LocalDbSnapshot> | null = null;
  private snapshotCache: LocalDbSnapshot | null = null;
  private authToken: string | null = safeGetStorage()?.getItem('loopora_auth_token_v1') || null;
  private adminToken: string | null = null;

  private setAuthToken(token: string | null): void {
    this.authToken = token;
    const storage = safeGetStorage();
    if (!storage) return;
    try {
      if (token) storage.setItem('loopora_auth_token_v1', token);
      else storage.removeItem('loopora_auth_token_v1');
    } catch {
      // Keep the in-memory session working if browser storage is unavailable.
    }
  }

  private buildHeaders(includeJson = false): HeadersInit {
    const headers: Record<string, string> = {};
    if (includeJson) {
      headers['Content-Type'] = 'application/json';
    }
    if (this.authToken) {
      headers.Authorization = `Bearer ${this.authToken}`;
    }
    if (this.adminToken) {
      headers['X-Admin-Token'] = this.adminToken;
    }
    return headers;
  }

  private async collectLegacyMigrationPayload(): Promise<{
    hasData: boolean;
    payload: Record<string, unknown>;
  }> {
    const storage = safeGetStorage();
    const idbData = await readLegacyIndexedDb();

    const mergeById = <T extends { id?: string }>(a: T[], b: T[]): T[] => {
      const map = new Map<string, T>();
      for (const item of a) {
        if (item?.id) map.set(item.id, item);
      }
      for (const item of b) {
        if (item?.id) map.set(item.id, item);
      }
      return Array.from(map.values());
    };

    const users = mergeById(
      readLocalJSON<UserAccount[]>('loopora_localdb_v1_users', []),
      (idbData.users as UserAccount[]) || []
    );
    const posts = mergeById(
      readLocalJSON<Post[]>('loopora_localdb_v1_posts', []),
      (idbData.posts as Post[]) || []
    );
    const comments = mergeById(
      readLocalJSON<Comment[]>('loopora_localdb_v1_comments', []),
      (idbData.comments as Comment[]) || []
    );
    const stories = mergeById(
      readLocalJSON<UserStory[]>('loopora_localdb_v1_stories', []),
      (idbData.stories as UserStory[]) || []
    );
    const conversations = mergeById(
      readLocalJSON<Conversation[]>('loopora_localdb_v1_conversations', []),
      (idbData.conversations as Conversation[]) || []
    );
    const notifications = mergeById(
      readLocalJSON<(NotificationItem & { recipientId?: string })[]>('loopora_localdb_v1_notifications', []),
      (idbData.notifications as (NotificationItem & { recipientId?: string })[]) || []
    );
    const bookmarkFolders = mergeById(
      readLocalJSON<BookmarkFolder[]>('loopora_localdb_v1_bookmarkFolders', []),
      (idbData.bookmarkFolders as BookmarkFolder[]) || []
    );
    const draftPosts = mergeById(
      readLocalJSON<DraftPost[]>('loopora_localdb_v1_draftPosts', []),
      (idbData.draftPosts as DraftPost[]) || []
    );
    const communities = mergeById(
      readLocalJSON<Community[]>('loopora_localdb_v1_communities', []),
      (idbData.communities as Community[]) || []
    );
    const adCampaigns = readLocalJSON<AdCampaign[]>('loopora_ad_campaigns_v1', []);

    const legacyVisits = readLocalJSON<Record<string, number>>('loopora_profile_visits_v1', {});
    const analyticsEvents: AnalyticsEvent[] = [];
    const now = Date.now();
    for (const [ownerId, count] of Object.entries(legacyVisits)) {
      const safeCount = Math.min(500, Math.max(0, Number(count) || 0));
      for (let i = 0; i < safeCount; i++) {
        analyticsEvents.push({
          id: `evt_legacy_visit_${ownerId}_${i}`,
          type: 'profile_visit',
          targetId: ownerId,
          ownerId,
          timestampMs: now - (safeCount - i) * 60000
        });
      }
    }

    const legacyTheme = storage?.getItem('pulse_theme_v2');
    const legacyAdminTheme = storage?.getItem('loopora_theme');
    const legacyAdminPin = storage?.getItem('loopora_offsite_admin_pin_v1') || '';

    const preferences: AppPreferences = {};
    if (legacyTheme === 'dark' || legacyTheme === 'light') {
      preferences.theme = legacyTheme;
    }
    if (legacyAdminTheme === 'dark' || legacyAdminTheme === 'light') {
      preferences.adminTheme = legacyAdminTheme;
    }
    if (legacyAdminPin.trim()) {
      preferences.adminPinHash = await sha256Hex(legacyAdminPin.trim());
    }

    const hasData =
      users.length > 0 ||
      posts.length > 0 ||
      comments.length > 0 ||
      stories.length > 0 ||
      conversations.length > 0 ||
      notifications.length > 0 ||
      bookmarkFolders.length > 0 ||
      draftPosts.length > 0 ||
      communities.length > 0 ||
      adCampaigns.length > 0 ||
      analyticsEvents.length > 0 ||
      Object.keys(preferences).length > 0;

    return {
      hasData,
      payload: {
        users,
        posts,
        comments,
        stories,
        conversations,
        notifications,
        bookmarkFolders,
        draftPosts,
        communities,
        adCampaigns,
        analyticsEvents,
        preferences
      }
    };
  }

  private clearLegacyBrowserCaches(): void {
    const storage = safeGetStorage();
    if (storage) {
      for (const key of LEGACY_LS_KEYS) {
        try {
          storage.removeItem(key);
        } catch {
          // ignore
        }
      }
    }
    if (typeof indexedDB !== 'undefined') {
      try {
        indexedDB.deleteDatabase(LEGACY_IDB_NAME);
      } catch {
        // ignore
      }
    }
  }

  private async ensureInitialized(forceRefresh = false): Promise<LocalDbSnapshot> {
    if (!forceRefresh && this.snapshotCache) {
      return this.snapshotCache;
    }

    if (!forceRefresh && this.initPromise) {
      return this.initPromise;
    }

    const run = async (): Promise<LocalDbSnapshot> => {
      const migration = await this.collectLegacyMigrationPayload();

      if (migration.hasData) {
        const res = await fetch('/api/db/migrate', {
          method: 'POST',
          headers: this.buildHeaders(true),
          body: JSON.stringify(migration.payload)
        });
        if (!res.ok) {
          throw new Error('Failed to migrate data to local database.');
        }
        const snap = (await res.json()) as LocalDbSnapshot;
        this.snapshotCache = snap;
        this.clearLegacyBrowserCaches();
        return snap;
      }

      this.clearLegacyBrowserCaches();
      const res = await fetch('/api/db/snapshot', {
        headers: this.buildHeaders(false)
      });
      if (!res.ok) {
        throw new Error('Failed to load local database snapshot.');
      }
      const snap = (await res.json()) as LocalDbSnapshot;
      this.snapshotCache = snap;
      return snap;
    };

    const promise = run();
    this.initPromise = promise;
    try {
      return await promise;
    } catch (error) {
      this.initPromise = null;
      throw error;
    }
  }

  async refresh(): Promise<void> {
    await this.ensureInitialized(true);
  }

  private syncUserInSnapshot(user: UserAccount): void {
    if (!this.snapshotCache) return;
    const idx = this.snapshotCache.users.findIndex(u => u.id === user.id);
    if (idx >= 0) {
      this.snapshotCache.users[idx] = user;
    } else {
      this.snapshotCache.users.unshift(user);
    }
  }

  private async upsertRecord<T extends { id: string }>(
    collection: CollectionKey,
    record: T
  ): Promise<void> {
    const snap = await this.ensureInitialized();
    const res = await fetch(`/api/db/${collection}`, {
      method: 'PUT',
      headers: this.buildHeaders(true),
      body: JSON.stringify({ record })
    });
    if (!res.ok) {
      const errData = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(errData.error || `Failed to save ${collection} record.`);
    }

    const list = snap[collection] as unknown as T[];
    const idx = list.findIndex(item => item.id === record.id);
    if (idx >= 0) {
      list[idx] = record;
    } else {
      list.unshift(record);
    }
  }

  private async removeRecord(collection: CollectionKey, id: string): Promise<void> {
    const snap = await this.ensureInitialized();
    const res = await fetch(`/api/db/${collection}/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: this.buildHeaders(false)
    });
    if (!res.ok) {
      const errData = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(errData.error || `Failed to delete ${collection} record.`);
    }

    const list = snap[collection] as unknown as { id: string }[];
    snap[collection] = list.filter(item => item.id !== id) as never;

    if (collection === 'posts') {
      snap.comments = snap.comments.filter(c => c.postId !== id);
    }
  }

  // --- Server-Verified Local Database Auth & In-Memory Bearer Sessions ---
  async signUp(data: {
    name: string;
    handle: string;
    email: string;
    password: string;
    bio?: string;
    avatar?: string;
    phoneNumber?: string;
    location?: string;
  }): Promise<UserAccount> {
    await this.ensureInitialized();
    const res = await fetch('/api/auth/signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    const body = (await res.json().catch(() => ({}))) as {
      user?: UserAccount;
      token?: string;
      error?: string;
    };
    if (!res.ok || !body.user || !body.token) {
      throw new Error(body.error || 'Error creating account.');
    }
    this.setAuthToken(body.token);
    this.syncUserInSnapshot(body.user);
    return body.user;
  }

  async signIn(identifier: string, password = ''): Promise<UserAccount> {
    await this.ensureInitialized();
    const res = await fetch('/api/auth/signin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier, password })
    });
    const body = (await res.json().catch(() => ({}))) as {
      user?: UserAccount;
      token?: string;
      error?: string;
    };
    if (!res.ok || !body.user || !body.token) {
      throw new Error(body.error || 'Failed to sign in.');
    }
    this.setAuthToken(body.token);
    this.syncUserInSnapshot(body.user);
    return body.user;
  }

  async resetPassword(identifier: string, newPassword: string): Promise<UserAccount> {
    await this.ensureInitialized();
    const res = await fetch('/api/auth/reset-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier, newPassword })
    });
    const body = (await res.json().catch(() => ({}))) as {
      user?: UserAccount;
      token?: string;
      error?: string;
    };
    if (!res.ok || !body.user || !body.token) {
      throw new Error(body.error || 'Failed to update password.');
    }
    this.setAuthToken(body.token);
    this.syncUserInSnapshot(body.user);
    return body.user;
  }

  async signOut(): Promise<void> {
    const token = this.authToken;
    this.setAuthToken(null);
    if (!token) return;
    await fetch('/api/auth/signout', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` }
    }).catch(() => undefined);
  }

  async getSessionUser(): Promise<UserAccount | null> {
    if (!this.authToken) return null;
    try {
      const res = await fetch('/api/auth/session', {
        headers: this.buildHeaders(false)
      });
      if (!res.ok) {
        this.setAuthToken(null);
        return null;
      }
      const data = (await res.json()) as { user?: UserAccount | null };
      if (!data.user) {
        this.setAuthToken(null);
        return null;
      }
      this.syncUserInSnapshot(data.user);
      return data.user;
    } catch {
      return null;
    }
  }

  // --- Users ---
  async getAllUsers(): Promise<UserAccount[]> {
    const snap = await this.ensureInitialized();
    return [...snap.users];
  }

  async getUserById(id: string): Promise<UserAccount | null> {
    const all = await this.getAllUsers();
    return all.find(u => u.id === id) || null;
  }

  async saveUser(user: UserAccount): Promise<void> {
    const { passwordHash: _omitted, ...safeFields } = user;
    const normalizedUser: UserAccount = {
      ...safeFields,
      email: safeFields.email.trim().toLowerCase(),
      handle: safeFields.handle.trim().replace(/^@/, '').toLowerCase()
    };
    await this.upsertRecord('users', normalizedUser);
  }

  async deleteUser(id: string): Promise<void> {
    await this.removeRecord('users', id);
  }

  // --- Posts ---
  async getAllPosts(): Promise<Post[]> {
    const snap = await this.ensureInitialized();
    const list = [...snap.posts];
    list.sort((a, b) => {
      const timeA = Number(a.id.split('_')[1]) || 0;
      const timeB = Number(b.id.split('_')[1]) || 0;
      return timeB - timeA;
    });
    return list;
  }

  async savePost(post: Post): Promise<void> {
    await this.upsertRecord('posts', post);
  }

  async deletePost(id: string): Promise<void> {
    await this.removeRecord('posts', id);
  }

  // --- Comments ---
  async getAllComments(): Promise<Record<string, Comment[]>> {
    const snap = await this.ensureInitialized();
    const postIds = new Set(snap.posts.map(p => p.id));
    const comments = snap.comments.filter(c => postIds.has(c.postId));
    comments.sort(
      (a, b) =>
        (a.createdAtMs || Number(a.id.split('_')[1]) || 0) -
        (b.createdAtMs || Number(b.id.split('_')[1]) || 0)
    );

    const grouped: Record<string, Comment[]> = {};
    for (const c of comments) {
      if (!grouped[c.postId]) {
        grouped[c.postId] = [];
      }
      grouped[c.postId].push(c);
    }
    return grouped;
  }

  async saveComment(comment: Comment): Promise<void> {
    await this.upsertRecord('comments', comment);
  }

  async deleteComment(commentId: string): Promise<void> {
    await this.removeRecord('comments', commentId);
  }

  // --- Stories ---
  async getAllStories(): Promise<UserStory[]> {
    const snap = await this.ensureInitialized();
    return [...snap.stories];
  }

  async saveStory(story: UserStory): Promise<void> {
    await this.upsertRecord('stories', story);
  }

  async deleteStory(id: string): Promise<void> {
    await this.removeRecord('stories', id);
  }

  // --- Notifications ---
  async getAllNotifications(recipientId: string): Promise<NotificationItem[]> {
    const snap = await this.ensureInitialized();
    return snap.notifications.filter(n => !n.recipientId || n.recipientId === recipientId);
  }

  async saveNotification(notif: NotificationItem & { recipientId?: string }): Promise<void> {
    await this.upsertRecord('notifications', notif);
  }

  // --- Conversations ---
  async getAllConversations(): Promise<Conversation[]> {
    const snap = await this.ensureInitialized();
    return [...snap.conversations];
  }

  async saveConversation(conv: Conversation): Promise<void> {
    await this.upsertRecord('conversations', conv);
  }

  async deleteConversation(id: string): Promise<void> {
    await this.removeRecord('conversations', id);
  }

  // --- Bookmark Folders ---
  async getBookmarkFolders(userId: string): Promise<BookmarkFolder[]> {
    const snap = await this.ensureInitialized();
    const list = snap.bookmarkFolders.filter(f => f.userId === userId);
    list.sort((a, b) => a.createdAtMs - b.createdAtMs);
    return list;
  }

  async saveBookmarkFolder(folder: BookmarkFolder): Promise<void> {
    await this.upsertRecord('bookmarkFolders', folder);
  }

  async deleteBookmarkFolder(id: string): Promise<void> {
    await this.removeRecord('bookmarkFolders', id);
  }

  // --- Drafts & Scheduled Posts ---
  async getAllDraftPosts(): Promise<DraftPost[]> {
    const snap = await this.ensureInitialized();
    const list = [...snap.draftPosts];
    list.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
    return list;
  }

  async getDraftPostsByAuthor(authorId: string): Promise<DraftPost[]> {
    const all = await this.getAllDraftPosts();
    return all.filter(d => d.authorId === authorId);
  }

  async saveDraftPost(draft: DraftPost): Promise<void> {
    await this.upsertRecord('draftPosts', draft);
  }

  async deleteDraftPost(id: string): Promise<void> {
    await this.removeRecord('draftPosts', id);
  }

  // --- Communities ---
  async getAllCommunities(): Promise<Community[]> {
    const snap = await this.ensureInitialized();
    const list = [...snap.communities];
    list.sort((a, b) => b.memberIds.length - a.memberIds.length || b.createdAtMs - a.createdAtMs);
    return list;
  }

  async saveCommunity(community: Community): Promise<void> {
    await this.upsertRecord('communities', community);
  }

  async deleteCommunity(id: string): Promise<void> {
    await this.removeRecord('communities', id);
  }

  // --- Ad Campaigns ---
  async getAllAdCampaigns(): Promise<AdCampaign[]> {
    const snap = await this.ensureInitialized();
    const list = [...snap.adCampaigns];
    list.sort((a, b) => b.createdAtMs - a.createdAtMs);
    return list;
  }

  async getAdCampaignsByOwner(ownerId: string): Promise<AdCampaign[]> {
    const all = await this.getAllAdCampaigns();
    return all.filter(c => c.ownerId === ownerId);
  }

  async saveAdCampaign(campaign: AdCampaign): Promise<void> {
    await this.upsertRecord('adCampaigns', campaign);
  }

  async deleteAdCampaign(id: string): Promise<void> {
    await this.removeRecord('adCampaigns', id);
  }

  // --- Analytics Events ---
  async getAllAnalyticsEvents(): Promise<AnalyticsEvent[]> {
    const snap = await this.ensureInitialized();
    return [...snap.analyticsEvents];
  }

  async recordAnalyticsEvent(event: AnalyticsEvent): Promise<void> {
    await this.upsertRecord('analyticsEvents', event);
  }

  // --- Preferences & Admin ---
  async getPreferences(): Promise<AppPreferences> {
    const snap = await this.ensureInitialized();
    return { ...(snap.preferences || {}) };
  }

  async savePreferences(
    updates: Partial<AppPreferences> & { adminPin?: string }
  ): Promise<AppPreferences> {
    const snap = await this.ensureInitialized();
    const res = await fetch('/api/db/preferences', {
      method: 'PUT',
      headers: this.buildHeaders(true),
      body: JSON.stringify(updates)
    });
    if (!res.ok) {
      const errData = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(errData.error || 'Failed to save preferences.');
    }
    const data = (await res.json()) as { preferences?: AppPreferences };
    if (data.preferences) {
      snap.preferences = data.preferences;
    }
    return { ...(snap.preferences || {}) };
  }

  async claimAdminPin(pin: string): Promise<boolean> {
    const res = await fetch('/api/db/claim-admin-pin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin })
    });
    if (!res.ok) return false;
    const data = (await res.json()) as { ok?: boolean; adminToken?: string };
    if (data.ok && data.adminToken) {
      this.adminToken = data.adminToken;
      if (this.snapshotCache) {
        this.snapshotCache.preferences.hasAdminPin = true;
      }
      return true;
    }
    return false;
  }

  async verifyAdminPin(pin: string): Promise<boolean> {
    const res = await fetch('/api/db/verify-admin-pin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin })
    });
    if (!res.ok) return false;
    const data = (await res.json()) as { valid?: boolean; adminToken?: string };
    if (data.valid && data.adminToken) {
      this.adminToken = data.adminToken;
      return true;
    }
    return false;
  }
}

export const pulseDB = new PulseDatabase();
