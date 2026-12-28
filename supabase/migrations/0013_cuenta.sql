-- =============================================================
-- 0013 · Exportar y borrar cuenta (Etapa 10, D-42)
-- -------------------------------------------------------------
-- Borrar cuenta = la Edge Function delete-account borra al usuario en
-- auth.users y TODO lo suyo se va en cascada. Dos llaves lo impedían:
--   - messages.sender_id (un coach que escribió en hilos de clientes)
--   - recipes.created_by (recetas que el usuario creó)
-- Ninguna tenía "on delete": el borrado fallaba. Aquí pasan a SET NULL
-- (el mensaje sigue en el hilo del cliente; la receta queda sin autor).
-- audit_log se CONSERVA (solo ids y acción, sin datos; D-42, validar
-- con abogado).
--
-- Exportar = export_my_data(): todo lo del usuario que llama, en JSON.
-- Pruebas: supabase/tests/99_zz_cuenta_test.sql (corre al final)
-- =============================================================

alter table public.messages alter column sender_id drop not null;
alter table public.messages drop constraint messages_sender_id_fkey,
  add constraint messages_sender_id_fkey foreign key (sender_id) references auth.users(id) on delete set null;
alter table public.recipes drop constraint recipes_created_by_fkey,
  add constraint recipes_created_by_fkey foreign key (created_by) references auth.users(id) on delete set null;

-- Exporta TODO lo del usuario que llama (derecho de acceso, LFPDPPP).
-- Genérica a propósito: recorre cada columna de `public` que apunta a
-- auth.users, así una tabla nueva entra sola. Más las tablas hijas que
-- no tienen user_id y la bitácora de accesos a su cuenta.
-- security definer: también incluye tablas que la app no puede leer
-- (revenuecat_events); SIEMPRE filtra por auth.uid().
create or replace function public.export_my_data() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  out jsonb;
  r record;
  rows jsonb;
begin
  if uid is null then raise exception 'Inicia sesión para exportar tus datos'; end if;
  out := jsonb_build_object('formato', 'chuleton-export-v1', 'exportado', now(), 'user_id', uid);

  for r in
    select c.conrelid::regclass::text as tbl, a.attname::text as col
      from pg_constraint c
      join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any (c.conkey)
     where c.contype = 'f' and c.connamespace = 'public'::regnamespace and c.confrelid = 'auth.users'::regclass
     order by 1, 2
  loop
    execute format('select coalesce(jsonb_agg(to_jsonb(t)), ''[]''::jsonb) from %s t where %I = $1', r.tbl, r.col)
      into rows using uid;
    if rows <> '[]'::jsonb then
      out := out || jsonb_build_object(replace(r.tbl, 'public.', '') || '.' || r.col, rows);
    end if;
  end loop;

  -- Hijas sin user_id: sesiones y ejercicios de SUS programas; comidas de SUS planes
  out := out || jsonb_build_object(
    'program_sessions', coalesce((select jsonb_agg(to_jsonb(s)) from program_sessions s
                                   join programs p on p.id = s.program_id where p.user_id = uid), '[]'::jsonb),
    'session_exercises', coalesce((select jsonb_agg(to_jsonb(e)) from session_exercises e
                                    join program_sessions s on s.id = e.session_id
                                    join programs p on p.id = s.program_id where p.user_id = uid), '[]'::jsonb),
    'meal_plan_slots', coalesce((select jsonb_agg(to_jsonb(m)) from meal_plan_slots m
                                  join meal_plans p on p.id = m.plan_id where p.user_id = uid), '[]'::jsonb),
    'audit_log', coalesce((select jsonb_agg(to_jsonb(a)) from audit_log a where a.subject_id = uid), '[]'::jsonb)
  );
  return out;
end $$;

revoke all on function public.export_my_data() from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on function public.export_my_data() from anon;
  end if;
end $$;
grant execute on function public.export_my_data() to authenticated;
