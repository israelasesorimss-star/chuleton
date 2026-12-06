#!/usr/bin/env bash
# =============================================================
# gen-schema-doc.sh — Regenera docs/SCHEMA.md desde las migraciones.
# CLAUDE.md §10: después de cada migración, SCHEMA.md se regenera
# (nunca se edita a mano). Levanta un Postgres temporal, aplica
# supabase/migrations/*.sql en orden y lee information_schema.
# Requisitos: Postgres 15+ (initdb/pg_ctl, psql).
# Uso: bash scripts/gen-schema-doc.sh   (desde la raíz del repo)
# =============================================================
set -euo pipefail
cd "$(dirname "$0")/.."
OUT=docs/SCHEMA.md
PGBIN=${PGBIN:-$(dirname "$(command -v initdb || echo /usr/lib/postgresql/16/bin/initdb)")}

DIR=$(mktemp -d); PORT=5496
"$PGBIN/initdb" -D "$DIR/data" -A trust -U postgres >/dev/null
"$PGBIN/pg_ctl" -D "$DIR/data" -o "-k $DIR -p $PORT -c listen_addresses=" -l "$DIR/log" start >/dev/null
trap '"$PGBIN/pg_ctl" -D "$DIR/data" stop >/dev/null; rm -rf "$DIR"' EXIT
sleep 1

P="psql -h $DIR -p $PORT -U postgres -v ON_ERROR_STOP=1 -q"
$P -f supabase/tests/00_supabase_shim.sql
for m in supabase/migrations/*.sql; do $P -f "$m"; done

# Una consulta arma todo el markdown:
#  - tablas de public en orden alfabético; columnas en orden de creación
#  - tipo: enums y arreglos con su nombre interno (sex_t, _text), el resto como lo da Postgres
#  - default recortado a 40 caracteres + "…"
#  - al final, los enums con sus valores en orden
{
  cat <<'EOF'
# Referencia del esquema (generada de la base real)

> Generado automáticamente desde `supabase/migrations/`. NO editar a mano.
> Si una tabla o columna no aparece aquí, NO existe. Para cambiarla: nueva migración + regenerar este archivo.
EOF
  $P -At <<'SQL'
with cols as (
  select c.table_name, c.ordinal_position,
         format('| `%s` | %s | %s | %s |', c.column_name,
           case when c.data_type in ('USER-DEFINED', 'ARRAY') then c.udt_name else c.data_type end,
           case when c.is_nullable = 'YES' then 'sí' else 'no' end,
           case when c.column_default is null then ''
                when length(c.column_default) > 40 then left(c.column_default, 40) || '…'
                else c.column_default end) as line
  from information_schema.columns c
  join information_schema.tables t on t.table_schema = c.table_schema and t.table_name = c.table_name
  where c.table_schema = 'public' and t.table_type = 'BASE TABLE'
)
select E'\n## `' || table_name || E'`\n\n| Columna | Tipo | Nulo | Default |\n| --- | --- | --- | --- |\n'
       || string_agg(line, E'\n' order by ordinal_position)
from cols group by table_name order by table_name;

select E'\n## Enums\n';
select format('- `%s`: %s', t.typname, string_agg(e.enumlabel, ', ' order by e.enumsortorder))
from pg_type t join pg_enum e on e.enumtypid = t.oid join pg_namespace n on n.oid = t.typnamespace
where n.nspname = 'public' group by t.typname order by t.typname;
SQL
} > "$OUT"
echo "Esquema generado en $OUT"
