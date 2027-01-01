#!/usr/bin/env bash
# Local Postgres checks for server-only Signal Fish writes.
# This does not touch the live Supabase project.
set -euo pipefail
cd "$(dirname "$0")/../.."

if ! command -v psql >/dev/null 2>&1; then
  echo "Fish progress tests BLOCKED: psql is not installed."
  exit 2
fi

PSQL=(psql -v ON_ERROR_STOP=1 -X -q)
if [ "$(id -u)" -ne 0 ] && [ "$(whoami)" != "postgres" ]; then
  if sudo -u postgres psql -c "select 1" >/dev/null 2>&1; then
    PSQL=(sudo -u postgres psql -v ON_ERROR_STOP=1 -X -q)
  fi
fi

if ! "${PSQL[@]}" -d postgres -c "select 1" >/dev/null 2>&1; then
  echo "Fish progress tests BLOCKED: Postgres is not accepting connections."
  exit 2
fi

DB="baileyos_fish_$$"
cleanup() {
  "${PSQL[@]}" -d postgres -c "drop database if exists ${DB}" >/dev/null 2>&1 || true
}
trap cleanup EXIT

"${PSQL[@]}" -d postgres -c "drop database if exists ${DB}" >/dev/null
"${PSQL[@]}" -d postgres -c "create database ${DB}"
"${PSQL[@]}" -d "$DB" -f tests/fish-progress/prelude.sql
"${PSQL[@]}" -d "$DB" -f supabase/migrations/20270101183000_fish_progress_server_only.sql
"${PSQL[@]}" -d "$DB" -f supabase/migrations/20270101185445_fish_rejects_append_only.sql
"${PSQL[@]}" -d "$DB" -f supabase/migrations/20270101185445_fish_rejects_append_only.sql
"${PSQL[@]}" -d "$DB" -f tests/fish-progress/checks.sql
echo "Fish progress tests passed on local database ${DB}."
