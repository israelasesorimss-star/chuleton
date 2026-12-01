-- Pruebas de la migración 0002 (hogares sin recursión + coach solo lectura).
-- Cada bloque debe imprimir PASS. Corre después de 10_rls_test.sql en la misma base.
-- Usuarios: D (dueño), E (coach de D), F (miembro del hogar de D), G (extraño)
\set ON_ERROR_STOP on
grant select, insert, update, delete on all tables in schema public to authenticated;

insert into auth.users values
 ('00000000-0000-0000-0000-00000000000d','d@test'),
 ('00000000-0000-0000-0000-00000000000e','e@test'),
 ('00000000-0000-0000-0000-00000000000f','f@test'),
 ('00000000-0000-0000-0000-000000000001','g@test');
insert into public.coach_assignments(coach_id, client_id) values
 ('00000000-0000-0000-0000-00000000000e','00000000-0000-0000-0000-00000000000d');

-- Datos de D (creados como superusuario, sin RLS)
insert into public.households(id, name, owner_id) values
 ('10000000-0000-0000-0000-000000000001','Casa D','00000000-0000-0000-0000-00000000000d');
insert into public.household_members(household_id, user_id) values
 ('10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-00000000000d'),
 ('10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-00000000000f');
insert into public.meal_plans(id, user_id, household_id, week_start) values
 ('20000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-00000000000d', null, current_date),  -- plan personal
 ('20000000-0000-0000-0000-000000000002', null, '10000000-0000-0000-0000-000000000001', current_date); -- plan del hogar
insert into public.programs(id, user_id, name, days_per_week, starts_on) values
 ('30000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-00000000000d','Programa D',3,current_date);
insert into public.program_sessions(id, program_id, weekday, focus) values
 ('40000000-0000-0000-0000-000000000001','30000000-0000-0000-0000-000000000001',1,'pierna');
insert into public.session_exercises(session_id, exercise_id, position, sets, reps_min, reps_max)
select '40000000-0000-0000-0000-000000000001', id, 1, 3, 8, 12 from public.exercises limit 1;

set role authenticated;

-- 1) El dueño lee sus planes (antes: "infinite recursion detected")
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
do $$ begin
  if (select count(*) from public.meal_plans) = 2 then raise notice 'PASS 0002-1: dueño lee sus planes sin recursión';
  else raise exception 'FAIL 0002-1'; end if;
end $$;

-- 2) El miembro del hogar ve el plan del hogar, no el personal de D
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000f';
do $$ begin
  if (select count(*) from public.meal_plans) = 1 and (select count(*) from public.households) = 1
  then raise notice 'PASS 0002-2: miembro ve solo el plan del hogar';
  else raise exception 'FAIL 0002-2'; end if;
end $$;

-- 3) El miembro (no dueño del hogar) no puede borrar el plan del hogar
do $$ declare n int; begin
  delete from public.meal_plans;
  get diagnostics n = row_count;
  if n = 0 then raise notice 'PASS 0002-3: miembro no borra el plan del hogar'; else raise exception 'FAIL 0002-3'; end if;
end $$;

-- 4) Un extraño no ve nada ni puede meterse al hogar
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
do $$ begin
  if (select count(*) from public.meal_plans) <> 0 or (select count(*) from public.households) <> 0 then
    raise exception 'FAIL 0002-4: extraño ve datos';
  end if;
  begin
    insert into public.household_members(household_id, user_id)
    values ('10000000-0000-0000-0000-000000000001', auth.uid());
    raise exception 'FAIL 0002-4: extraño se unió al hogar';
  exception when insufficient_privilege then raise notice 'PASS 0002-4: extraño sin acceso al hogar';
  end;
end $$;

-- 5) El coach sigue LEYENDO el plan y el programa de su cliente
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000e';
do $$ begin
  if (select count(*) from public.meal_plans) = 1
     and (select count(*) from public.program_sessions) = 1
     and (select count(*) from public.session_exercises) = 1
  then raise notice 'PASS 0002-5: coach lee plan y programa del cliente';
  else raise exception 'FAIL 0002-5'; end if;
end $$;

-- 6) El coach NO puede borrar planes, sesiones ni ejercicios del cliente (antes sí podía)
do $$ declare n1 int; n2 int; n3 int; begin
  delete from public.meal_plans;        get diagnostics n1 = row_count;
  delete from public.session_exercises; get diagnostics n2 = row_count;
  delete from public.program_sessions;  get diagnostics n3 = row_count;
  if n1 + n2 + n3 = 0 then raise notice 'PASS 0002-6: coach no borra datos del cliente';
  else raise exception 'FAIL 0002-6: coach borró % filas', n1 + n2 + n3; end if;
end $$;

-- 7) El coach NO puede agregar opciones al plan del cliente (antes sí podía)
do $$ begin
  begin
    insert into public.meal_plan_slots(plan_id, meal) values ('20000000-0000-0000-0000-000000000001', 'cena');
    raise exception 'FAIL 0002-7: coach escribió en el plan';
  exception when insufficient_privilege then raise notice 'PASS 0002-7: coach no escribe en el plan del cliente';
  end;
end $$;

-- 8) El dueño SÍ escribe en lo suyo
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
do $$ declare n int; begin
  insert into public.meal_plan_slots(plan_id, meal) values ('20000000-0000-0000-0000-000000000001', 'cena');
  insert into public.meal_plan_slots(plan_id, meal) values ('20000000-0000-0000-0000-000000000002', 'comida');
  update public.program_sessions set focus = 'pierna y core'; get diagnostics n = row_count;
  if n = 1 and (select count(*) from public.meal_plan_slots) = 2
  then raise notice 'PASS 0002-8: dueño escribe en su plan, su hogar y su programa';
  else raise exception 'FAIL 0002-8'; end if;
end $$;

reset role;
select 'PRUEBAS RLS 0002 PASARON' as resultado;
