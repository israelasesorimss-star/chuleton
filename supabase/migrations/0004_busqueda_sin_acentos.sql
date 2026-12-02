-- =============================================================
-- 0004 · Búsqueda de alimentos sin acentos (aprobada por el dueño)
-- -------------------------------------------------------------
-- Antes: ILIKE desde la app → "atun" NO encontraba "Atún".
-- Ahora: la función search_foods quita acentos y mayúsculas de los DOS
-- lados (lo tecleado y el nombre guardado) y busca la palabra a medias.
--
-- * unaccent() no es IMMUTABLE; f_unaccent la envuelve con el diccionario
--   explícito (patrón recomendado) para poder usarla con seguridad.
-- * search_foods es SECURITY INVOKER: corre con los permisos del usuario,
--   así RLS de `foods` aplica igual que en una consulta normal.
-- * Los comodines tecleados (% y _) se buscan literal.
-- No crea ni cambia tablas: docs/SCHEMA.md no cambia.
-- Pruebas: supabase/tests/60_busqueda_test.sql
-- =============================================================

-- En Supabase el esquema `extensions` ya existe; en Postgres local se crea
create schema if not exists extensions;
create extension if not exists unaccent with schema extensions;
-- Los usuarios deben poder usar unaccent a través de search_foods (en Supabase ya
-- está otorgado; se repite por si el proyecto no lo trae: no cambia nada si existe)
grant usage on schema extensions to authenticated;

create or replace function public.f_unaccent(text) returns text
language sql immutable parallel safe strict set search_path = '' as $$
  select extensions.unaccent('extensions.unaccent'::regdictionary, $1)
$$;

create or replace function public.search_foods(q text, max_rows int default 30)
returns setof public.foods
language sql stable security invoker set search_path = public as $$
  select f.*
  from public.foods f
  where public.f_unaccent(lower(f.name)) like
        '%' || replace(replace(replace(public.f_unaccent(lower(trim(q))), '\', '\\'), '%', '\%'), '_', '\_') || '%'
  order by f.name
  limit least(greatest(coalesce(max_rows, 30), 1), 50)   -- tope de 50 filas por consulta
$$;

grant execute on function public.search_foods(text, int) to authenticated;
