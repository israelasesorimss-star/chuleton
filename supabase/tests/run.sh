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
# Aplica TODAS las migraciones en orden numérico (0001, 0002, …), como lo hace Supabase
for m in migrations/*.sql; do $P -f "$m" && echo "Migración OK: $(basename "$m")"; done
$P -f seed.sql && echo "Seed OK"
# Corre todas las pruebas numeradas (10_, 20_, …); el shim 00_ ya se aplicó arriba
for t in tests/[1-9]*_test.sql; do $P -f "$t" 2>&1 | grep -E "PASS|FAIL|PRUEBAS|ERROR"; done
