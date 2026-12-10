#!/usr/bin/env bash
# Sets up a hosted Supabase project for Studi: link, migrations, Vault secrets for the ingestion tick.
# Safe to re-run. Usage (from web/):
#   SUPABASE_DB_PASSWORD=... APP_URL=https://studi.example.com CRON_SECRET=... scripts/setup-hosted.sh <project-ref>
#   APP_URL=http://host.docker.internal:3000 CRON_SECRET=... scripts/setup-hosted.sh --local   # Vault secrets only
# Without APP_URL it links and pushes migrations only; re-run with APP_URL once the domain is known.
# Auth settings (Google provider, URL configuration) are set in the dashboard: see README.
set -euo pipefail

target="${1:?project ref or --local}"
APP_URL="${APP_URL:-}"
[[ -n "$APP_URL" || "$target" != "--local" ]] || { echo "set APP_URL" >&2; exit 1; }
[[ -z "$APP_URL" ]] || : "${CRON_SECRET:?set CRON_SECRET (same value as the app env var)}"

# Both values end up inside SQL below, so accept only the expected shapes.
[[ -z "$APP_URL" ]] || [[ "$APP_URL" =~ ^https?://[A-Za-z0-9.-]+(:[0-9]+)?$ ]] || { echo "APP_URL must be a bare origin like https://studi.example.com" >&2; exit 1; }
[[ -z "$APP_URL" ]] || [[ "$CRON_SECRET" =~ ^[A-Za-z0-9_-]{32,}$ ]] || { echo "CRON_SECRET must be 32+ letters, digits, - or _ (openssl rand -hex 32)" >&2; exit 1; }

if [[ "$target" == "--local" ]]; then
  remote=()
  confirm=()
else
  : "${SUPABASE_DB_PASSWORD:?set SUPABASE_DB_PASSWORD}"
  pnpm -s supabase link --project-ref "$target" --yes
  echo "Pushing migrations…"
  pnpm -s supabase db push --remote --yes
  remote=(--remote)
  confirm=(--yes)
fi

if [[ -z "$APP_URL" ]]; then
  echo "No APP_URL: skipped the Vault secrets. Re-run with APP_URL and CRON_SECRET once the app has its domain."
  exit 0
fi

sql="$(mktemp)"
trap 'rm -f "$sql"' EXIT
cat > "$sql" <<SQL
do \$\$
declare
  s record;
begin
  for s in select * from (values ('ingest_tick_url', '${APP_URL}/api/ingest/tick'), ('cron_secret', '${CRON_SECRET}')) as v(name, value) loop
    if exists (select 1 from vault.secrets where name = s.name) then
      perform vault.update_secret((select id from vault.secrets where name = s.name), s.value);
    else
      perform vault.create_secret(s.value, s.name);
    end if;
  end loop;
end
\$\$;
SQL
echo "Setting Vault secrets…"
pnpm -s supabase db query ${remote[@]+"${remote[@]}"} ${confirm[@]+"${confirm[@]}"} --file "$sql" >/dev/null

echo "Checking…"
pnpm -s supabase db query ${remote[@]+"${remote[@]}"} --read-only "select
  (select count(*) from vault.decrypted_secrets where name in ('ingest_tick_url', 'cron_secret')) as vault_secrets,
  (select decrypted_secret from vault.decrypted_secrets where name = 'ingest_tick_url') as tick_url,
  (select schedule || ' active=' || active from cron.job where jobname = 'ingest-tick') as cron_job,
  (select count(*) from public.schools) as schools"
