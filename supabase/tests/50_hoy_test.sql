-- Pruebas de la Etapa 3 (Hoy): seed de desarrollo + las consultas y escrituras
-- que hace la pantalla, como usuario autenticado. Usuarios: L (dueño), M (extraño).
\set ON_ERROR_STOP on
grant select, insert, update, delete on all tables in schema public to authenticated;
insert into auth.users values
 ('00000000-0000-0000-0000-000000000006','l@test'),
 ('00000000-0000-0000-0000-000000000007','m@test');

-- 1) El seed de desarrollo arma el plan de la semana (y no duplica si se corre dos veces)
\set email 'l@test'
\ir ../seed-dev-plan.sql
\ir ../seed-dev-plan.sql
do $$ begin
  if (select count(*) from public.meal_plans where user_id = '00000000-0000-0000-0000-000000000006') = 1
     and (select count(*) from public.meal_plan_slots s join public.meal_plans p on p.id = s.plan_id
          where p.user_id = '00000000-0000-0000-0000-000000000006' and s.meal = 'desayuno' and cardinality(s.recipe_ids) = 1) = 1
  then raise notice 'PASS 50-1: seed de desarrollo crea 1 plan con el desayuno de ejemplo (sin duplicar)';
  else raise exception 'FAIL 50-1'; end if;
end $$;

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000006';

-- 2) Lo que lee Hoy: plan vigente, su regla, la receta y sus ingredientes (para la tarjeta)
do $$ declare r record; n int; begin
  select p.rules, s.recipe_ids into r from public.meal_plans p join public.meal_plan_slots s on s.plan_id = p.id
   where p.user_id = auth.uid() and p.week_start <= current_date order by p.week_start desc limit 1;
  select count(*) into n from public.recipe_ingredients ri join public.foods f on f.id = ri.food_id
   where ri.recipe_id = r.recipe_ids[1];
  if cardinality(r.rules) = 1 and n = 4 then raise notice 'PASS 50-2: Hoy lee plan, regla, receta e ingredientes';
  else raise exception 'FAIL 50-2 (reglas %, ingredientes %)', cardinality(r.rules), n; end if;
end $$;

-- 3) Registrar del plan: la receta de ejemplo no tiene macros → se guarda con cifras NULL
do $$ declare rid uuid; begin
  select id into rid from public.recipes where title = 'Bistec a la mexicana con nopales';
  if (select kcal from public.recipes where id = rid) is not null then raise exception 'FAIL 50-3: el seed ya trae macros'; end if;
  insert into public.food_logs (user_id, logged_on, meal, recipe_id, servings, method)
  values (auth.uid(), current_date, 'desayuno', rid, 1, 'plan');
  raise notice 'PASS 50-3: registro del plan sin macros se guarda (se mostrará [DATO PENDIENTE])';
end $$;

-- 4) Buscar en foods (texto en español, sin importar mayúsculas) y registrar por búsqueda con cifras
do $$ declare fid uuid; begin
  select id into fid from public.foods where name ilike '%POLLO%' limit 1;
  if fid is null then raise exception 'FAIL 50-4: la búsqueda no encontró pollo'; end if;
  insert into public.food_logs (user_id, logged_on, meal, food_id, servings, method, kcal, protein_g, carbs_g, fat_g)
  values (auth.uid(), current_date, 'comida', fid, 2, 'busqueda', 220, 46, 0, 3);
  if (select sum(protein_g) from public.food_logs where logged_on = current_date) = 46
  then raise notice 'PASS 50-4: búsqueda en foods y registro con cifras suman a la proteína del día';
  else raise exception 'FAIL 50-4'; end if;
end $$;

-- 5) Un registro sin alimento ni receta lo rechaza la base (CHECK)
do $$ begin
  begin
    insert into public.food_logs (user_id, logged_on, meal) values (auth.uid(), current_date, 'cena');
    raise exception 'FAIL 50-5: aceptó registro vacío';
  exception when check_violation then raise notice 'PASS 50-5: registro sin alimento ni receta rechazado';
  end;
end $$;

-- 6) Otro usuario no ve el plan ni los registros de L
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000007';
do $$ begin
  if (select count(*) from public.meal_plans) = 0 and (select count(*) from public.food_logs) = 0
  then raise notice 'PASS 50-6: el plan y los registros son privados';
  else raise exception 'FAIL 50-6'; end if;
end $$;

reset role;
select 'PRUEBAS HOY PASARON' as resultado;
