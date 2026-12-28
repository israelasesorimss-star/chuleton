-- =============================================================
-- 0012 · Suscripciones (Etapa 9, D-41)
-- -------------------------------------------------------------
-- `subscriptions` (0001) es el ESPEJO de RevenueCat: solo lo escribe el
-- servidor (Edge Function revenuecat-webhook con service_role). La app
-- solo lee su propia fila (política subs_read de 0001).
--
-- Cómo se mantiene al día (lo que recomienda RevenueCat):
--   1) RevenueCat avisa (webhook) que algo cambió.
--   2) La función VUELVE A CONSULTAR a RevenueCat qué acceso tiene hoy el
--      usuario (no se confía en el aviso: llegan tarde y desordenados).
--   3) revenuecat_apply guarda ese estado en UNA transacción, junto con el
--      registro del aviso, y no deja que una lectura vieja pise una nueva.
--
-- Premium (decisión del dueño, D-41): Coach IA y Entrenar. El check-in
-- semanal sigue siendo para todos (D-30).
-- Pruebas: supabase/tests/93_suscripciones_test.sql
-- =============================================================

-- Avisos recibidos de RevenueCat (auditoría e idempotencia).
-- Sin datos de salud ni de pago: solo id del aviso, tipo y usuario.
create table public.revenuecat_events (
  id          text not null,                                  -- event.id de RevenueCat
  user_id     uuid not null references auth.users(id) on delete cascade,
  type        text not null,                                  -- INITIAL_PURCHASE, RENEWAL, …
  received_at timestamptz not null default now(),
  primary key (id, user_id)                                    -- un TRANSFER toca a varios usuarios
);
alter table public.revenuecat_events enable row level security;
-- Sin políticas: ni la app ni el usuario la leen ni la escriben (solo service_role).

-- Guarda el acceso que RevenueCat reporta HOY para un usuario.
--   p_entitlement null = sin acceso activo → la fila (si existe) pasa a 'expired'.
--   p_read_at = cuándo se hizo la consulta a RevenueCat: si ya hay una fila
--   guardada con una lectura más reciente, no se toca (dos avisos en paralelo).
-- Devuelve: 'saved' | 'stale' (lectura vieja) | 'unknown_user'.
create or replace function public.revenuecat_apply(
  p_event_id    text,
  p_event_type  text,
  p_user        uuid,
  p_entitlement text,
  p_status      sub_st_t,
  p_product     text,
  p_expires     timestamptz,
  p_read_at     timestamptz
) returns text
language plpgsql security definer set search_path = public as $$
declare
  n int;
begin
  -- Cuenta borrada (o id que no es nuestro): nada que guardar
  if not exists (select 1 from auth.users where id = p_user) then
    return 'unknown_user';
  end if;
  if p_entitlement is not null and p_entitlement not in ('premium', 'premium_coach') then
    raise exception 'entitlement no reconocido';
  end if;

  -- 1) El aviso (un reintento con el mismo id no se duplica)
  insert into public.revenuecat_events(id, user_id, type)
  values (p_event_id, p_user, left(coalesce(p_event_type, '?'), 64))
  on conflict (id, user_id) do nothing;

  -- 2) El acceso
  if p_entitlement is null then
    -- Sin acceso activo: se marca vencida; si nunca tuvo fila, no se crea
    update public.subscriptions s
       set status = 'expired',
           expires_at = least(coalesce(s.expires_at, p_read_at), p_read_at),
           updated_at = p_read_at
     where s.user_id = p_user and s.updated_at <= p_read_at;
  else
    insert into public.subscriptions as s (user_id, entitlement, product_id, status, expires_at, updated_at)
    values (p_user, p_entitlement, p_product, p_status, p_expires, p_read_at)
    on conflict (user_id) do update
       set entitlement = excluded.entitlement,
           product_id  = coalesce(excluded.product_id, s.product_id),
           status      = excluded.status,
           expires_at  = excluded.expires_at,
           updated_at  = excluded.updated_at
     where s.updated_at <= excluded.updated_at;   -- una lectura vieja no pisa una nueva
  end if;
  get diagnostics n = row_count;
  return case when n > 0 then 'saved'
              when exists (select 1 from public.subscriptions where user_id = p_user) then 'stale'
              else 'saved' end;                    -- sin fila y sin acceso: nada que cambiar
end $$;

-- SEGURIDAD: si la app pudiera llamarla, cualquiera se daría premium.
revoke all on function public.revenuecat_apply(text, text, uuid, text, sub_st_t, text, timestamptz, timestamptz) from public;
do $$
declare r text;
begin
  foreach r in array array['anon', 'authenticated'] loop
    if exists (select 1 from pg_roles where rolname = r) then
      execute format('revoke all on function public.revenuecat_apply(text, text, uuid, text, sub_st_t, text, timestamptz, timestamptz) from %I', r);
    end if;
  end loop;
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.revenuecat_apply(text, text, uuid, text, sub_st_t, text, timestamptz, timestamptz) to service_role;
  end if;
end $$;

-- ¿El usuario que llama tiene premium hoy? (lo usan coach-ai y la app)
-- 'cancelled' = renovación apagada pero el periodo pagado sigue vigente.
create or replace function public.is_premium() returns boolean
language sql stable security invoker set search_path = public as $$
  select exists (
    select 1 from public.subscriptions
     where user_id = auth.uid()
       and entitlement in ('premium', 'premium_coach')
       and status in ('trial', 'active', 'grace', 'cancelled')
       and (expires_at is null or expires_at > now())
  );
$$;
grant execute on function public.is_premium() to authenticated;
