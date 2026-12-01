#!/usr/bin/env bash
# =============================================================
# gen-types.sh — Genera apps/mobile/src/lib/database.types.ts
# desde las migraciones reales, SIN Docker.
#
# Por qué existe: el comando oficial (`supabase gen types typescript --local`)
# necesita `supabase start`, que usa Docker. Este script levanta un Postgres
# temporal, aplica las mismas migraciones que Supabase y le pide los tipos a
# la CLI oficial de Supabase. El resultado es el mismo esquema: NUNCA se
# escriben tipos a mano (CLAUDE.md §7).
#
# Requisitos: Postgres 15+ (initdb/pg_ctl) y la CLI de Supabase en el PATH.
# Uso: bash scripts/gen-types.sh   (desde la raíz del repo)
# Si tienes Docker, también sirve: supabase start && supabase gen types typescript --local
# =============================================================
set -euo pipefail
cd "$(dirname "$0")/.."
OUT=apps/mobile/src/lib/database.types.ts
PGBIN=${PGBIN:-$(dirname "$(command -v initdb || echo /usr/lib/postgresql/16/bin/initdb)")}
command -v supabase >/dev/null || { echo "Falta la CLI de Supabase (https://supabase.com/docs/guides/local-development/cli/getting-started)"; exit 1; }

DIR=$(mktemp -d); PORT=5497
"$PGBIN/initdb" -D "$DIR/data" -A trust -U postgres >/dev/null
"$PGBIN/pg_ctl" -D "$DIR/data" -o "-k $DIR -p $PORT -c listen_addresses=127.0.0.1" -l "$DIR/log" start >/dev/null
trap '"$PGBIN/pg_ctl" -D "$DIR/data" stop >/dev/null; rm -rf "$DIR"' EXIT
sleep 1

P="psql -h 127.0.0.1 -p $PORT -U postgres -v ON_ERROR_STOP=1 -q"
# El shim simula auth.users/auth.uid(); solo se generan tipos del schema public
$P -f supabase/tests/00_supabase_shim.sql
for m in supabase/migrations/*.sql; do $P -f "$m"; done

supabase gen types typescript --remote="postgresql://postgres@127.0.0.1:$PORT/postgres" --schema public > "$OUT"
echo "Tipos generados en $OUT"
