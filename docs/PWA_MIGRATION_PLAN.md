# RagApi → PWA: Architecture and Migration Plan

Status: Phases 0 (code), 1–4 done; Phase 5 in progress (2026-12-10): Supabase production project created and migrated, old code removed (tag `legacy-dotnet-android`). Production: https://studi-eosin.vercel.app (Vercel, from `ttu-finals/studi` `main`), smoke test passed. Waiting on: a real Google sign-in, upload and question, and installing on phones — app lives in `web/` on `main`.

## 0. Decisions

| Area | Decision |
|---|---|
| Framework | Next.js 16 (App Router, Turbopack, `proxy.ts`) |
| UI | Tailwind CSS 4 + shadcn/ui |
| Backend services | Supabase: Postgres + pgvector, Auth, Storage, RLS, Realtime, `pg_cron` + `pg_net` |
| Auth | Google sign-in only (no phone OTP for the MVP) |
| Hosting | Vercel Hobby (non-commercial educational project) |
| LLM / embeddings | Gemini via the Vercel AI SDK; `gemini-embedding-001` at 768 dims stored as `halfvec(768)` |
| Tests | Vitest (unit), pgTAP (RLS), Playwright later (end-to-end) |
| Old system | .NET API and Android app are discarded after cut-over; no data migration |

## 1. Architecture

```
┌──────────────────────── Browser (PWA) ────────────────────────┐
│ Next.js App Router UI (shadcn/ui)                             │
│ pdf.js in a Web Worker → extracts text page by page           │
│ supabase-js (user session) → Storage uploads, reads under RLS │
└───────────────┬───────────────────────────────┬───────────────┘
                │ server actions / route handlers│ direct (RLS)
┌───────────────▼────────────── Vercel ─────────▼───────────────┐
│ /api/chat         streaming answers (AI SDK + Gemini)         │
│ actions           create document, start ingestion            │
│ /api/ingest/tick  embeds pending chunks in batches            │
│ proxy.ts          refreshes the Supabase session              │
└───────┬───────────────────────────────────────┬───────────────┘
        │ Gemini API (key stays on the server)  │
┌───────▼───────────────── Supabase ────────────▼───────────────┐
│ Auth (Google) · Postgres + pgvector · Storage (private)       │
│ RLS on every table · match_chunks() search function           │
│ pg_cron + pg_net → calls /api/ingest/tick every minute        │
└───────────────────────────────────────────────────────────────┘
```

Vercel Hobby cron jobs run at most once a day, so Supabase `pg_cron` (every minute, free) is the scheduler that keeps ingestion moving, calling the app through `pg_net`.

## 2. Data model (`public` schema)

| Table | Key columns | Notes |
|---|---|---|
| `profiles` | `id` (= `auth.users.id`), `display_name`, `avatar_url`, `school_id` | Created by a trigger on sign-up from the Google profile |
| `schools` | `id`, `name`, `short_name` | Seeded with the 15 schools from the old `SchoolSeed`; readable by everyone |
| `documents` | `id`, `user_id`, `title`, `type`, `original_file_name`, `pdf_path`, `text_path`, `status`, `error`, `chunk_count`, `embedded_count`, `embedding_model`, `embedding_dims`, `locked_until`, `created_at`, `processed_at` | `type` ∈ Pasco, Handout, OnePager, Manual. `status` ∈ uploading, queued, processing, ready, failed |
| `document_chunks` | `id`, `document_id`, `user_id`, `chunk_index`, `content`, `embedding halfvec(768)` (null until embedded) | HNSW index with `halfvec_cosine_ops`; partial index on rows where `embedding is null` |
| `conversations` | `id`, `user_id`, `title`, `title_is_auto`, `created_at`, `updated_at` | `title_is_auto` stops auto-titling from overwriting a user's own title |
| `messages` | `id`, `conversation_id`, `user_id`, `role`, `content`, `sources jsonb`, `created_at` | |

**RLS**
- Every user-owned table: `user_id = (select auth.uid())` for select, insert, update and delete.
- `document_chunks`: users may select under that rule. Inserts and updates come only from server-side ingestion code using the service-role key (a `server-only` module).

**Storage**
- Private bucket `documents`; object paths `{user_id}/{document_id}.pdf` and `{user_id}/{document_id}.txt`.
- Storage policy: `(storage.foldername(name))[1] = auth.uid()::text`.

**Search function**
```sql
match_chunks(query_embedding halfvec(768), match_count int, document_ids uuid[] default null)
-- security invoker (RLS applies)
-- set hnsw.iterative_scan = 'relaxed_order' (avoids empty results under filtering)
-- only rows with a non-null embedding
```

## 3. Ingestion flow

1. **Browser validation:** file ≤ 50 MB, first bytes are `%PDF-`, title and type present.
2. **Server action** creates the `documents` row (`status = uploading`) and returns its id.
3. **Browser uploads the PDF** directly to Storage (never through Vercel, so the 4.5 MB request-body limit doesn't apply).
4. **pdf.js in a Web Worker** extracts text page by page with a progress bar.
   - No text found (scanned PDF): mark `failed` with "This PDF has no selectable text".
   - Otherwise upload the text as `.txt`.
5. **`startIngestion(id)` server action:**
   - read the text; clean it (port of `PdfTextCleaner`); chunk it with the strategy for its type;
   - insert chunk rows with `embedding = null`;
   - set `status = processing` and `chunk_count`;
   - start the first batch with `after()`.
6. **Batch step** (from `after()` and from the every-minute `pg_cron` tick):
   - claim the document with a `locked_until` lease so two runners never work on the same one;
   - embed up to 100 pending chunks per `batchEmbedContents` call (`taskType: RETRIEVAL_DOCUMENT`, `title`, `outputDimensionality: 768`) and save them;
   - loop until about 240 seconds have passed or nothing is pending;
   - on a 429, stop and leave the remainder for the next tick;
   - when nothing is pending: `status = ready`, `processed_at = now()`.
7. **UI** follows `status` and `embedded_count / chunk_count` through Supabase Realtime (which respects RLS).

Every step can be re-run and progress lives in the database, so restarts and rate limits never strand a document.

## 4. Chat flow: `POST /api/chat` (AI SDK `useChat`)

1. Verify the session.
2. Rate limit with a Postgres function counting the user's messages in a recent window (e.g. 20 per 10 minutes).
3. Save the user's message.
4. Embed the question (`RETRIEVAL_QUERY`, 768 dims) and call `match_chunks` for about 8 chunks.
5. Build the prompt:
   - a system prompt: answer only from the context, and say so when the answer isn't there;
   - the numbered context chunks;
   - the last ~6 messages of the conversation.
6. `streamText` with the Gemini Flash model:
   - model ids come from environment variables;
   - set a small thinking budget so answers aren't truncated.
7. When the answer finishes:
   - save the assistant message with its `sources`;
   - update `conversations.updated_at`;
   - auto-title only if `title_is_auto`;
   - send the sources to the UI with the message.
8. Map Gemini errors to 502, or 503 for 429 (keeping `Retry-After`). Provider messages go to the logs only, never to the client.

The Gemini API key exists only in server code (never `NEXT_PUBLIC_`).

## 5. Project structure

```
app/
  (public)/login/page.tsx          Google sign-in
  auth/callback/route.ts           Supabase OAuth code exchange
  (app)/layout.tsx                 requires a session
  (app)/onboarding/page.tsx        pick a school on first login
  (app)/documents/page.tsx         list, upload, status
  (app)/chat/[id]/page.tsx         conversation
  api/chat/route.ts
  api/ingest/tick/route.ts         checks CRON_SECRET
  manifest.ts
proxy.ts
lib/
  supabase/{browser,server,admin}.ts   admin = service role, server-only
  ingest/clean.ts                      port of PdfTextCleaner
  ingest/chunk/{pasco,handout,onepager,manual,paragraph}.ts
  ingest/embed.ts
  ingest/process-batch.ts
  rag/retrieve.ts  rag/prompt.ts  rag/rate-limit.ts
  pdf/extract.worker.ts
supabase/
  migrations/*.sql   seed.sql   tests/*.sql (pgTAP)
tests/                 Vitest: cleaner, chunkers, prompt
```

## 6. Phases

### Phase 0: Setup
- `git init` the current folder so the .NET code is preserved.
- Create the Supabase project and the Google OAuth client, then publish the consent screen (basic scopes need no Google review).
- Scaffold Next.js 16 with Tailwind 4 and shadcn/ui, link it to Vercel and set the environment variables.
- Set up the Supabase CLI for local development (uses Docker).
- **Exit:** Google sign-in works on localhost and on a Vercel preview.

### Phase 1: Schema, RLS and auth
- Migrations for the tables, indexes, RLS, storage policy, profile trigger and schools seed.
- Onboarding page (pick a school).
- pgTAP tests: user A cannot read user B's rows, chunks or files.
- **Exit:** RLS tests pass.

### Phase 2: Ingestion port
- Golden tests: run the existing .NET `PdfTextCleaner` and chunkers on 3–5 real PDFs of each type, save the outputs, and port to TypeScript until Vitest matches.
- pdf.js worker, upload flow, batch embedding, `pg_cron` tick, status UI.
- **Exit:** a 200-page PDF reaches `ready`, including after waiting out a 429.

### Phase 3: Retrieval and chat
- `match_chunks`, streaming `/api/chat`, conversation list, sources UI, rate limit.
- **Exit:** grounded answers from your own documents, working follow-up questions, and no other users' content in results.

### Phase 4: PWA and polish
- Manifest, icons, install support.
- Serwist service worker caching only the app's own files (never `/api` or `/auth`).
- Error states instead of empty lists; a lapsed session redirects to login.
- **Exit:** installs on Android and iOS; Lighthouse PWA check passes.
- *Done differently:* a hand-written `public/sw.js` instead of Serwist. Serwist's Turbopack route doesn't support `cacheComponents`, and its default caching stores signed-in pages, which would leave one user's documents readable on a shared device. Lighthouse dropped its PWA category, so installability is checked with Chrome's own test (DevTools → Application → Manifest).

### Phase 5: Deploy and cut-over
- Vercel production environment variables.
- Supabase site URL and redirect URLs; point the `pg_cron` tick at the production URL.
- Smoke test.
- No data migration: accounts were phone-based and the embedding size changed, so users sign in fresh and re-upload.
- Tag and archive the .NET and Android code, then remove it.

## 7. Old review findings → resolution

| Old issue | Resolution |
|---|---|
| Mock OTP, committed JWT secret, no OTP attempt limit | Gone (Supabase Auth with Google) |
| Documents stranded on restart; 429 fails the whole document | Resumable batch ingestion (§3) |
| Vector search returning few or no results under filtering | `iterative_scan` in `match_chunks` |
| Gemini status codes leaked to clients | Mapped to 502/503 in `/api/chat` |
| Truncated answers, no chat history, ungrounded prompt | §4 |
| User's chat title overwritten | `title_is_auto` |
| Android: tokens in logs and backups, stuck after token expiry | Gone (Supabase sessions refreshed by `proxy.ts`) |

## 8. Risks

- **Gemini free-tier limits** set ingestion speed. Show progress so slow processing doesn't look broken.
- **Supabase free projects pause** after 7 days with no activity. Restore from the dashboard before demos.
- **Model ids change.** Keep them in environment variables and store the embedding model on each document.
- **Serwist with Turbopack:** check early in Phase 4; fall back to `next build --webpack` if needed.
