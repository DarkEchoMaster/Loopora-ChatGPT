# Loopora Cloudflare Pages deployment

- Production Pages project: `loopora`
- Production branch: `cloudflare-d1-migration`
- Build command: `npm run build`
- Build output: `dist`
- D1 binding: `DB` → `loopora-production`

## Database

Apply migrations in order from `migrations/`. The current initial migration creates the D1 record, session, admin-session, preference, and deletion tables. The Pages API stores the existing Loopora record shapes as JSON in D1 so the frontend's current `/api/db/*` contract remains intact.

## API notes

Account registration, sign-in, session validation, profile records, posts, comments, stories, conversations, notifications, communities, drafts, bookmarks, analytics, preferences, and admin PIN sessions use D1.

Password changes require an authenticated session. This avoids the old unauthenticated password-reset-by-identifier behavior. Add any optional AI moderation secrets as Pages Functions secrets before enabling a moderation endpoint.
