# Studi: handover

The live state of the work: read this to pick up where the last session (or another agent) stopped. The project map is in [`CONTEXT.md`](CONTEXT.md). **Update this file after every change**, in the same turn as the change (rules: [`AGENTS.md`](../AGENTS.md)).

## Now

- **Status:** all migration phases (0–5) are done. Production is live at https://studi-eosin.vercel.app and the owner confirmed Google sign-in, upload, chat and quizzes work there. After the plan, these were added: Free/Premium plans, revision quizzes, progress insights, an offline library, an onboarding tour, and polish.
- **Branch:** `main`, pushed to `origin`. Working tree clean (apart from the owner's untracked `.vscode/`).
- **In progress:** nothing.
- **Last verified (2026-12-11, local):** `pnpm typecheck` ✅ · `pnpm lint` ✅ · `pnpm test`: 100 passed and 19 skipped (live and integration suites need opt-in or the local stack). pgTAP tests and the smoke test were not re-run this session.

## Next steps (in priority order)

1. **Install on real phones:** Android (Chrome install button) and iOS (Share → Add to Home Screen). This has never been tried on a device; it was only checked in headless Chrome.
2. **Owner review of choices made without review** (see below). Change any the owner rejects.
3. **Billing:** when the pilot ends, replace the self-serve `set_my_plan` upgrade with real checkout (likely Paystack or Mobile Money). `premium_waitlist_at` records who upgraded during the pilot.
4. Optional cleanup: the owner may delete the stray Vercel-made repo copy `Acekhing/studi` (production is linked to `ttu-finals/studi`).
5. End-to-end tests with Playwright (planned, not started).

## Open decisions and things to watch

Choices the owner has **not reviewed yet**:
- Ingestion: fixes to the Pasco Q/Ans regexes, a 6,000-character chunk cap, packing handout and manual paragraphs to about 1,500 characters, and a pdf.js CropBox workaround.
- Chat: default model `gemini-3.5-flash`; the quota lives in a separate `chat_requests` table; follow-up retrieval adds a second query that combines in the previous question; the prompt forbids LaTeX.
- PWA: a hand-written `sw.js` instead of Serwist, `experimental.useOffline`, and installability checked with Chrome's own test.

Watch for:
- The Supabase free project pauses after 7 days without activity. Restore it before demos.
- Gemini free-tier rate limits slow ingestion of large PDFs. This is expected, and the UI shows progress.

## Work log (newest first; keep about the last 15 entries and fold older ones into one line)

- **2026-12-11:** Added `docs/CONTEXT.md`, this file, root `AGENTS.md` and `CLAUDE.md` (which loads the docs into every Claude Code session), and the `.claude/` Stop hook that blocks finishing a turn when the project changed but `HANDOVER.md` didn't. Updated the status line of `PWA_MIGRATION_PLAN.md`. No app code changed. Committed ("Add agent context, handover docs and a handover Stop hook") and pushed. The hook takes effect in a session after `/hooks` or a restart.
- **2026-12-10** (`04f1f63`): Quizzes page order: progress first, then a new quiz, then revise your mistakes.
- **2026-12-10** (`bd5fc53`): Onboarding: a first-run walk-through and a checklist that ticks itself off.
- **2026-12-10** (`b9a30fd`): Insights: revise-my-mistakes quizzes, mastery per document and topic.
- **2026-12-10** (`93a964f`): Offline reading of recent chats and saved documents.
- **2026-12-10** (`224f7c4`): Friendlier errors and recovery when the connection drops mid-answer.
- **2026-12-10** (`d56b39f`, `0880203`): Empty states, skeletons and transitions; a clearer chats list.
- **2026-12-10** (`0771e7d`, `5608267`, `f052633`): Progress insights, revision quizzes (Premium), Free/Premium plans with instant switching, Account page and phone bottom nav.
- **2026-12-10** (`18acbd6`, `14a97a5`, `ee58085`, `88a5246`, `d3e6842`): Searchable school picker, technical universities added, brand palette, font and icon from the pitch deck, new sign-in and home screens.
- **2026-12-10** (`b2b6797` → `cea062a`): Phases 0–5. Scaffolded, built schema and RLS, ported ingestion with golden tests, built chat and the PWA, cut over to production, and removed the .NET and Android code (tag `legacy-dotnet-android`). Production incidents fixed: the auth Site URL was left at localhost, and a masked `SUPABASE_SECRET_KEY` had been pasted.

## How to resume

1. Read `CONTEXT.md`, then the "Now" and "Next steps" sections here.
2. `cd web && pnpm install`, then `pnpm typecheck && pnpm lint && pnpm test` to confirm a green baseline.
3. For database work, start Docker and run `pnpm db start`, then `pnpm db test db`.
4. Before touching production (migrations, Vercel env, Supabase dashboard), get the owner's approval.
