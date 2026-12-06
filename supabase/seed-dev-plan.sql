-- =============================================================
-- seed-dev-plan.sql — SOLO DESARROLLO LOCAL. Nunca en producción.
-- -------------------------------------------------------------
-- Le arma a un usuario de prueba su plan de comidas de ESTA semana
-- con las recetas de ejemplo de seed.sql, para ver la pantalla Hoy.
--
-- Uso (después de `supabase db reset` y de registrarte en la app local
-- y terminar el onboarding con ese correo):
--   psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" \
--        -v email='tu@correo.com' -f supabase/seed-dev-plan.sql
--
-- Qué hace:
--  * Busca al usuario por correo (debe existir en auth.users).
--  * Crea el plan de la semana (lunes, hora de México) si no existe.
--  * Un horario por cada comida que tenga recetas en seed.sql. Hoy solo
--    hay una receta (desayuno): no se inventan recetas para las demás
--    comidas (CLAUDE.md §6).
--  * Una regla de la semana tomada del prototipo, marcada para validar.
-- Se puede correr varias veces: si el plan de la semana ya existe, no duplica.
-- =============================================================
\set ON_ERROR_STOP on
select set_config('seed_dev.email', :'email', false);

do $$
declare
  uid  uuid;
  -- Lunes de la semana actual en México (igual que la app: semana inicia en lunes)
  week date := date_trunc('week', (now() at time zone 'America/Mexico_City'))::date;
  plan uuid;
  m    meal_t;
  ids  uuid[];
begin
  select id into uid from auth.users where email = current_setting('seed_dev.email');
  if uid is null then
    raise exception 'No existe un usuario con ese correo. Regístrate primero en la app local.';
  end if;

  select id into plan from public.meal_plans where user_id = uid and week_start = week;
  if plan is not null then
    raise notice 'El plan de la semana % ya existe; no se duplica.', week;
    return;
  end if;

  insert into public.meal_plans (user_id, week_start, rules)
  values (uid, week, array['[VALIDAR NUTRIÓLOGO] Cocina cerrada después de cenar: de la cena al desayuno, solo agua.'])
  returning id into plan;

  -- Un horario por comida que tenga recetas de ejemplo (horas de ejemplo del plan 2.0 / prototipo)
  foreach m in array array['desayuno', 'comida', 'cena']::meal_t[] loop
    select coalesce(array_agg(id order by created_at), '{}') into ids from public.recipes where meal = m;
    if array_length(ids, 1) > 0 then
      insert into public.meal_plan_slots (plan_id, meal, at_time, recipe_ids)
      values (plan, m, case m when 'desayuno' then '08:00'::time when 'comida' then '13:30'::time else '20:00'::time end, ids);
    end if;
  end loop;

  raise notice 'Plan de la semana % creado.', week;
end $$;
