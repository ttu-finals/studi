# Studi (PWA)

Next.js 16 + Supabase rewrite of RagApi. Plan: [../docs/PWA_MIGRATION_PLAN.md](../docs/PWA_MIGRATION_PLAN.md).

## Local setup

1. **Google OAuth client** (Google Cloud Console → APIs & Services → Credentials → OAuth client ID, type *Web application*):
   - Authorized JavaScript origins: `http://localhost:3000`
   - Authorized redirect URIs:
     - `http://127.0.0.1:54321/auth/v1/callback` (local Supabase)
     - `https://<project-ref>.supabase.co/auth/v1/callback` (hosted Supabase)
   - OAuth consent screen: External, basic scopes (email, profile, openid), then **Publish app**.
2. **Local Supabase** (needs Docker running):
   ```sh
   cp .env.example supabase/.env     # fill SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID / _SECRET
   pnpm db start                     # prints the API URL, publishable and secret keys
   ```
3. **App env:** `cp .env.example .env.local` and fill `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and `SUPABASE_SECRET_KEY` from `pnpm db status`.
4. `pnpm dev` → http://localhost:3000 → *Continue with Google*.

## Database

- Migrations: `supabase/migrations/` (schema, RLS, column grants, storage bucket and policies, schools seed).
- Users can only write the columns they need (e.g. document `title`); status, counts and chunks are written by server code with the secret key.
- Push to the hosted project: `pnpm db link --project-ref <ref>` then `pnpm db db push`.

## Hosted (Supabase + Vercel)

- Supabase dashboard → Authentication → Sign In / Providers → Google: paste client id and secret; disable Email.
- Authentication → URL Configuration: Site URL = production URL; Redirect URLs = `http://localhost:3000/auth/callback`, `https://*-<vercel-team>.vercel.app/auth/callback`, production `/auth/callback`.
- Vercel project root directory: `web`. Env vars: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` (Production + Preview).

## Scripts

| Command | What |
|---|---|
| `pnpm dev` / `pnpm build` | Next.js |
| `pnpm test` | Vitest unit tests (`tests/`) |
| `pnpm typecheck` / `pnpm lint` | Types and ESLint |
| `pnpm db <cmd>` | Supabase CLI (`start`, `stop`, `status`, `migration new`, `db reset`) |
| `pnpm db test db` | pgTAP RLS tests (`supabase/tests/database/`) — needs the local stack |
| `pnpm gen:types` | Regenerate `lib/supabase/database.types.ts` after a migration |
