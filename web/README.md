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

## Document ingestion

Upload flow: the browser checks the file (≤ 50 MB, starts with `%PDF-`), uploads the PDF straight to Storage, extracts text with pdf.js (page by page, with progress) and uploads it as `.txt`. The server then cleans and chunks the text (`lib/ingest/`), stores the chunks and embeds them in batches of 100 with Gemini (`gemini-embedding-001`, 768 dims).

Embedding is resumable: progress lives in the database, a lease stops two runners working on one document, and a 429 pauses the document until its retry time. Work continues from:
- `after()` right after upload, and
- `pg_cron` every minute → `pg_net` → `POST /api/ingest/tick` (only while documents are waiting).

The tick needs two Vault secrets in each Supabase environment (SQL editor):
```sql
select vault.create_secret('https://<your-app>/api/ingest/tick', 'ingest_tick_url');
select vault.create_secret('<same value as CRON_SECRET>', 'cron_secret');
```
Locally the URL is `http://host.docker.internal:3000/api/ingest/tick` (the database runs in Docker).

Golden tests (`tests/golden/`) check the TypeScript cleaner/chunkers against outputs of the original .NET code. Real-PDF fixtures go in `tests/golden/private/` (gitignored). The generator, `tools/GoldenDump`, was removed with the .NET code; to make new fixtures, check out the `legacy-dotnet-android` tag and run
`dotnet run --project tools/GoldenDump -- pdf <file.pdf> <out-dir>` there.

## Chat

`POST /api/chat` (signed-in, streamed): the question and the previous user question are embedded (`RETRIEVAL_QUERY`) and matched against the user's own chunks with `match_chunks` (HNSW, cosine, runs under RLS so only the caller's documents are searched). The top 8 passages go to Gemini (`GEMINI_CHAT_MODEL`, default `gemini-3.5-flash`) with the last 6 messages; the answer streams back with numbered sources and is saved with them. Each user gets 20 questions per 10 minutes (`consume_chat_quota`); over that the route returns 429 with `Retry-After`.

Live end-to-end test (uses Gemini quota): `pnpm build && pnpm start`, then `RUN_GEMINI_LIVE=1 pnpm vitest run tests/chat.live.test.ts` (set `APP_URL` if the app is not on port 3000).

## Installable app (PWA)

- `app/manifest.ts`, icons in `public/icons/` (sources: `icon.svg`, `icon-maskable.svg`), `app/apple-icon.png`, `app/icon.svg`.
- `public/sw.js` is a small hand-written service worker, registered in production only (`components/pwa/register-service-worker.tsx`). It caches the content-hashed `/_next/static` files, the icons and an `/offline` page, and nothing else: pages, RSC payloads, `/api` and `/auth` always go to the network, so no user data is stored on the device. Its URL carries the build id, so each deploy installs a fresh worker.
- `experimental.useOffline` keeps navigations and Server Actions pending while offline and retries them; `components/pwa/offline-banner.tsx` says so.
- Install: Chrome/Edge/Android get an "Install app" button; on iOS the button explains Share → Add to Home Screen.
- Sessions: `proxy.ts` sends signed-out page requests to `/login?next=…`. Server Actions check the session themselves (`requireUser()`) so their redirect reaches the client; `/api/chat` 401s send the browser to sign-in; `SessionWatcher` reacts to a session ending in the browser.

Lighthouse no longer has a PWA category (removed in Lighthouse 12). Check installability in Chrome DevTools → Application → Manifest, which runs the same test Chrome uses before offering to install.

## Deploying (Supabase + Vercel)

Pick one region for both, close to users: functions query the database many times per request.

Production: https://studi-eosin.vercel.app. Supabase project `studi` (ref `leowskmacvgszrofkcxd`, `eu-west-1`) in the ADK organization; Vercel functions in `dub1`. Production secrets are in `web/production-secrets.env` on the machine that set it up (gitignored). Don't name it `.env.production.local`: `next build`/`next start` would load it and point local builds at production.

1. **Supabase project.** Create it (dashboard, or `pnpm supabase projects create studi --org-id … --region … --db-password …`), then from `web/`:
   ```sh
   SUPABASE_DB_PASSWORD=… APP_URL=https://<production-domain> CRON_SECRET=$(openssl rand -hex 32) scripts/setup-hosted.sh <project-ref>
   ```
   It links the project, pushes the migrations and stores the Vault secrets the ingestion tick needs. Keep the `CRON_SECRET` for step 4. Safe to re-run (for example after the domain changes).
2. **Google OAuth client** (Google Cloud Console → APIs & Services → Credentials → OAuth client ID, type *Web application*). Authorized redirect URIs: `https://<project-ref>.supabase.co/auth/v1/callback` (and `http://127.0.0.1:54321/auth/v1/callback` for local sign-in). Consent screen: External, publish it (the basic profile and email scopes need no review).
3. **Supabase Auth** (dashboard → Authentication):
   - Sign In / Providers: enable Google with the client id and secret; disable Email and Phone.
   - URL Configuration: Site URL = `https://<production-domain>`; Redirect URLs = `https://<production-domain>/**`, `https://*-<vercel-team>.vercel.app/**` (previews), `http://localhost:3000/**`.
4. **Vercel project** from the GitHub repo, root directory `web`, Functions region matching Supabase (`vercel.json` pins `dub1`, next to Supabase `eu-west-1`; change both together). Environment variables for Production and Preview:
   `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` (Supabase → Project Settings → API Keys), `GOOGLE_GENERATIVE_AI_API_KEY`, `CRON_SECRET`; optionally `GEMINI_CHAT_MODEL`.
5. **Smoke test** the deployment (checks pages, PWA files, API protection, the tick secret and that Supabase sends sign-in to Google):
   ```sh
   SMOKE_URL=https://<production-domain> CRON_SECRET=… NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=… pnpm vitest run tests/smoke.test.ts
   ```
   Then by hand: sign in with Google, pick a school, upload a PDF, ask a question, install the app on a phone.

Free Supabase projects pause after a week without activity; restore from the dashboard before a demo.

## Scripts

| Command | What |
|---|---|
| `pnpm dev` / `pnpm build` | Next.js |
| `pnpm test` | Vitest: unit, golden and (with the local stack running) ingestion integration tests |
| `pnpm typecheck` / `pnpm lint` | Types and ESLint |
| `pnpm db <cmd>` | Supabase CLI (`start`, `stop`, `status`, `migration new`, `db reset`) |
| `pnpm db test db` | pgTAP RLS tests (`supabase/tests/database/`) — needs the local stack |
| `pnpm gen:types` | Regenerate `lib/supabase/database.types.ts` after a migration |
