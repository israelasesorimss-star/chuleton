-- Pruebas de la Etapa 4 (Entrenar): seed de desarrollo del programa + lo que hace la app,
-- como usuario autenticado. Usuarios: P (dueño), Q (coach de P).
\set ON_ERROR_STOP on
grant select, insert, update, delete on all tables in schema public to authenticated;
insert into auth.users values
 ('00000000-0000-0000-0000-000000000009','p@test'),
 ('00000000-0000-0000-0000-000000000010','q@test');
insert into public.coach_assignments(coach_id, client_id) values
 ('00000000-0000-0000-0000-000000000010','00000000-0000-0000-0000-000000000009');

-- 1) Seed del programa: 2 sesiones (8 ejercicios) y no duplica al correrlo dos veces
\set email 'p@test'
\ir ../seed-dev-program.sql
\ir ../seed-dev-program.sql
do $$ begin
  if (select count(*) from public.programs where user_id = '00000000-0000-0000-0000-000000000009') = 1
     and (select count(*) from public.session_exercises se join public.program_sessions ps on ps.id = se.session_id
          join public.programs p on p.id = ps.program_id where p.user_id = '00000000-0000-0000-0000-000000000009') = 8
  then raise notice 'PASS 70-1: seed de programa con 2 sesiones y 8 ejercicios (sin duplicar)';
  else raise exception 'FAIL 70-1'; end if;
end $$;

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000009';

-- 2) Sincronizar DOS veces la misma sesión y series (upsert por id) → sin duplicados
do $$ declare wid uuid := '20000000-0000-0000-0000-0000000000a1'; ex uuid; begin
  select id into ex from public.exercises where name = 'Press de banca mancuernas';
  for i in 1..2 loop
    insert into public.workout_logs (id, user_id, session_id, started_at) values (wid, auth.uid(), null, now())
      on conflict (id) do update set ended_at = excluded.ended_at;
    insert into public.set_logs (id, workout_id, user_id, exercise_id, set_number, weight_kg, reps, rpe, e1rm_kg) values
      ('30000000-0000-0000-0000-0000000000b1', wid, auth.uid(), ex, 1, 26, 10, 7, 34.7),
      ('30000000-0000-0000-0000-0000000000b2', wid, auth.uid(), ex, 2, 28, 9, 8, 36.4)
      on conflict (id) do update set reps = excluded.reps, e1rm_kg = excluded.e1rm_kg;
  end loop;
  -- Al terminar, se vuelve a subir la sesión con ended_at
  insert into public.workout_logs (id, user_id, started_at, ended_at) values (wid, auth.uid(), now(), now())
    on conflict (id) do update set ended_at = excluded.ended_at;
  if (select count(*) from public.workout_logs) = 1 and (select count(*) from public.set_logs) = 2
     and (select ended_at from public.workout_logs where id = wid) is not null
     and (select e1rm_kg from public.set_logs where set_number = 2) = 36.4
  then raise notice 'PASS 70-2: reintentos de sincronización no duplican; e1rm guardado (36.4)';
  else raise exception 'FAIL 70-2'; end if;
end $$;

-- 3) Última sesión de un ejercicio (para la carga sugerida)
do $$ declare ex uuid; w numeric; begin
  select id into ex from public.exercises where name = 'Press de banca mancuernas';
  select max(sl.weight_kg) into w from public.set_logs sl
   where sl.exercise_id = ex and sl.workout_id = (
     select wl.id from public.workout_logs wl join public.set_logs s2 on s2.workout_id = wl.id
      where s2.exercise_id = ex order by wl.started_at desc limit 1);
  if w = 28 then raise notice 'PASS 70-3: historial del ejercicio disponible para la carga sugerida';
  else raise exception 'FAIL 70-3'; end if;
end $$;

-- 4) Squash sin consentimiento de salud: la base lo bloquea
do $$ begin
  begin
    insert into public.sport_sessions (user_id, played_on, duration_min, precheck_ok) values (auth.uid(), current_date, 45, true);
    raise exception 'FAIL 70-4: guardó squash sin consentimiento';
  exception when raise_exception then
    if sqlerrm like 'FAIL%' then raise; end if;
    raise notice 'PASS 70-4: squash bloqueado sin consentimiento de salud';
  end;
end $$;

-- 5) Con consentimiento: squash con chequeo previo aprobado se guarda
insert into public.consents (user_id, kind, version) values (auth.uid(), 'datos_salud', 'pendiente-legal-v0');
do $$ begin
  insert into public.sport_sessions (user_id, sport, played_on, duration_min, rpe, precheck_ok) values (auth.uid(), 'squash', current_date, 45, 8, true);
  if (select count(*) from public.sport_sessions) = 1 then raise notice 'PASS 70-5: squash con chequeo aprobado se guarda';
  else raise exception 'FAIL 70-5'; end if;
end $$;

-- 6) El coach ve el entrenamiento de su cliente pero no puede escribir series por él
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000010';
do $$ begin
  if (select count(*) from public.set_logs) <> 2 then raise exception 'FAIL 70-6: coach no ve series'; end if;
  begin
    insert into public.set_logs (workout_id, user_id, exercise_id, set_number)
    select '20000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-000000000009', id, 3 from public.exercises limit 1;
    raise exception 'FAIL 70-6: coach escribió una serie';
  exception when insufficient_privilege then raise notice 'PASS 70-6: coach lee pero no escribe series del cliente';
  end;
end $$;

reset role;
select 'PRUEBAS ENTRENAR PASARON' as resultado;
