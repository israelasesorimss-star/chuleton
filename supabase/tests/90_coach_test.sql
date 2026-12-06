-- Pruebas de la migración 0006 (coach IA): límite diario y aplicar/rechazar propuestas.
-- Usuarios: U (dueño, con programa y plan de ejemplo), V (extraño).
\set ON_ERROR_STOP on
grant select, insert, update, delete on all tables in schema public to authenticated;
insert into auth.users values
 ('00000000-0000-0000-0000-000000000014','u@test'),
 ('00000000-0000-0000-0000-000000000015','v@test');
\set email 'u@test'
\ir ../seed-dev-program.sql
\ir ../seed-dev-plan.sql
-- Una segunda receta de desayuno solo para esta prueba (catálogo de prueba, no datos reales)
insert into public.recipes (title, meal) values ('Receta de prueba coach', 'desayuno');
insert into public.ai_conversations (id, user_id, proposed_changes) values
 ('50000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000014',
  '{"type":"ejercicio_alternativo","description":"Cambia la zancada por sentadilla goblet","replace":"zancada caminando","with":"SENTADILLA GOBLET","meal":null}'),
 ('50000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000014',
  '{"type":"calorias","description":"Bajar 300 kcal","replace":"","with":"","meal":null}'),
 ('50000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000014',
  '{"type":"receta_alternativa","description":"Otra opción de desayuno","replace":"Bistec a la mexicana con nopales","with":"receta de prueba coach","meal":"desayuno"}'),
 ('50000000-0000-0000-0000-000000000004','00000000-0000-0000-0000-000000000014',
  '{"type":"ejercicio_alternativo","description":"Inventado","replace":"Plancha","with":"Burpee volador","meal":null}');

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000014';

-- 1) Límite diario: con límite 3, el 4º mensaje se rechaza
-- (llamadas una por una: Postgres no garantiza el orden de evaluación dentro de un AND)
do $$ declare r1 boolean; r2 boolean; r3 boolean; r4 boolean; begin
  r1 := public.coach_consume_quota(3);
  r2 := public.coach_consume_quota(3);
  r3 := public.coach_consume_quota(3);
  r4 := public.coach_consume_quota(3);
  if r1 and r2 and r3 and not r4 and (select messages from public.coach_usage) = 3
  then raise notice 'PASS 90-1: el límite diario corta en el mensaje 4 (límite 3)';
  else raise exception 'FAIL 90-1 (%, %, %, %)', r1, r2, r3, r4; end if;
end $$;

-- 2) El usuario NO puede reiniciar su contador
do $$ declare n int; begin
  update public.coach_usage set messages = 0; get diagnostics n = row_count;
  delete from public.coach_usage;
  if n = 0 and (select messages from public.coach_usage) = 3 then raise notice 'PASS 90-2: el contador no se puede reiniciar desde la app';
  else raise exception 'FAIL 90-2'; end if;
end $$;

-- 3) Aplicar ejercicio alternativo (nombres sin importar mayúsculas)
do $$ begin
  perform public.apply_coach_proposal('50000000-0000-0000-0000-000000000001');
  if exists (select 1 from public.session_exercises se join public.exercises e on e.id = se.exercise_id
             join public.program_sessions ps on ps.id = se.session_id where ps.focus = 'Pierna' and se.position = 3 and e.name = 'Sentadilla goblet')
     and (select proposed_changes from public.ai_conversations where id = '50000000-0000-0000-0000-000000000001') is null
  then raise notice 'PASS 90-3: ejercicio alternativo aplicado y propuesta consumida';
  else raise exception 'FAIL 90-3'; end if;
end $$;

-- 4) Cambio de calorías: se rechaza con explicación y la meta no cambia
do $$ begin
  begin
    perform public.apply_coach_proposal('50000000-0000-0000-0000-000000000002');
    raise exception 'FAIL 90-4: aplicó calorías';
  exception when raise_exception then
    if sqlerrm like 'FAIL%' then raise; end if;
    if sqlerrm like '%check-in semanal%' then raise notice 'PASS 90-4: calorías rechazadas con explicación';
    else raise exception 'FAIL 90-4: mensaje inesperado %', sqlerrm; end if;
  end;
end $$;

-- 5) Receta alternativa en el menú de esta semana
do $$ begin
  perform public.apply_coach_proposal('50000000-0000-0000-0000-000000000003');
  if exists (select 1 from public.meal_plan_slots s join public.recipes r on r.id = any(s.recipe_ids) where r.title = 'Receta de prueba coach')
     and not exists (select 1 from public.meal_plan_slots s join public.recipes r on r.id = any(s.recipe_ids) where r.title = 'Bistec a la mexicana con nopales')
  then raise notice 'PASS 90-5: receta alternativa reemplazada en el menú';
  else raise exception 'FAIL 90-5'; end if;
end $$;

-- 6) Un ejercicio que NO está en el catálogo no se aplica (no se inventa)
do $$ begin
  begin
    perform public.apply_coach_proposal('50000000-0000-0000-0000-000000000004');
    raise exception 'FAIL 90-6';
  exception when raise_exception then
    if sqlerrm like 'FAIL%' then raise; end if;
    raise notice 'PASS 90-6: lo que no está en el catálogo no se aplica';
  end;
end $$;

-- 7) Rechazar = borrar la propuesta (el usuario puede, RLS de ai_conversations)
do $$ begin
  update public.ai_conversations set proposed_changes = null where id = '50000000-0000-0000-0000-000000000004';
  if (select proposed_changes from public.ai_conversations where id = '50000000-0000-0000-0000-000000000004') is null
  then raise notice 'PASS 90-7: el usuario puede rechazar una propuesta';
  else raise exception 'FAIL 90-7'; end if;
end $$;

-- 8) Un extraño no puede aplicar propuestas ajenas ni ver el contador de otro
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000015';
do $$ begin
  if (select count(*) from public.coach_usage) <> 0 then raise exception 'FAIL 90-8: ve contador ajeno'; end if;
  begin
    perform public.apply_coach_proposal('50000000-0000-0000-0000-000000000002');
    raise exception 'FAIL 90-8: aplicó ajena';
  exception when raise_exception then
    if sqlerrm like 'FAIL%' then raise; end if;
    raise notice 'PASS 90-8: propuestas y contador son privados';
  end;
end $$;

reset role;
select 'PRUEBAS COACH 0006 PASARON' as resultado;
