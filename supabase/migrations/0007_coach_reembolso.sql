-- =============================================================
-- 0007 · Coach IA: devolver el mensaje si el modelo falló (decisión del dueño)
-- -------------------------------------------------------------
-- coach-ai cuenta el mensaje ANTES de llamar al modelo (así no se gasta
-- si ya llegaste al límite). Si el modelo falla (5xx, saturado), ese
-- mensaje no debe contar: coach_refund_quota lo devuelve.
--
-- SEGURIDAD: si un usuario pudiera llamarla, se saltaría el límite.
-- Por eso SOLO el servidor (rol service_role, desde la Edge Function)
-- puede ejecutarla. Supabase da permiso de ejecución a anon/authenticated
-- por defecto en funciones nuevas de `public`: aquí se les quita.
-- Pruebas: supabase/tests/95_coach_reembolso_test.sql
-- =============================================================

create or replace function public.coach_refund_quota(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  today date;
begin
  select (now() at time zone coalesce((select timezone from public.profiles where id = p_user), 'America/Mexico_City'))::date
    into today;
  today := coalesce(today, (now() at time zone 'America/Mexico_City')::date);
  -- Nunca baja de 0
  update public.coach_usage set messages = greatest(messages - 1, 0) where user_id = p_user and day = today;
end $$;

revoke all on function public.coach_refund_quota(uuid) from public;
do $$
declare r text;
begin
  -- Quitar el permiso a los roles de la app (si existen en este Postgres)
  foreach r in array array['anon', 'authenticated'] loop
    if exists (select 1 from pg_roles where rolname = r) then
      execute format('revoke all on function public.coach_refund_quota(uuid) from %I', r);
    end if;
  end loop;
  -- Solo el servidor
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.coach_refund_quota(uuid) to service_role;
  end if;
end $$;
