-- Pruebas de la Etapa 8 (datos del reloj): sync_health y peso uno-por-día.
-- Usuarios: S (con consentimiento), T (sin consentimiento).
\set ON_ERROR_STOP on
grant select, insert, update, delete on all tables in schema public to authenticated;
insert into auth.users values
 ('00000000-0000-0000-0000-000000000023','s@test'),
 ('00000000-0000-0000-0000-000000000024','t@test');

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000024';

-- 1) Sin consentimiento datos_salud: no se guarda nada
do $$ begin
  begin
    perform public.sync_health('health_connect', jsonb_build_array(jsonb_build_object('day', current_date, 'steps', 5000)));
    raise exception 'FAIL 96-1: guardó sin consentimiento';
  exception when others then
    if sqlerrm like 'FAIL%' then raise; end if;
    raise notice 'PASS 96-1: sin consentimiento no se guardan datos del reloj';
  end;
end $$;

set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000023';
insert into public.consents(user_id, kind, version) values (auth.uid(), 'datos_salud', 'pendiente-legal-v0');

-- 2) Guarda métricas y peso; el agua (captura manual) no se toca
do $$ declare r record; begin
  insert into public.daily_metrics(user_id, day, water_ml, source) values (auth.uid(), current_date, 1500, 'manual');
  perform public.sync_health('health_connect', jsonb_build_array(
    jsonb_build_object('day', current_date, 'steps', 8123, 'sleep_min', 412, 'resting_hr', 58, 'hrv_ms', 41.26, 'vo2max', 38.44, 'weight_kg', 82.456)));
  select * into r from public.daily_metrics where user_id = auth.uid() and day = current_date;
  if r.steps = 8123 and r.sleep_min = 412 and r.resting_hr = 58 and r.hrv_ms = 41.3 and r.vo2max = 38.4
     and r.water_ml = 1500 and r.source = 'health_connect'
     and (select weight_kg from public.body_measurements where user_id = auth.uid() and source = 'health_connect') = 82.46
  then raise notice 'PASS 96-2: métricas y peso guardados; agua intacta';
  else raise exception 'FAIL 96-2'; end if;
end $$;

-- 3) Re-sincronizar: no duplica peso y no borra lo que no viene
do $$ declare r record; begin
  perform public.sync_health('health_connect', jsonb_build_array(
    jsonb_build_object('day', current_date, 'steps', 9000, 'weight_kg', 82.1)));
  select * into r from public.daily_metrics where user_id = auth.uid() and day = current_date;
  if r.steps = 9000 and r.hrv_ms = 41.3 and r.sleep_min = 412
     and (select count(*) from public.body_measurements where user_id = auth.uid() and source = 'health_connect') = 1
     and (select weight_kg from public.body_measurements where user_id = auth.uid() and source = 'health_connect') = 82.10
  then raise notice 'PASS 96-3: re-sincronizar actualiza sin duplicar ni borrar';
  else raise exception 'FAIL 96-3'; end if;
end $$;

-- 4) Los pesos manuales del mismo día siguen permitidos (varios)
do $$ begin
  insert into public.body_measurements(user_id, measured_on, weight_kg) values (auth.uid(), current_date, 82.0), (auth.uid(), current_date, 81.9);
  if (select count(*) from public.body_measurements where user_id = auth.uid() and measured_on = current_date) = 3
  then raise notice 'PASS 96-4: pesos manuales no afectados por la regla uno-por-día';
  else raise exception 'FAIL 96-4'; end if;
end $$;

-- 5) Fuera de rango o fuera de fecha se ignora; fuente manual rechazada
do $$ declare n int; begin
  n := public.sync_health('health_kit', jsonb_build_array(
    jsonb_build_object('day', current_date - 1, 'steps', -5, 'resting_hr', 400, 'weight_kg', 900),
    jsonb_build_object('day', current_date + 5, 'steps', 100),
    jsonb_build_object('day', current_date - 60, 'steps', 100)));
  if n = 0 and not exists (select 1 from public.daily_metrics where user_id = auth.uid() and day <> current_date)
     and not exists (select 1 from public.body_measurements where user_id = auth.uid() and source = 'health_kit')
  then raise notice 'PASS 96-5: valores fuera de rango y fechas inválidas ignorados';
  else raise exception 'FAIL 96-5'; end if;
  begin
    perform public.sync_health('manual', '[]'::jsonb);
    raise exception 'FAIL 96-5b';
  exception when raise_exception then
    if sqlerrm like 'FAIL%' then raise; end if;
  end;
end $$;

-- 6) Privacidad: T no ve los datos de S
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000024';
do $$ begin
  if (select count(*) from public.daily_metrics) = 0 and (select count(*) from public.body_measurements) = 0
  then raise notice 'PASS 96-6: los datos del reloj son privados';
  else raise exception 'FAIL 96-6'; end if;
end $$;

reset role;
select 'PRUEBAS SALUD RELOJ PASARON' as resultado;
