-- Pruebas de la migración 0005 (check-in: proponer → aceptar/rechazar), como usuario autenticado.
-- Usuarios: R (acepta), S (rechaza), T (extraño). Datos de partida: meta inicial 2272 kcal.
\set ON_ERROR_STOP on
grant select, insert, update, delete on all tables in schema public to authenticated;
insert into auth.users values
 ('00000000-0000-0000-0000-000000000011','r@test'),
 ('00000000-0000-0000-0000-000000000012','s@test'),
 ('00000000-0000-0000-0000-000000000013','t@test');
-- Meta vigente y check-in con PROPUESTA (lo que escribe checkin-weekly con service role)
insert into public.targets (user_id, effective_from, kcal, protein_g, carbs_g, fat_g, steps, water_ml, reason_kind)
select u, current_date - 14, 2272, 172, 241, 68, 9000, 3000, 'inicial'
from unnest(array['00000000-0000-0000-0000-000000000011','00000000-0000-0000-0000-000000000012']::uuid[]) u;
insert into public.weekly_checkins (id, user_id, week_start, trend_weight_kg, adherence_pct, kcal_change,
  proposed_kcal, proposed_protein_g, proposed_carbs_g, proposed_fat_g, reason_text) values
 ('40000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000011', current_date - 1, 95.1, 86, -150, 2122, 172, 212, 64, 'Bajamos 150 kcal/día según tu tendencia de la semana.'),
 ('40000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000012', current_date - 1, 95.1, 86, -150, 2122, 172, 212, 64, 'Bajamos 150 kcal/día según tu tendencia de la semana.');

set role authenticated;

-- 1) La propuesta NO cambia la meta: sigue vigente la anterior hasta decidir
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000011';
do $$ begin
  if (select kcal from public.targets order by effective_from desc, created_at desc limit 1) = 2272
  then raise notice 'PASS 80-1: la propuesta no cambia la meta vigente';
  else raise exception 'FAIL 80-1'; end if;
end $$;

-- 2) Aceptar → meta nueva = copia exacta de la propuesta (pasos y agua conservados)
do $$ declare tid uuid; t record; begin
  tid := public.decide_checkin('40000000-0000-0000-0000-000000000001', true);
  select * into t from public.targets where id = tid;
  if t.kcal = 2122 and t.protein_g = 172 and t.carbs_g = 212 and t.fat_g = 64 and t.steps = 9000 and t.water_ml = 3000
     and t.reason_kind = 'ajuste_semanal'
     and (select accepted from public.weekly_checkins where id = '40000000-0000-0000-0000-000000000001')
     and (select kcal from public.targets order by effective_from desc, created_at desc limit 1) = 2122
  then raise notice 'PASS 80-2: aceptar crea la meta propuesta y queda vigente';
  else raise exception 'FAIL 80-2'; end if;
end $$;

-- 3) No se puede decidir dos veces
do $$ begin
  begin
    perform public.decide_checkin('40000000-0000-0000-0000-000000000001', false);
    raise exception 'FAIL 80-3: decidió dos veces';
  exception when raise_exception then
    if sqlerrm like 'FAIL%' then raise; end if;
    raise notice 'PASS 80-3: un check-in se decide una sola vez';
  end;
end $$;

-- 4) Rechazar → accepted = false y la meta anterior sigue (nada que revertir)
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000012';
do $$ declare tid uuid; begin
  tid := public.decide_checkin('40000000-0000-0000-0000-000000000002', false);
  if tid is null and (select count(*) from public.targets) = 1
     and (select kcal from public.targets limit 1) = 2272
     and (select accepted from public.weekly_checkins) = false
  then raise notice 'PASS 80-4: rechazar conserva la meta anterior';
  else raise exception 'FAIL 80-4'; end if;
end $$;

-- 5) Un extraño no puede decidir el check-in de otro (ni lo ve)
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000013';
do $$ begin
  begin
    perform public.decide_checkin('40000000-0000-0000-0000-000000000002', true);
    raise exception 'FAIL 80-5: decidió un check-in ajeno';
  exception when raise_exception then
    if sqlerrm like 'FAIL%' then raise; end if;
    raise notice 'PASS 80-5: no se puede decidir el check-in de otra persona';
  end;
end $$;

-- 6) Una propuesta bajo 1000 kcal no se puede guardar (mismo CHECK que targets, D-21)
reset role;
do $$ begin
  begin
    update public.weekly_checkins set proposed_kcal = 950 where id = '40000000-0000-0000-0000-000000000001';
    raise exception 'FAIL 80-6';
  exception when check_violation then raise notice 'PASS 80-6: propuesta < 1000 kcal rechazada por la base';
  end;
end $$;

select 'PRUEBAS CHECKIN 0005 PASARON' as resultado;
