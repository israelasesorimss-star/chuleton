-- =============================================================
-- seed-dev-program.sql — SOLO DESARROLLO LOCAL. Nunca en producción.
-- -------------------------------------------------------------
-- Le arma a un usuario de prueba un programa semanal con ejercicios
-- de seed.sql para probar Entrenar y la sesión en vivo.
-- La generación real de programas está FUERA de alcance (Etapa 4).
--
-- Uso (después de registrarte en la app local):
--   psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" \
--        -v email='tu@correo.com' -f supabase/seed-dev-program.sql
--
-- Contenido:
--  * Martes · "Fuerza tren superior": los 5 ejercicios del prototipo
--    "Sesión en vivo" (press 4 × 8–10, RPE 8, descanso 1:30).
--  * Jueves · "Pierna": para probar el aviso de pierna pesada tras squash.
--  Series, repeticiones y descansos que el prototipo no define son de
--  EJEMPLO: [VALIDAR ENTRENADOR].
-- Se puede correr varias veces: si el usuario ya tiene programa activo, no duplica.
-- =============================================================
\set ON_ERROR_STOP on
select set_config('seed_dev.email', :'email', false);

do $$
declare
  uid uuid;
  prog uuid;
  ses uuid;
begin
  select id into uid from auth.users where email = current_setting('seed_dev.email');
  if uid is null then
    raise exception 'No existe un usuario con ese correo. Regístrate primero en la app local.';
  end if;
  if exists (select 1 from public.programs where user_id = uid and active) then
    raise notice 'El usuario ya tiene un programa activo; no se duplica.';
    return;
  end if;

  insert into public.programs (user_id, name, days_per_week, starts_on)
  values (uid, 'Programa de ejemplo [VALIDAR ENTRENADOR]', 2, date_trunc('week', (now() at time zone 'America/Mexico_City'))::date)
  returning id into prog;

  -- Martes (weekday 2): sesión del prototipo
  insert into public.program_sessions (program_id, weekday, focus) values (prog, 2, 'Fuerza tren superior') returning id into ses;
  insert into public.session_exercises (session_id, exercise_id, position, sets, reps_min, reps_max, target_rpe, rest_sec)
  select ses, e.id, v.pos, v.sets, v.rmin, v.rmax, v.rpe, v.rest
  from (values
    ('Press de banca mancuernas', 1, 4, 8, 10, 8.0, 90),
    ('Remo con mancuerna',        2, 4, 8, 10, 8.0, 90),
    ('Dominada asistida',         3, 3, 6, 8, null, 90),
    ('Paseo del granjero',        4, 3, 1, 1, null, 60),
    ('Plancha',                   5, 3, 1, 1, null, 60)
  ) as v(name, pos, sets, rmin, rmax, rpe, rest)
  join public.exercises e on e.name = v.name;

  -- Jueves (weekday 4): pierna (patrones sentadilla y bisagra)
  insert into public.program_sessions (program_id, weekday, focus) values (prog, 4, 'Pierna') returning id into ses;
  insert into public.session_exercises (session_id, exercise_id, position, sets, reps_min, reps_max, target_rpe, rest_sec)
  select ses, e.id, v.pos, v.sets, v.rmin, v.rmax, v.rpe, v.rest
  from (values
    ('Sentadilla goblet',   1, 4, 8, 10, 8.0, 120),
    ('Peso muerto rumano',  2, 3, 8, 10, 8.0, 120),
    ('Zancada caminando',   3, 3, 10, 12, null, 90)
  ) as v(name, pos, sets, rmin, rmax, rpe, rest)
  join public.exercises e on e.name = v.name;

  raise notice 'Programa de ejemplo creado.';
end $$;
