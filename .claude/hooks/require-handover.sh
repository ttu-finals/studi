#!/usr/bin/env bash
# Stop hook: don't let a turn end while the project has changed but docs/HANDOVER.md hasn't
# caught up. "Changed" means either
#   - an uncommitted file (tracked or new) written after HANDOVER.md was last written, or
#   - a commit made after HANDOVER.md was last written that doesn't include HANDOVER.md.
# Files that never need a handover entry are ignored (see IGNORE below).
set -uo pipefail

input="$(cat)"
# Claude is already continuing because of this hook: let it stop, so it can't loop.
[[ "$(jq -r '.stop_hook_active // false' <<<"$input" 2>/dev/null)" == "true" ]] && exit 0

root="$(git -C "${CLAUDE_PROJECT_DIR:-.}" rev-parse --show-toplevel 2>/dev/null)" || exit 0
cd "$root" || exit 0
handover="docs/HANDOVER.md"
[[ -f "$handover" ]] || exit 0

IGNORE='^(docs/HANDOVER\.md|docs/CONTEXT\.md|\.vscode/|\.idea/|\.claude/settings\.local\.json)'

mtime() { stat -f %m "$1" 2>/dev/null || stat -c %Y "$1" 2>/dev/null || echo 0; }
since="$(mtime "$handover")"

stale=()
# Uncommitted changes newer than the handover (deleted files have no time to compare; skipped).
while IFS= read -r line; do
  path="${line:3}"
  path="${path##* -> }"   # renames: "old -> new"
  path="${path%\"}"; path="${path#\"}"
  [[ "$path" =~ $IGNORE ]] && continue
  [[ -f "$path" ]] || continue
  (( $(mtime "$path") > since )) && stale+=("$path")
done < <(git status --porcelain -uall 2>/dev/null)

# Commits since the handover was written that didn't update it.
while read -r sha ctime; do
  [[ -z "$sha" ]] && continue
  (( ctime > since )) || continue   # --since is inclusive; same-second commits predate the edit
  files="$(git show --name-only --format= "$sha")"
  grep -qx "$handover" <<<"$files" && continue
  grep -Ev "$IGNORE" <<<"$files" | grep -q . && stale+=("commit $(git log -1 --format='%h %s' "$sha")")
done < <(git log --since="@$since" --format='%H %ct' 2>/dev/null)

(( ${#stale[@]} == 0 )) && exit 0

list="$(printf '  - %s\n' "${stale[@]:0:15}")"
reason="The project changed but docs/HANDOVER.md was not updated after it:
$list
Before finishing, update docs/HANDOVER.md (status, the work log entry for this change, next steps, verification) and docs/CONTEXT.md if architecture, schema, conventions or commands changed. See the 'Keeping the context docs current' rules in AGENTS.md."
jq -n --arg r "$reason" '{decision: "block", reason: $r}'
