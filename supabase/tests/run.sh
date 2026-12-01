#!/usr/bin/env bash
# Prueba la migración y las reglas RLS en un Postgres local temporal.
# Requiere Postgres 15+ instalado (initdb/pg_ctl en el PATH o en PGBIN).
set -euo pipefail
PGBIN=${PGBIN:-$(dirname "$(command -v initdb || echo /usr/lib/postgresql/16/bin/initdb)")}
DIR=$(mktemp -d); PORT=5499
"$PGBIN/initdb" -D "$DIR/data" -A trust -U postgres >/dev/null
"$PGBIN/pg_ctl" -D "$DIR/data" -o "-k $DIR -p $PORT -c listen_addresses=" -l "$DIR/log" start >/dev/null
trap '"$PGBIN/pg_ctl" -D "$DIR/data" stop >/dev/null; rm -rf "$DIR"' EXIT
sleep 1
cd "$(dirname "$0")/.."
P="psql -h $DIR -p $PORT -U postgres -v ON_ERROR_STOP=1 -q"
$P -f tests/00_supabase_shim.sql
$P -f migrations/0001_init.sql && echo "Migración OK"
$P -f seed.sql && echo "Seed OK"
$P -f tests/10_rls_test.sql 2>&1 | grep -E "PASS|FAIL|PRUEBAS"
