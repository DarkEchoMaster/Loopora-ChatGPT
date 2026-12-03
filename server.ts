import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

type CollectionName =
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

interface BaseRecord {
  id: string;
  [key: string]: unknown;
}

interface SessionRecord {
  tokenHash: string;
  userId: string;
  createdAtMs: number;
  expiresAtMs: number;
}

interface AdminSessionRecord {
  tokenHash: string;
  createdAtMs: number;
  expiresAtMs: number;
}

interface LocalDatabaseState {
  version: number;
  users: BaseRecord[];
  posts: BaseRecord[];
  comments: BaseRecord[];
  stories: BaseRecord[];
  conversations: BaseRecord[];
  notifications: BaseRecord[];
  bookmarkFolders: BaseRecord[];
  draftPosts: BaseRecord[];
  communities: BaseRecord[];
  adCampaigns: BaseRecord[];
  analyticsEvents: BaseRecord[];
  sessions: SessionRecord[];
  adminSessions: AdminSessionRecord[];
  deletedIds: Record<string, string[]>;
  preferences: {
    theme?: 'dark' | 'light';
    adminTheme?: 'dark' | 'light';
    adminPinHash?: string;
    savedContactsByUser?: Record<string, string[]>;
  };
}

const ALLOWED_COLLECTIONS = new Set<CollectionName>([
  'users',
  'posts',
  'comments',
  'stories',
  'conversations',
  'notifications',
  'bookmarkFolders',
  'draftPosts',
  'communities',
  'adCampaigns',
  'analyticsEvents'
]);

const DEFAULT_SEEDED_COMMUNITY_IDS = new Set([
  'comm_architecture_design',
  'comm_documentary_lens',
  'comm_design_systems',
  'comm_nordic_craft'
]);

const STORY_TTL_MS = 24 * 60 * 60 * 1000;
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const ADMIN_SESSION_TTL_MS = 12 * 60 * 60 * 1000;

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE_PATH = path.resolve(DATA_DIR, 'loopora-local-db.json');

const createEmptyDbState = (): LocalDatabaseState => ({
  version: 1,
  users: [],
  posts: [],
  comments: [],
  stories: [],
  conversations: [],
  notifications: [],
  bookmarkFolders: [],
  draftPosts: [],
  communities: [],
  adCampaigns: [],
  analyticsEvents: [],
  sessions: [],
  adminSessions: [],
  deletedIds: {},
  preferences: {}
});

let cachedDb: LocalDatabaseState | null = null;
let writeQueue: Promise<void> = Promise.resolve();

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

function timingSafeSha256Match(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function verifyPassword(password: string, storedHash: string): { valid: boolean; needsUpgrade: boolean } {
  if (!storedHash) {
    return { valid: true, needsUpgrade: true };
  }
  if (storedHash.startsWith('scrypt:')) {
    const parts = storedHash.split(':');
    if (parts.length !== 3) return { valid: false, needsUpgrade: false };
    const [, salt, expectedHex] = parts;
    try {
      const expected = Buffer.from(expectedHex, 'hex');
      const actual = crypto.scryptSync(password, salt, 64);
      if (expected.length !== actual.length) return { valid: false, needsUpgrade: false };
      return { valid: crypto.timingSafeEqual(expected, actual), needsUpgrade: false };
    } catch {
      return { valid: false, needsUpgrade: false };
    }
  }
  return {
    valid: timingSafeSha256Match(password, storedHash),
    needsUpgrade: true
  };
}

function hashToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

function sanitizeUser(user: BaseRecord): BaseRecord {
  const { passwordHash: _removed, ...safe } = user;
  return safe;
}

function isAdminPasscodeConfigured(db: LocalDatabaseState): boolean {
  return Boolean(process.env.ADMIN_PASSCODE?.trim() || db.preferences.adminPinHash);
}

function sanitizeSnapshot(db: LocalDatabaseState) {
  return {
    version: db.version,
    users: db.users.map(sanitizeUser),
    posts: db.posts,
    comments: db.comments,
    stories: db.stories,
    conversations: db.conversations,
    notifications: db.notifications,
    bookmarkFolders: db.bookmarkFolders,
    draftPosts: db.draftPosts,
    communities: db.communities,
    adCampaigns: db.adCampaigns,
    analyticsEvents: db.analyticsEvents,
    deletedIds: db.deletedIds,
    preferences: {
      theme: db.preferences.theme,
      adminTheme: db.preferences.adminTheme,
      savedContactsByUser: db.preferences.savedContactsByUser,
      hasAdminPin: isAdminPasscodeConfigured(db)
    }
  };
}

function pruneExpiredDataInPlace(db: LocalDatabaseState): boolean {
  const now = Date.now();
  let changed = false;

  // Clean expired sessions
  const nextSessions = db.sessions.filter(s => s && s.expiresAtMs > now);
  if (nextSessions.length !== db.sessions.length) {
    db.sessions = nextSessions;
    changed = true;
  }

  const nextAdminSessions = db.adminSessions.filter(s => s && s.expiresAtMs > now);
  if (nextAdminSessions.length !== db.adminSessions.length) {
    db.adminSessions = nextAdminSessions;
    changed = true;
  }

  // Remove any legacy seeded system default groups
  const nextCommunities = db.communities.filter(
    c => !(DEFAULT_SEEDED_COMMUNITY_IDS.has(c.id) && c.creatorId === 'system')
  );
  if (nextCommunities.length !== db.communities.length) {
    db.communities = nextCommunities;
    changed = true;
  }

  // Prune expired story slides
  const nextStories: BaseRecord[] = [];
  for (const st of db.stories) {
    const slides = Array.isArray(st.slides) ? (st.slides as BaseRecord[]) : [];
    const validSlides = slides.filter(slide => {
      const idParts = typeof slide.id === 'string' ? slide.id.split('_') : [];
      const idTs = Number(idParts[1]);
      const createdMs =
        typeof slide.createdAtMs === 'number' && slide.createdAtMs > 0
          ? slide.createdAtMs
          : Number.isFinite(idTs) && idTs > 0
            ? idTs
            : 0;
      const ttlDeadline = createdMs > 0 ? createdMs + STORY_TTL_MS : 0;
      const explicitExpire =
        typeof slide.expiresAtMs === 'number' && slide.expiresAtMs > 0 ? slide.expiresAtMs : 0;
      const effectiveExpire =
        explicitExpire > 0 && ttlDeadline > 0
          ? Math.min(explicitExpire, ttlDeadline)
          : explicitExpire || ttlDeadline;
      return !effectiveExpire || effectiveExpire > now;
    });

    if (validSlides.length !== slides.length) {
      changed = true;
    }
    if (validSlides.length > 0) {
      nextStories.push(validSlides.length === slides.length ? st : { ...st, slides: validSlides });
    }
  }
  if (nextStories.length !== db.stories.length) {
    db.stories = nextStories;
    changed = true;
  }

  return changed;
}

async function ensureDbLoaded(): Promise<LocalDatabaseState> {
  if (cachedDb) {
    if (pruneExpiredDataInPlace(cachedDb)) {
      await persistDb(cachedDb);
    }
    return cachedDb;
  }
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    const raw = await fs.readFile(DB_FILE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<LocalDatabaseState>;
    const empty = createEmptyDbState();
    cachedDb = {
      ...empty,
      ...parsed,
      users: Array.isArray(parsed.users) ? parsed.users : [],
      posts: Array.isArray(parsed.posts) ? parsed.posts : [],
      comments: Array.isArray(parsed.comments) ? parsed.comments : [],
      stories: Array.isArray(parsed.stories) ? parsed.stories : [],
      conversations: Array.isArray(parsed.conversations) ? parsed.conversations : [],
      notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
      bookmarkFolders: Array.isArray(parsed.bookmarkFolders) ? parsed.bookmarkFolders : [],
      draftPosts: Array.isArray(parsed.draftPosts) ? parsed.draftPosts : [],
      communities: Array.isArray(parsed.communities) ? parsed.communities : [],
      adCampaigns: Array.isArray(parsed.adCampaigns) ? parsed.adCampaigns : [],
      analyticsEvents: Array.isArray(parsed.analyticsEvents) ? parsed.analyticsEvents : [],
      sessions: Array.isArray(parsed.sessions) ? (parsed.sessions as SessionRecord[]) : [],
      adminSessions: Array.isArray(parsed.adminSessions)
        ? (parsed.adminSessions as AdminSessionRecord[])
        : [],
      deletedIds:
        parsed.deletedIds && typeof parsed.deletedIds === 'object' ? parsed.deletedIds : {},
      preferences:
        parsed.preferences && typeof parsed.preferences === 'object' ? parsed.preferences : {}
    };
    if (pruneExpiredDataInPlace(cachedDb)) {
      await persistDb(cachedDb);
    }
  } catch {
    cachedDb = createEmptyDbState();
    await persistDb(cachedDb);
  }
  return cachedDb;
}

function persistDb(state: LocalDatabaseState): Promise<void> {
  writeQueue = writeQueue.then(async () => {
    await fs.mkdir(DATA_DIR, { recursive: true });
    const tempPath = `${DB_FILE_PATH}.${process.pid}.${Date.now()}.tmp`;
    await fs.writeFile(tempPath, JSON.stringify(state, null, 2), 'utf8');
    await fs.rename(tempPath, DB_FILE_PATH);
  });
  return writeQueue;
}

function markDeleted(db: LocalDatabaseState, collection: CollectionName, id: string): void {
  const existing = Array.isArray(db.deletedIds[collection]) ? db.deletedIds[collection] : [];
  if (!existing.includes(id)) {
    db.deletedIds[collection] = [...existing, id].slice(-500);
  }
}

function unmarkDeleted(db: LocalDatabaseState, collection: CollectionName, id: string): void {
  const existing = Array.isArray(db.deletedIds[collection]) ? db.deletedIds[collection] : [];
  if (existing.includes(id)) {
    db.deletedIds[collection] = existing.filter(item => item !== id);
  }
}

function upsertRecord(
  db: LocalDatabaseState,
  collection: CollectionName,
  record: BaseRecord
): void {
  unmarkDeleted(db, collection, record.id);
  const current = db[collection];
  const idx = current.findIndex(item => item.id === record.id);
  if (idx >= 0) {
    current[idx] = record;
  } else {
    current.unshift(record);
  }
  if (collection === 'notifications' && current.length > 500) {
    db[collection] = current.slice(0, 500);
  } else if (collection === 'analyticsEvents' && current.length > 50000) {
    db[collection] = current.slice(0, 50000);
  }
}

function findUserByIdentifier(db: LocalDatabaseState, identifier: string): BaseRecord | null {
  const clean = identifier.trim().toLowerCase().replace(/^@/, '');
  const digits = identifier.replace(/\D/g, '');
  const normDigits = digits.length === 11 && digits.startsWith('1') ? digits.slice(1) : digits;

  return (
    db.users.find(u => {
      const uEmail = typeof u.email === 'string' ? u.email.toLowerCase() : '';
      const uHandle = typeof u.handle === 'string' ? u.handle.toLowerCase() : '';
      if (uEmail === clean || uHandle === clean) return true;
      if (normDigits.length >= 7 && typeof u.phoneNumber === 'string') {
        const uDigits = u.phoneNumber.replace(/\D/g, '');
        const normU = uDigits.length === 11 && uDigits.startsWith('1') ? uDigits.slice(1) : uDigits;
        return normU === normDigits;
      }
      return false;
    }) || null
  );
}

function extractBearerToken(req: Request): string | null {
  const auth = req.headers.authorization;
  if (typeof auth === 'string' && auth.startsWith('Bearer ')) {
    const token = auth.slice(7).trim();
    return token || null;
  }
  return null;
}

function getAuthenticatedUser(db: LocalDatabaseState, req: Request): BaseRecord | null {
  const rawToken = extractBearerToken(req);
  if (!rawToken) return null;
  const tokenHash = hashToken(rawToken);
  const now = Date.now();
  const session = db.sessions.find(s => s.tokenHash === tokenHash && s.expiresAtMs > now);
  if (!session) return null;
  return db.users.find(u => u.id === session.userId) || null;
}

function isAuthenticatedAdmin(db: LocalDatabaseState, req: Request): boolean {
  const rawAdminToken = req.headers['x-admin-token'];
  if (typeof rawAdminToken !== 'string' || !rawAdminToken.trim()) return false;
  const tokenHash = hashToken(rawAdminToken.trim());
  const now = Date.now();
  return db.adminSessions.some(s => s.tokenHash === tokenHash && s.expiresAtMs > now);
}

function createSessionToken(db: LocalDatabaseState, userId: string): string {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const now = Date.now();
  db.sessions.push({
    tokenHash: hashToken(rawToken),
    userId,
    createdAtMs: now,
    expiresAtMs: now + SESSION_TTL_MS
  });
  if (db.sessions.length > 200) {
    db.sessions = db.sessions.slice(-200);
  }
  return rawToken;
}

function createAdminSessionToken(db: LocalDatabaseState): string {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const now = Date.now();
  db.adminSessions.push({
    tokenHash: hashToken(rawToken),
    createdAtMs: now,
    expiresAtMs: now + ADMIN_SESSION_TTL_MS
  });
  if (db.adminSessions.length > 50) {
    db.adminSessions = db.adminSessions.slice(-50);
  }
  return rawToken;
}

function getRecordOwnerId(collection: CollectionName, record: BaseRecord): string | null {
  switch (collection) {
    case 'users':
      return typeof record.id === 'string' ? record.id : null;
    case 'posts': {
      const author = record.author as { id?: unknown } | undefined;
      return typeof author?.id === 'string' ? author.id : null;
    }
    case 'stories': {
      const user = record.user as { id?: unknown } | undefined;
      return typeof user?.id === 'string' ? user.id : null;
    }
    case 'communities':
      return typeof record.creatorId === 'string' ? record.creatorId : null;
    case 'draftPosts':
      return typeof record.authorId === 'string' ? record.authorId : null;
    case 'bookmarkFolders':
      return typeof record.userId === 'string' ? record.userId : null;
    case 'adCampaigns':
      return typeof record.ownerId === 'string' ? record.ownerId : null;
    case 'comments': {
      const author = record.author as { id?: unknown } | undefined;
      return typeof author?.id === 'string' ? author.id : null;
    }
    default:
      return null;
  }
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build'
      }
    }
  });
}

function resolveAppBaseUrl(req: Request): string {
  const envUrl = process.env.APP_URL?.trim();
  if (envUrl && envUrl !== 'MY_APP_URL' && /^https?:\/\//i.test(envUrl)) {
    return envUrl.replace(/\/+$/, '');
  }
  const forwardedProto = req.headers['x-forwarded-proto'];
  const proto =
    typeof forwardedProto === 'string'
      ? forwardedProto.split(',')[0].trim()
      : req.protocol || 'http';
  const forwardedHost = req.headers['x-forwarded-host'];
  const host =
    (typeof forwardedHost === 'string' ? forwardedHost.split(',')[0].trim() : '') ||
    req.get('host') ||
    'localhost:3000';
  return `${proto}://${host}`.replace(/\/+$/, '');
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function getRouteSeoMeta(pathname: string): {
  title: string;
  description: string;
  robots: string;
  canonicalPath: string;
} {
  const cleanPath = pathname.toLowerCase().replace(/\/+$/, '') || '/';
  if (cleanPath === '/admin' || cleanPath.startsWith('/admin/')) {
    return {
      title: 'Admin Console – Loopora',
      description: 'Internal moderation and operations console for Loopora.',
      robots: 'noindex, nofollow',
      canonicalPath: '/admin'
    };
  }
  if (cleanPath === '/explore') {
    return {
      title: 'Explore Trending Posts & Creators – Loopora',
      description:
        'Explore trending posts, photo stories, hashtags, and verified creators across the Loopora community.',
      robots: 'index, follow, max-image-preview:large, max-snippet:-1',
      canonicalPath: '/explore'
    };
  }
  if (cleanPath === '/groups') {
    return {
      title: 'Groups & Communities – Loopora',
      description:
        'Discover and join creator-led groups, design circles, and topic communities on Loopora.',
      robots: 'index, follow, max-image-preview:large, max-snippet:-1',
      canonicalPath: '/groups'
    };
  }
  if (cleanPath === '/signin') {
    return {
      title: 'Sign In – Loopora',
      description:
        'Sign in to your Loopora account to share posts, view photo stories, join groups, and message members.',
      robots: 'index, follow',
      canonicalPath: '/signin'
    };
  }
  if (cleanPath === '/signup') {
    return {
      title: 'Create Account – Loopora',
      description:
        'Create your free Loopora account to share updates, post stories, join groups, and connect with creators.',
      robots: 'index, follow',
      canonicalPath: '/signup'
    };
  }
  return {
    title: 'Loopora – Share Stories, Posts & Join Communities',
    description:
      'Share posts, photo stories, and real-time conversations. Discover trending topics and join creator-led communities on Loopora.',
    robots: 'index, follow, max-image-preview:large, max-snippet:-1',
    canonicalPath: '/'
  };
}

function applySeoToHtml(rawHtml: string, req: Request): string {
  const baseUrl = resolveAppBaseUrl(req);
  const seo = getRouteSeoMeta(req.path);
  const canonicalUrl = `${baseUrl}${seo.canonicalPath === '/' ? '/' : seo.canonicalPath}`;
  const ogImageUrl = `${baseUrl}/og-banner.jpg`;

  let html = rawHtml
    .replace(/__LOOPORA_BASE_URL__/g, escapeHtmlAttr(baseUrl))
    .replace(/__LOOPORA_CANONICAL_URL__/g, escapeHtmlAttr(canonicalUrl))
    .replace(/__LOOPORA_OG_IMAGE_URL__/g, escapeHtmlAttr(ogImageUrl));

  html = html.replace(/<title>[^<]*<\/title>/, `<title>${escapeHtmlAttr(seo.title)}</title>`);
  html = html.replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/,
    `<meta name="description" content="${escapeHtmlAttr(seo.description)}" />`
  );
  html = html.replace(
    /<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/,
    `<meta name="robots" content="${escapeHtmlAttr(seo.robots)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/,
    `<meta property="og:title" content="${escapeHtmlAttr(seo.title)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/,
    `<meta property="og:description" content="${escapeHtmlAttr(seo.description)}" />`
  );
  html = html.replace(
    /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/,
    `<meta name="twitter:title" content="${escapeHtmlAttr(seo.title)}" />`
  );
  html = html.replace(
    /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/,
    `<meta name="twitter:description" content="${escapeHtmlAttr(seo.description)}" />`
  );

  return html;
}

const IMAGE_DATA_URL_REGEX = /^data:(image\/(?:png|jpeg|jpg|webp|gif));base64,([A-Za-z0-9+/=]+)$/i;
const MAX_IMAGE_BYTES = 12 * 1024 * 1024;

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  const port = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '25mb' }));

  // --- SEO Crawler Files ---
  app.get('/robots.txt', (req: Request, res: Response) => {
    const baseUrl = resolveAppBaseUrl(req);
    res
      .type('text/plain')
      .send(
        [
          'User-agent: *',
          'Allow: /',
          'Disallow: /admin',
          'Disallow: /api/',
          `Sitemap: ${baseUrl}/sitemap.xml`
        ].join('\n')
      );
  });

  app.get('/sitemap.xml', (req: Request, res: Response) => {
    const baseUrl = resolveAppBaseUrl(req);
    const lastmod = new Date().toISOString().split('T')[0];
    const routes = [
      { path: '/', priority: '1.0', changefreq: 'hourly' },
      { path: '/explore', priority: '0.9', changefreq: 'hourly' },
      { path: '/groups', priority: '0.8', changefreq: 'daily' },
      { path: '/signin', priority: '0.5', changefreq: 'monthly' },
      { path: '/signup', priority: '0.6', changefreq: 'monthly' }
    ];
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${routes
  .map(
    route => `  <url>
    <loc>${escapeHtmlAttr(`${baseUrl}${route.path}`)}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>${route.changefreq}</changefreq>
    <priority>${route.priority}</priority>
  </url>`
  )
  .join('\n')}
</urlset>`;
    res.type('application/xml').send(xml);
  });

  // --- Local Database Authentication Routes ---
  app.post('/api/auth/signup', async (req: Request, res: Response) => {
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      const rawHandle = typeof body.handle === 'string' ? body.handle : '';
      const cleanHandle = rawHandle.trim().replace(/^@/, '').toLowerCase();
      const rawEmail = typeof body.email === 'string' ? body.email : '';
      const cleanEmail = rawEmail.trim().toLowerCase();
      const password = typeof body.password === 'string' ? body.password : '';
      const bio = typeof body.bio === 'string' ? body.bio.trim() : '';
      const avatar = typeof body.avatar === 'string' ? body.avatar : '';
      const phoneNumber = typeof body.phoneNumber === 'string' ? body.phoneNumber.trim() : undefined;
      const location = typeof body.location === 'string' ? body.location.trim() : undefined;

      if (!name) {
        res.status(400).json({ error: 'Please enter your full name.' });
        return;
      }
      if (!cleanHandle || cleanHandle.length < 2) {
        res.status(400).json({ error: 'Please enter a valid username handle.' });
        return;
      }
      if (!cleanEmail || !cleanEmail.includes('@')) {
        res.status(400).json({ error: 'Please enter a valid email address.' });
        return;
      }
      if (password.length < 6) {
        res.status(400).json({ error: 'Password must be at least 6 characters.' });
        return;
      }

      const db = await ensureDbLoaded();
      if (findUserByIdentifier(db, cleanHandle)) {
        res.status(409).json({ error: 'Username handle is already taken. Please pick another.' });
        return;
      }
      if (findUserByIdentifier(db, cleanEmail)) {
        res
          .status(409)
          .json({ error: 'An account with this email already exists. Please sign in instead.' });
        return;
      }

      const newUser: BaseRecord = {
        id: `user_${Date.now()}`,
        name,
        handle: cleanHandle,
        email: cleanEmail,
        passwordHash: hashPassword(password),
        avatar,
        bio,
        location: location || undefined,
        phoneNumber: phoneNumber || undefined,
        joinedDate: 'Joined recently',
        followersCount: 0,
        followingCount: 0,
        followingIds: [],
        isVerified: false
      };

      upsertRecord(db, 'users', newUser);
      const token = createSessionToken(db, newUser.id);
      await persistDb(db);

      res.status(201).json({ user: sanitizeUser(newUser), token });
    } catch (error) {
      console.error('Signup error:', error);
      res.status(500).json({ error: 'Failed to create account in local database.' });
    }
  });

  app.post('/api/auth/signin', async (req: Request, res: Response) => {
    try {
      const body = (req.body || {}) as { identifier?: unknown; password?: unknown };
      const identifier = typeof body.identifier === 'string' ? body.identifier.trim() : '';
      const password = typeof body.password === 'string' ? body.password : '';

      if (!identifier) {
        res.status(400).json({ error: 'Please enter your email or username.' });
        return;
      }

      const db = await ensureDbLoaded();
      const user = findUserByIdentifier(db, identifier);
      if (!user) {
        res.status(401).json({ error: 'No account found with this username or email.' });
        return;
      }

      const storedHash = typeof user.passwordHash === 'string' ? user.passwordHash : '';
      const check = verifyPassword(password, storedHash);
      if (!check.valid) {
        res.status(401).json({ error: 'Incorrect password.' });
        return;
      }

      if (check.needsUpgrade && password) {
        user.passwordHash = hashPassword(password);
      }

      const token = createSessionToken(db, user.id);
      await persistDb(db);

      res.json({ user: sanitizeUser(user), token });
    } catch (error) {
      console.error('Sign in error:', error);
      res.status(500).json({ error: 'Error signing in via local database.' });
    }
  });

  app.post('/api/auth/reset-password', async (req: Request, res: Response) => {
    try {
      const body = (req.body || {}) as { identifier?: unknown; newPassword?: unknown };
      const identifier = typeof body.identifier === 'string' ? body.identifier.trim() : '';
      const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';

      if (!identifier) {
        res.status(400).json({ error: 'Please enter your email or @username.' });
        return;
      }
      if (newPassword.length < 6) {
        res.status(400).json({ error: 'New password must be at least 6 characters.' });
        return;
      }

      const db = await ensureDbLoaded();
      const user = findUserByIdentifier(db, identifier);
      if (!user) {
        res.status(404).json({ error: 'No account found with that email or @handle.' });
        return;
      }

      user.passwordHash = hashPassword(newPassword);
      const token = createSessionToken(db, user.id);
      await persistDb(db);

      res.json({ user: sanitizeUser(user), token });
    } catch (error) {
      console.error('Reset password error:', error);
      res.status(500).json({ error: 'Failed to update password in local database.' });
    }
  });

  app.get('/api/auth/session', async (req: Request, res: Response) => {
    try {
      const db = await ensureDbLoaded();
      const user = getAuthenticatedUser(db, req);
      if (!user) {
        res.status(401).json({ user: null });
        return;
      }
      res.json({ user: sanitizeUser(user) });
    } catch {
      res.status(500).json({ user: null });
    }
  });

  app.post('/api/auth/signout', async (req: Request, res: Response) => {
    try {
      const rawToken = extractBearerToken(req);
      if (rawToken) {
        const db = await ensureDbLoaded();
        const tokenHash = hashToken(rawToken);
        const before = db.sessions.length;
        db.sessions = db.sessions.filter(s => s.tokenHash !== tokenHash);
        if (db.sessions.length !== before) {
          await persistDb(db);
        }
      }
      res.json({ ok: true });
    } catch {
      res.status(500).json({ ok: false });
    }
  });

  // --- Local Database Endpoints ---
  app.get('/api/db/snapshot', async (_req: Request, res: Response) => {
    try {
      const db = await ensureDbLoaded();
      res.json(sanitizeSnapshot(db));
    } catch (error) {
      console.error('Failed to load local database snapshot:', error);
      res.status(500).json({ error: 'Failed to read local database.' });
    }
  });

  app.post('/api/db/migrate', async (req: Request, res: Response) => {
    try {
      const body = req.body as Record<string, unknown>;
      if (!body || typeof body !== 'object') {
        res.status(400).json({ error: 'Invalid migration payload.' });
        return;
      }

      const db = await ensureDbLoaded();
      let changed = false;

      for (const collection of ALLOWED_COLLECTIONS) {
        const incoming = body[collection];
        if (!Array.isArray(incoming)) continue;
        const deletedSet = new Set(db.deletedIds[collection] || []);
        const existingIds = new Set(db[collection].map(item => item.id));

        for (const rawItem of incoming) {
          if (!rawItem || typeof rawItem !== 'object') continue;
          const record = { ...(rawItem as BaseRecord) };
          if (typeof record.id !== 'string' || !record.id.trim()) continue;
          if (deletedSet.has(record.id) || existingIds.has(record.id)) continue;

          if (
            collection === 'users' &&
            typeof record.passwordHash === 'string' &&
            record.passwordHash &&
            !record.passwordHash.startsWith('scrypt:')
          ) {
            record.passwordHash = hashPassword(record.passwordHash);
          }

          db[collection].push(record);
          existingIds.add(record.id);
          changed = true;
        }
      }

      const incomingPrefs = body.preferences as LocalDatabaseState['preferences'] | undefined;
      if (incomingPrefs && typeof incomingPrefs === 'object') {
        if (!db.preferences.theme && (incomingPrefs.theme === 'dark' || incomingPrefs.theme === 'light')) {
          db.preferences.theme = incomingPrefs.theme;
          changed = true;
        }
        if (
          !db.preferences.adminTheme &&
          (incomingPrefs.adminTheme === 'dark' || incomingPrefs.adminTheme === 'light')
        ) {
          db.preferences.adminTheme = incomingPrefs.adminTheme;
          changed = true;
        }
        if (!db.preferences.adminPinHash && typeof incomingPrefs.adminPinHash === 'string') {
          db.preferences.adminPinHash = incomingPrefs.adminPinHash;
          changed = true;
        }
        if (incomingPrefs.savedContactsByUser && typeof incomingPrefs.savedContactsByUser === 'object') {
          const currentMap = db.preferences.savedContactsByUser || {};
          for (const [uid, contacts] of Object.entries(incomingPrefs.savedContactsByUser)) {
            if (!currentMap[uid] && Array.isArray(contacts)) {
              currentMap[uid] = contacts.filter((c): c is string => typeof c === 'string');
              changed = true;
            }
          }
          db.preferences.savedContactsByUser = currentMap;
        }
      }

      if (changed) {
        pruneExpiredDataInPlace(db);
        await persistDb(db);
      }

      res.json(sanitizeSnapshot(db));
    } catch (error) {
      console.error('Migration error:', error);
      res.status(500).json({ error: 'Failed to migrate records into local database.' });
    }
  });

  app.post('/api/db/claim-admin-pin', async (req: Request, res: Response) => {
    try {
      const { pin } = (req.body || {}) as { pin?: unknown };
      const cleaned = typeof pin === 'string' ? pin.trim() : '';
      if (cleaned.length < 4) {
        res.status(400).json({ error: 'Passcode must be at least 4 characters.' });
        return;
      }

      const db = await ensureDbLoaded();
      if (isAdminPasscodeConfigured(db)) {
        res.status(409).json({ error: 'Admin passcode is already configured.' });
        return;
      }

      db.preferences.adminPinHash = hashPassword(cleaned);
      const adminToken = createAdminSessionToken(db);
      await persistDb(db);

      res.json({ ok: true, adminToken });
    } catch {
      res.status(500).json({ error: 'Failed to set admin passcode.' });
    }
  });

  app.post('/api/db/verify-admin-pin', async (req: Request, res: Response) => {
    try {
      const { pin } = (req.body || {}) as { pin?: unknown };
      if (typeof pin !== 'string') {
        res.status(400).json({ valid: false });
        return;
      }
      const cleaned = pin.trim();
      const db = await ensureDbLoaded();

      const envPasscode = process.env.ADMIN_PASSCODE?.trim();
      if (envPasscode) {
        const valid = timingSafeSha256Match(cleaned, envPasscode);
        if (!valid) {
          res.json({ valid: false });
          return;
        }
        const adminToken = createAdminSessionToken(db);
        await persistDb(db);
        res.json({ valid: true, adminToken });
        return;
      }

      const storedHash = db.preferences.adminPinHash || '';
      if (!storedHash) {
        res.status(409).json({ valid: false, error: 'Admin passcode has not been claimed yet.' });
        return;
      }

      let valid = false;
      if (storedHash.startsWith('scrypt:')) {
        valid = verifyPassword(cleaned, storedHash).valid;
      } else {
        const legacySha256 = crypto.createHash('sha256').update(cleaned).digest('hex');
        valid = timingSafeSha256Match(legacySha256, storedHash);
        if (valid) {
          db.preferences.adminPinHash = hashPassword(cleaned);
        }
      }

      if (!valid) {
        res.json({ valid: false });
        return;
      }

      const adminToken = createAdminSessionToken(db);
      await persistDb(db);
      res.json({ valid: true, adminToken });
    } catch {
      res.status(500).json({ valid: false });
    }
  });

  app.put('/api/db/preferences', async (req: Request, res: Response) => {
    try {
      const body = req.body as Record<string, unknown>;
      if (!body || typeof body !== 'object') {
        res.status(400).json({ error: 'Invalid preferences payload.' });
        return;
      }

      const db = await ensureDbLoaded();
      const sessionUser = getAuthenticatedUser(db, req);
      const isAdmin = isAuthenticatedAdmin(db, req);
      const nextPrefs = { ...db.preferences };

      if (body.theme === 'dark' || body.theme === 'light') {
        nextPrefs.theme = body.theme;
      }
      if (body.adminTheme === 'dark' || body.adminTheme === 'light') {
        if (!isAdmin && isAdminPasscodeConfigured(db)) {
          res.status(401).json({ error: 'Admin authorization required.' });
          return;
        }
        nextPrefs.adminTheme = body.adminTheme;
      }
      if (typeof body.adminPin === 'string') {
        if (!isAdmin) {
          res.status(401).json({ error: 'Admin authorization required to change passcode.' });
          return;
        }
        const cleaned = body.adminPin.trim();
        nextPrefs.adminPinHash = cleaned ? hashPassword(cleaned) : '';
      }
      if (body.savedContactsByUser && typeof body.savedContactsByUser === 'object') {
        if (!sessionUser && !isAdmin) {
          res.status(401).json({ error: 'Sign in required to save contacts.' });
          return;
        }
        const incomingContacts = body.savedContactsByUser as Record<string, string[]>;
        const currentMap = { ...(nextPrefs.savedContactsByUser || {}) };
        for (const [uid, list] of Object.entries(incomingContacts)) {
          if (isAdmin || sessionUser?.id === uid) {
            if (Array.isArray(list)) {
              currentMap[uid] = list.filter((c): c is string => typeof c === 'string');
            }
          }
        }
        nextPrefs.savedContactsByUser = currentMap;
      }

      db.preferences = nextPrefs;
      await persistDb(db);
      res.json({
        ok: true,
        preferences: {
          theme: db.preferences.theme,
          adminTheme: db.preferences.adminTheme,
          savedContactsByUser: db.preferences.savedContactsByUser,
          hasAdminPin: isAdminPasscodeConfigured(db)
        }
      });
    } catch (error) {
      console.error('Failed to save preferences:', error);
      res.status(500).json({ error: 'Failed to update preferences.' });
    }
  });

  app.put('/api/db/:collection', async (req: Request, res: Response) => {
    try {
      const collection = req.params.collection as CollectionName;
      if (!ALLOWED_COLLECTIONS.has(collection)) {
        res.status(400).json({ error: 'Invalid database collection.' });
        return;
      }

      const db = await ensureDbLoaded();
      const sessionUser = getAuthenticatedUser(db, req);
      const isAdmin = isAuthenticatedAdmin(db, req);

      if (collection !== 'analyticsEvents' && !sessionUser && !isAdmin) {
        res.status(401).json({ error: 'Please sign in to save changes.' });
        return;
      }

      const body = req.body as { record?: unknown; records?: unknown };

      const saveSafeRecord = (incoming: BaseRecord) => {
        if (collection === 'users') {
          const existing = db.users.find(u => u.id === incoming.id);
          const { passwordHash: _ignored, ...safeIncoming } = incoming;
          if (!isAdmin && sessionUser && existing && existing.id !== sessionUser.id) {
            // Non-admin user can only update social follow counters on another account
            const updated: BaseRecord = {
              ...existing,
              followersCount:
                typeof safeIncoming.followersCount === 'number'
                  ? safeIncoming.followersCount
                  : existing.followersCount
            };
            upsertRecord(db, 'users', updated);
            return;
          }
          const merged: BaseRecord = existing
            ? {
                ...existing,
                ...safeIncoming,
                passwordHash: existing.passwordHash
              }
            : safeIncoming;
          upsertRecord(db, 'users', merged);
          return;
        }
        upsertRecord(db, collection, incoming);
      };

      if (Array.isArray(body?.records)) {
        for (const item of body.records) {
          if (item && typeof item === 'object' && typeof (item as BaseRecord).id === 'string') {
            saveSafeRecord(item as BaseRecord);
          }
        }
        if (collection === 'stories') pruneExpiredDataInPlace(db);
        await persistDb(db);
        res.json({ ok: true });
        return;
      }

      const record = (body?.record ?? body) as BaseRecord | undefined;
      if (!record || typeof record !== 'object' || typeof record.id !== 'string' || !record.id.trim()) {
        res.status(400).json({ error: 'A valid record with a string id is required.' });
        return;
      }

      saveSafeRecord(record);
      if (collection === 'stories') pruneExpiredDataInPlace(db);
      await persistDb(db);
      res.json({ ok: true, id: record.id });
    } catch (error) {
      console.error('Failed to save record:', error);
      res.status(500).json({ error: 'Failed to save record to local database.' });
    }
  });

  app.delete('/api/db/:collection/:id', async (req: Request, res: Response) => {
    try {
      const collection = req.params.collection as CollectionName;
      const id = req.params.id;
      if (!ALLOWED_COLLECTIONS.has(collection)) {
        res.status(400).json({ error: 'Invalid database collection.' });
        return;
      }
      if (typeof id !== 'string' || !id.trim()) {
        res.status(400).json({ error: 'Record id is required.' });
        return;
      }

      const db = await ensureDbLoaded();
      const sessionUser = getAuthenticatedUser(db, req);
      const isAdmin = isAuthenticatedAdmin(db, req);

      if (!sessionUser && !isAdmin) {
        res.status(401).json({ error: 'Please sign in to delete records.' });
        return;
      }

      const existing = db[collection].find(item => item.id === id);
      if (existing && !isAdmin && sessionUser) {
        const ownerId = getRecordOwnerId(collection, existing);
        if (ownerId && ownerId !== sessionUser.id) {
          res.status(403).json({ error: 'You do not have permission to delete this record.' });
          return;
        }
      }

      markDeleted(db, collection, id);
      db[collection] = db[collection].filter(item => item.id !== id);

      if (collection === 'posts') {
        db.comments = db.comments.filter(comment => comment.postId !== id);
      }

      await persistDb(db);
      res.json({ ok: true });
    } catch (error) {
      console.error('Failed to delete record:', error);
      res.status(500).json({ error: 'Failed to delete record from local database.' });
    }
  });

  // --- Server-Side Image Content Moderation (Gemini Vision) ---
  app.post('/api/moderate-image', async (req: Request, res: Response) => {
    try {
      const { imageDataUrl, context } = (req.body || {}) as {
        imageDataUrl?: unknown;
        context?: unknown;
      };

      if (typeof imageDataUrl !== 'string' || !imageDataUrl.trim()) {
        res.status(400).json({ allowed: false, error: 'Image payload is required.' });
        return;
      }

      const match = IMAGE_DATA_URL_REGEX.exec(imageDataUrl.trim());
      if (!match) {
        res.status(400).json({
          allowed: false,
          error: 'Unsupported image format. Please upload a PNG, JPEG, WebP, or GIF image.'
        });
        return;
      }

      const rawMime = match[1].toLowerCase();
      const mimeType = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;
      const base64Data = match[2];
      const estimatedBytes = Math.floor((base64Data.length * 3) / 4);
      if (estimatedBytes <= 0 || estimatedBytes > MAX_IMAGE_BYTES) {
        res.status(400).json({
          allowed: false,
          error: 'Image exceeds the 12MB upload limit.'
        });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          allowed: false,
          error: 'Image safety moderation requires GEMINI_API_KEY in Settings > Secrets.'
        });
        return;
      }

      const uploadSurface = typeof context === 'string' && context.trim() ? context.trim() : 'user upload';

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: base64Data
              }
            },
            {
              text: `Evaluate whether this uploaded image (${uploadSurface}) is appropriate for a general public social media platform.`
            }
          ]
        },
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            'You are a strict yet fair image safety moderator for a general social media app. ' +
            'Set allowed=false if the image depicts explicit nudity or sexual content, sexually suggestive adult content, ' +
            'graphic violence, gore, blood/injuries, self-harm or suicide encouragement, hate symbols, slurs, harassment/abuse, ' +
            'CSAM, illegal drugs paraphernalia/manufacture, or dangerous weapon threats. ' +
            'Set allowed=true for normal everyday photos, portraits, fashion, food, art, architecture, nature, pets, memes, screenshots, and brand graphics. ' +
            'Respond only with the JSON schema.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              allowed: {
                type: Type.BOOLEAN,
                description: 'True when the image is safe and appropriate for public upload, false otherwise.'
              },
              category: {
                type: Type.STRING,
                description:
                  'One of: safe, nudity_sexual, violence_gore, hate_harassment, self_harm, illegal_dangerous, other_inappropriate'
              },
              reason: {
                type: Type.STRING,
                description: 'Short, neutral user-facing explanation of the decision.'
              }
            },
            required: ['allowed', 'category', 'reason']
          }
        }
      });

      const blockReason = response.promptFeedback?.blockReason;
      const finishReason = response.candidates?.[0]?.finishReason;
      if (blockReason || finishReason === 'SAFETY' || finishReason === 'PROHIBITED_CONTENT') {
        res.json({
          allowed: false,
          category: 'safety_blocked',
          reason: 'This image violates community safety guidelines and cannot be uploaded.'
        });
        return;
      }

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({
          allowed: false,
          error: 'Image moderation returned an empty response. Please try again.'
        });
        return;
      }

      const parsed = JSON.parse(rawText) as {
        allowed?: boolean;
        category?: string;
        reason?: string;
      };

      const allowed = parsed.allowed === true;
      res.json({
        allowed,
        category: parsed.category || (allowed ? 'safe' : 'other_inappropriate'),
        reason:
          parsed.reason ||
          (allowed
            ? 'Image passed safety check.'
            : 'This image was flagged as inappropriate and cannot be uploaded.')
      });
    } catch (error) {
      console.error('Image moderation API error:', error);
      const message =
        error instanceof Error && error.message
          ? error.message
          : 'Unable to verify image safety right now.';
      res.status(500).json({
        allowed: false,
        error: `Image moderation check failed: ${message}`
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'custom'
    });

    app.use(vite.middlewares);

    app.get('*', async (req: Request, res: Response, next: NextFunction) => {
      if (req.path.startsWith('/api/') || path.extname(req.path)) {
        next();
        return;
      }
      try {
        const indexTemplate = await fs.readFile(path.resolve(process.cwd(), 'index.html'), 'utf8');
        const seoHtml = applySeoToHtml(indexTemplate, req);
        const transformed = await vite.transformIndexHtml(req.originalUrl, seoHtml);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(transformed);
      } catch (error) {
        vite.ssrFixStacktrace(error as Error);
        next(error);
      }
    });
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir, { index: false }));
    app.get('*', async (req: Request, res: Response) => {
      try {
        const indexTemplate = await fs.readFile(path.resolve(distDir, 'index.html'), 'utf8');
        const seoHtml = applySeoToHtml(indexTemplate, req);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(seoHtml);
      } catch {
        res.sendFile(path.resolve(distDir, 'index.html'));
      }
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Loopora server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch(err => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
