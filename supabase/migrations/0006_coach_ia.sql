-- =============================================================
-- 0006 · Coach IA (Etapa 6): límite diario de mensajes y aplicar propuestas
-- -------------------------------------------------------------
-- 1) coach_usage + coach_consume_quota
--    Contador de mensajes por usuario y por día (zona del usuario).
--    El usuario puede LEER su contador pero no escribirlo: solo la
--    función (security definer) suma. Así no se puede "reiniciar" el
--    límite borrando el historial del chat (ai_conversations sí es editable).
--    La suma es atómica: dos mensajes al mismo tiempo no rebasan el límite.
--
-- 2) apply_coach_proposal
--    La IA PROPONE (proposed_changes); el usuario decide (CLAUDE.md §5.3).
--    En esta etapa solo se aplican cambios de receta o ejercicio
--    ALTERNATIVO, buscados por nombre en el catálogo (sin acentos). Nada se
--    inventa: si el nombre no existe en el catálogo, no se aplica.
--    Los cambios de calorías se RECHAZAN: la meta solo cambia con el
--    check-in semanal (D-29).
--    security invoker: corre con los permisos y RLS del usuario.
-- Pruebas: supabase/tests/90_coach_test.sql
-- =============================================================

create table public.coach_usage (
  user_id  uuid not null references auth.users(id) on delete cascade,
  day      date not null,
  messages int  not null default 0,
  primary key (user_id, day)
);
alter table public.coach_usage enable row level security;
create policy coach_usage_owner_read on public.coach_usage for select to authenticated
  using (user_id = auth.uid());
-- Sin políticas de insert/update/delete: solo coach_consume_quota escribe.

-- Suma un mensaje si no se llegó al límite. true = puede enviar; false = límite alcanzado.
create or replace function public.coach_consume_quota(p_limit int) returns boolean
language plpgsql security definer set search_path = public as $$
declare
  today date;
  used  int;
begin
  if auth.uid() is null then raise exception 'No autenticado'; end if;
  if p_limit is null or p_limit < 1 then return false; end if;
  select (now() at time zone coalesce((select timezone from public.profiles where id = auth.uid()), 'America/Mexico_City'))::date
    into today;
  today := coalesce(today, (now() at time zone 'America/Mexico_City')::date);
  insert into public.coach_usage (user_id, day, messages) values (auth.uid(), today, 1)
  on conflict (user_id, day) do update set messages = public.coach_usage.messages + 1
    where public.coach_usage.messages < p_limit
  returning messages into used;
  return used is not null; -- null = no se actualizó porque ya estaba en el límite
end $$;
revoke all on function public.coach_consume_quota(int) from public;
grant execute on function public.coach_consume_quota(int) to authenticated;

-- Aplica la propuesta pendiente de una conversación. Devuelve el tipo aplicado.
create or replace function public.apply_coach_proposal(p_conversation uuid) returns text
language plpgsql security invoker set search_path = public as $$
declare
  conv     record;
  pc       jsonb;
  kind     text;
  v_from   text;
  v_to     text;
  v_meal   meal_t;
  ex_to    uuid;
  rec_from uuid;
  rec_to   uuid;
  plan     uuid;
  today    date;
  n        int;
begin
  select id, proposed_changes into conv from public.ai_conversations
   where id = p_conversation and user_id = auth.uid() for update;
  if not found then raise exception 'Conversación no encontrada'; end if;
  pc := conv.proposed_changes;
  if pc is null then raise exception 'No hay una propuesta por aplicar'; end if;
  kind := pc->>'type';
  v_from := pc->>'replace';
  v_to := pc->>'with';

  if kind = 'calorias' then
    raise exception 'Los cambios de calorías no se aplican desde el coach: tu meta se ajusta con el check-in semanal.';
  elsif kind = 'ejercicio_alternativo' then
    select id into ex_to from public.exercises
     where public.f_unaccent(lower(name)) = public.f_unaccent(lower(v_to)) limit 1;
    if ex_to is null then raise exception 'El ejercicio "%" no está en el catálogo', v_to; end if;
    update public.session_exercises se set exercise_id = ex_to
      from public.program_sessions ps, public.programs p, public.exercises e
     where se.session_id = ps.id and ps.program_id = p.id and p.user_id = auth.uid() and p.active
       and e.id = se.exercise_id and public.f_unaccent(lower(e.name)) = public.f_unaccent(lower(v_from));
    get diagnostics n = row_count;
    if n = 0 then raise exception 'No encontramos "%" en tu programa', v_from; end if;
  elsif kind = 'receta_alternativa' then
    v_meal := nullif(pc->>'meal', '')::meal_t;
    select id into rec_to from public.recipes
     where public.f_unaccent(lower(title)) = public.f_unaccent(lower(v_to)) limit 1;
    if rec_to is null then raise exception 'La receta "%" no está en el catálogo', v_to; end if;
    select id into rec_from from public.recipes
     where public.f_unaccent(lower(title)) = public.f_unaccent(lower(v_from)) limit 1;
    -- Plan personal de esta semana (fecha de hoy en la zona del usuario)
    select (now() at time zone coalesce((select timezone from public.profiles where id = auth.uid()), 'America/Mexico_City'))::date
      into today;
    select id into plan from public.meal_plans
     where user_id = auth.uid() and week_start <= today and week_start > today - 7
     order by week_start desc limit 1;
    update public.meal_plan_slots set recipe_ids = array_replace(recipe_ids, rec_from, rec_to)
     where plan_id = plan and rec_from = any(recipe_ids) and (v_meal is null or meal = v_meal);
    get diagnostics n = row_count;
    if n = 0 then raise exception 'No encontramos "%" en tu menú de esta semana', v_from; end if;
  else
    raise exception 'Este tipo de cambio no se puede aplicar automáticamente.';
  end if;

  -- Propuesta consumida: ya no aparece como pendiente
  update public.ai_conversations set proposed_changes = null where id = conv.id;
  return kind;
end $$;
grant execute on function public.apply_coach_proposal(uuid) to authenticated;
