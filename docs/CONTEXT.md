# Studi: project context

The project map, meant to be read at the start of a session instead of re-exploring the repo. Keep it **true and compact**. Update it in the same change whenever architecture, schema, routes, env vars, commands or conventions change (rules: [`AGENTS.md`](../AGENTS.md)). The current state, recent work and next steps are in [`HANDOVER.md`](HANDOVER.md).

Last verified against the code: 2026-12-11 (commit `04f1f63`).

## 1. What it is

**Studi** is an installable web app (PWA) for students. Users upload their study PDFs (past questions "Pasco", handouts, one-pagers, manuals), ask questions, and get answers grounded **only** in their own documents, with cited passages. Premium users also get AI-generated revision quizzes and progress insights.

- Personal, non-commercial university project (Ghana: TTU and other technical universities). The goal is to run at zero cost.
- It replaced an ASP.NET Core API and an Android app. That code was removed and lives only in git tag `legacy-dotnet-android`. The ignored `src/` and `android/` folders at the repo root are leftover local copies, so ignore them.
- Production: https://studi-eosin.vercel.app (Vercel, deploys from `main` of GitHub `ttu-finals/studi`).
- The original design is in [`PWA_MIGRATION_PLAN.md`](PWA_MIGRATION_PLAN.md). Every phase is done. The plan is history now: this file is the current truth.

## 2. Stack

| Area | Choice |
|---|---|
| App | Next.js **16.5** App Router, React 19.3, Turbopack, `cacheComponents: true`, `proxy.ts` (not `middleware.ts`) |
| UI | Tailwind CSS 4, shadcn/ui (on `@base-ui/react`), lucide icons, `react-markdown` + `remark-gfm` |
| Backend | Supabase: Postgres + pgvector, Auth (Google only), Storage, RLS, Realtime, `pg_cron` + `pg_net`, Vault |
| AI | Gemini through the Vercel AI SDK (`ai` 7, `@ai-sdk/google`, `@ai-sdk/react`). Chat and quizzes use `GEMINI_CHAT_MODEL` (default `gemini-3.5-flash`). Embeddings use `gemini-embedding-001` at 768 dims, stored as `halfvec(768)` |
| PDF | `pdfjs-dist` 6, run in the browser |
| Tests | Vitest (unit, golden, live and integration tests, opt-in), pgTAP (RLS), smoke test against a deployment |
| Package manager | **pnpm** 10, inside `web/` |
| Hosting | Vercel Hobby (functions pinned to `dub1`) and Supabase free (`eu-west-1`) |

**Next.js 16 differs from what models were trained on.** Read `web/AGENTS.md` and `web/node_modules/next/dist/docs/` before using an unfamiliar Next API.

## 3. Repo map

```
README.md                 project intro
AGENTS.md / CLAUDE.md     agent rules (CLAUDE.md imports AGENTS.md and the docs below)
.claude/                  project hooks (Stop hook enforces HANDOVER.md updates)
docs/
  CONTEXT.md              this file
  HANDOVER.md             live status, work log, next steps
  PWA_MIGRATION_PLAN.md   original plan (historical)
  Studi_Pitch_Deck_v2.pptx  source of brand and plan decisions
web/                      the whole app
  app/
    (public)/login/       Google sign-in landing page
    (onboarding)/onboarding/  pick a school (searchable)
    (app)/                signed-in shell: layout, bottom nav, user menu, error boundary
      page.tsx            home (getting-started checklist, welcome tour)
      chat/ chat/[id]/    conversation list and a streaming conversation
      documents/ documents/[id]/  list, upload sheet, reader
      quizzes/ quizzes/[id]/ quizzes/progress/  quizzes (Premium), runner, insights
      account/            plan (Free/Premium switch), sign out
    api/chat/route.ts     streamed RAG answers
    api/ingest/tick/route.ts  pg_cron → embeds pending chunks (checks CRON_SECRET)
    auth/callback/route.ts    OAuth code exchange
    offline/              offline page (precached by the SW)
    manifest.ts, icon.svg, apple-icon.png
  components/             brand, chat, nav, offline, onboarding, pwa, quiz, ui (shadcn)
  lib/
    supabase/{browser,server,admin,proxy}.ts  admin = secret key, server-only
    supabase/database.types.ts                generated (pnpm gen:types)
    ingest/   clean.ts (port of .NET PdfTextCleaner), chunk/*, embed.ts, process-batch.ts, start.ts, limits.ts
    pdf/      browser-side pdf.js extraction (page-text, CropBox workaround)
    rag/      retrieve.ts, prompt.ts, messages.ts, errors.ts, types.ts
    quiz/     generate.ts (Gemini MCQs), review.ts (revise-my-mistakes), insights.ts (mastery), load.ts
    offline/  IndexedDB library (db.ts, sync.ts, use-offline-docs.ts)
    onboarding/flags.ts  per-device localStorage flags
    plans.ts  display copy for Free/Premium (limits live in the DB)
    safe-next.ts  validates ?next= redirects
  proxy.ts                refreshes the Supabase session, sends signed-out pages to /login?next=
  public/sw.js            hand-written service worker
  supabase/migrations/    schema (applied in filename order)
  supabase/tests/database/  pgTAP: rls, ingestion, chat
  tests/                  Vitest
  scripts/setup-hosted.sh  link + push migrations + Vault secrets for a hosted project
```

## 4. Data model (Postgres `public`)

Every user-owned table has RLS `user_id = (select auth.uid())`. Column-level grants limit what users can write (for example only `title` on documents). Status, counts and chunks are written by server code with the secret key.

| Table | Purpose |
|---|---|
| `schools` | Seeded list (old 15 schools plus Ghana's technical universities). Readable by everyone |
| `profiles` | One per auth user (trigger `handle_new_user`): name, avatar, `school_id`, `plan` (`plan_tier`: free/premium), `premium_waitlist_at` |
| `documents` | `type` (pasco/handout/onepager/manual), `status` (uploading → queued → processing → ready, or failed), counts, `locked_until` lease, `pdf_path`/`text_path` |
| `document_chunks` | `content`, `embedding halfvec(768)` (null until embedded). HNSW cosine index plus a partial index on pending rows. Users can only select |
| `conversations` / `messages` | Chats. `title_is_auto`; `messages.sources jsonb` |
| `chat_requests` | Quota ledger kept apart from messages, so deleting chats can't reset the quota |
| `quizzes` | `questions jsonb`, `kind` (`document` from Gemini, or `review` built from missed questions with no AI call), `document_id` |
| `quiz_attempts` | Answers and score. Written only by `submit_quiz_attempt` (scored server-side) |

**Database functions (RPC):** `match_chunks` (security invoker, `hnsw.iterative_scan`), `consume_chat_quota`, `plan_limits(plan)`, `user_plan`, `my_plan`, `set_my_plan` (pilot self-serve upgrade), `join_premium_waitlist`, `submit_quiz_attempt`. Ingestion: `write_document_chunks`, `queue_document`, `claim_document` (lease), `save_chunk_embeddings`, `release_document` (with delay for 429s), `fail_document`, `kick_ingestion` (pg_cron, every minute, calls the tick URL from Vault only when work is waiting).
**Triggers:** `enforce_document_limit`, `enforce_quiz_limit` (Premium only; 20/day document quizzes, 100/day review quizzes).
**Storage:** private bucket `documents`, paths `{user_id}/{document_id}.pdf|.txt`, folder-owner policies.

**Plans** (enforced in the DB; `lib/plans.ts` only mirrors them for display, so keep the two in step):
- Free: 5 docs, 20 MB PDFs, 15 questions per rolling 24h.
- Premium: 100 docs, 50 MB, 200 questions/day, quizzes and insights. Shown at GH₵25/month, but during the pilot there's no payment: users upgrade and downgrade instantly with `set_my_plan`.

## 5. Key flows

**Ingestion.** The browser validates the file (≤ plan limit, `%PDF-`). A server action creates the row. The browser uploads the PDF straight to Storage, extracts text with pdf.js (with progress), and uploads the `.txt`. `startIngestion` cleans and chunks the text by type and inserts the chunks, then `after()` starts embedding. Batches of 100 run for up to about 240 s under a lease, and a 429 pauses the document until its retry time. `pg_cron` → `pg_net` → `/api/ingest/tick` continues the work. The UI follows progress via Realtime. A scanned PDF (no text) fails with a clear message.

**Chat (`POST /api/chat`).** Session check → `consume_chat_quota` (429 with `Retry-After`) → save the user message → embed the question plus the previous user question (`RETRIEVAL_QUERY`) → `match_chunks`, top 8 → prompt (answer only from the context, no LaTeX) with the last 6 messages → `streamText` → save the answer with its sources, auto-title if `title_is_auto`. Gemini errors map to 502, or 503 for a 429. Provider messages are only logged, never sent to the client.

**Quizzes (Premium).** Gemini writes 10 MCQs from 24 sampled passages (each with topic, explanation and excerpt). Answers are scored in `submit_quiz_attempt`. "Revise your mistakes" quizzes are built locally from questions the user missed; a question counts as mastered after 2 right answers in a row. Progress insights give mastery per document and topic.

**Auth.** Google OAuth through Supabase → `/auth/callback` → onboarding (school) if no school is set. `proxy.ts` refreshes sessions. Server actions call `requireUser()` themselves. `SessionWatcher` handles sign-out in other tabs.

**PWA and offline.** `public/sw.js` caches only `/_next/static`, icons and `/offline`. It never caches pages, RSC payloads, `/api` or `/auth`, so no user data is stored on shared devices. Its URL carries the build id. The offline library (IndexedDB, per user, wiped on sign-out or account switch) keeps the 30 most recent chats and any PDFs the user chose to save. `experimental.useOffline` retries navigations and actions once the connection is back.

## 6. Environments and secrets

| | Local | Production |
|---|---|---|
| Supabase | `pnpm db start` (Docker), API on `127.0.0.1:54321` | Project `studi`, ref `leowskmacvgszrofkcxd`, `eu-west-1`, ADK org. **Never touch the other project in that org ("Hotel Studio")** |
| App | `pnpm dev` → localhost:3000 | Vercel, root dir `web`, region `dub1` |
| Env | `web/.env.local`, `web/supabase/.env` | Vercel env vars. A copy is in `web/production-secrets.env` (gitignored, on the owner's machine) |

Env vars: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `GOOGLE_GENERATIVE_AI_API_KEY`, `CRON_SECRET`, and optionally `GEMINI_CHAT_MODEL` and `GEMINI_EMBEDDING_MODEL`. Vault secrets in each Supabase environment: `ingest_tick_url`, `cron_secret`.

## 7. Commands (run in `web/`)

| Command | What it does |
|---|---|
| `pnpm dev` / `pnpm build` / `pnpm start` | Next.js |
| `pnpm test` | Vitest. Live and integration suites skip themselves unless enabled |
| `pnpm typecheck` / `pnpm lint` | `next typegen && tsc --noEmit` / ESLint |
| `pnpm db start\|stop\|status\|db reset` | Local Supabase |
| `pnpm db test db` | pgTAP tests (needs the local stack) |
| `pnpm gen:types` | Regenerate DB types after a migration |
| `RUN_GEMINI_LIVE=1 pnpm vitest run tests/chat.live.test.ts` | Live chat test (uses Gemini quota; app must be running) |
| `SMOKE_URL=… CRON_SECRET=… NEXT_PUBLIC_SUPABASE_URL=… NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=… pnpm vitest run tests/smoke.test.ts` | Production smoke test |

## 8. Conventions and gotchas

- **Migrations:** add a new timestamped file and never edit an applied one. Push to production with `pnpm supabase db push --remote --yes` **before** pushing code that needs the migration, and only after the owner approves. Then run `pnpm gen:types`. The Supabase CLI here runs in "agent mode": hosted writes need `--yes`, and reads need `--read-only`.
- **Secrets:** the Gemini key and `SUPABASE_SECRET_KEY` are server-only (`server-only` import, never `NEXT_PUBLIC_`). Never name the production env file `.env.production.local`, because `next build` would load it.
- **"Invalid API key" from server-side Supabase calls in production:** check first whether `SUPABASE_SECRET_KEY` holds the dashboard's *masked* value (it contains `·`).
- **Limits:** change them in `plan_limits()` (SQL) and in `lib/plans.ts` together.
- **Service worker:** never cache authenticated responses. Serwist was rejected (it doesn't work with `cacheComponents`, and its defaults cache signed-in pages).
- **Golden tests:** the TypeScript cleaner and chunkers must match the .NET outputs in `tests/golden/`. Real-PDF fixtures go in `tests/golden/private/` (gitignored, copyrighted). Regenerate fixtures from the `legacy-dotnet-android` tag.
- **Dev-only noise:** the Next dev overlay's "Date.now() while prerendering" on session pages can be ignored; production builds don't show it.
- **Git:** work on `main`. Remote `git@github.com:ttu-finals/studi.git` over SSH. Use the repo-local personal identity, **never** the global work (Hubtel) identity or credentials. Commit and push only when the owner asks.
- **Style:** commits use short imperative summaries of the user-visible change (see `git log`). UI copy is plain and friendly, aimed at students.
- **Free-tier realities:** Gemini rate limits set how fast ingestion runs, and free Supabase projects pause after 7 days without activity (restore from the dashboard before a demo).
