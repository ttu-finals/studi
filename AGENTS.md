# Agent instructions (Studi)

These apply to any coding agent working in this repo (Claude Code, Codex, Cursor and others).

## Start of a session

1. Read [`docs/CONTEXT.md`](docs/CONTEXT.md) (project map) and [`docs/HANDOVER.md`](docs/HANDOVER.md) (current state and next steps). Trust them over re-exploring the repo; open code only for the task at hand.
2. If something in them turns out to be wrong, fix the doc as part of your change.
3. Before writing Next.js code, read [`web/AGENTS.md`](web/AGENTS.md): this Next.js version differs from what models were trained on.

## Keeping the context docs current (required)

After **every** prompt that changes anything (code, migrations, config, dependencies, deployment, or a decision the owner makes), and before ending your turn:

- **`docs/HANDOVER.md`, always:**
  - update "Now" (status, branch and working tree, in progress, last verification with real results);
  - add one work-log line at the top (date, commit hash if committed, what changed and why);
  - adjust "Next steps" and "Open decisions".
  - Keep about the last 15 log entries; fold older ones into a single summary line.
- **`docs/CONTEXT.md`, when facts in it change:** stack or versions, repo layout, tables, functions or limits, routes, env vars, commands, conventions or gotchas. Update the "Last verified" line when you check it against the code.
- Keep both concise: facts, paths and commands, not narrative. Never put secret values in them (names of env vars and secrets are fine).
- Questions that change nothing (explanations, reviews with no edits) need no update.

A Claude Code Stop hook (`.claude/hooks/require-handover.sh`) blocks finishing a turn while files changed after the last `HANDOVER.md` update. Other agents must follow the rule by hand.

## Guardrails

- Commit or push only when the owner asks. Use the repo-local git identity; never the global work identity or its credentials. Push over SSH to `ttu-finals/studi`.
- Production changes (`supabase db push --remote`, Vercel env, Supabase dashboard settings) need the owner's approval each time. Push migrations before the code that depends on them.
- Never read or print `web/production-secrets.env`, `web/.env.local` or `web/supabase/.env`, except when the owner asks.
- Supabase org "ADK" also holds an unrelated project ("Hotel Studio"). Never touch it.
