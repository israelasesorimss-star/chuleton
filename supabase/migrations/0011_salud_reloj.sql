-- =============================================================
-- 0011 · Datos del reloj / teléfono (Etapa 8: HealthKit y Health Connect)
-- -------------------------------------------------------------
-- 1) Peso importado: UNO por día y por fuente (health_kit / health_connect).
--    Sin esto, cada sincronización duplicaría el peso y movería el peso
--    tendencial y los ajustes de calorías. Los registros manuales
--    (source = 'manual', 'bascula', 'coach') no cambian: pueden ser varios.
-- 2) sync_health(fuente, días): guarda en UNA llamada lo leído de los
--    últimos días.
--    - daily_metrics: upsert por (user_id, day) que NO borra lo que no
--      viene (coalesce): si hoy el reloj no trae HRV, se queda el HRV
--      que ya había; water_ml (captura manual en Hoy) nunca se toca.
--    - body_measurements: upsert del peso del día de esa fuente.
--    - Valores fuera de rango se ignoran (null), no tumban el lote.
--      Rangos de cordura, no reglas de salud.
--    security invoker: corre con RLS del usuario y el trigger de
--    consentimiento `datos_salud` (sin consentimiento, no se guarda nada).
-- La app SOLO lee del teléfono; nunca escribe en Salud / Health Connect.
-- Pruebas: supabase/tests/96_salud_reloj_test.sql
-- =============================================================

create unique index body_measurements_health_day_uidx
  on public.body_measurements (user_id, measured_on, source)
  where source in ('health_kit', 'health_connect');

create or replace function public.sync_health(p_source source_t, p_days jsonb)
returns int
language plpgsql security invoker set search_path = public as $$
declare
  d      jsonb;
  v_day  date;
  n      int := 0;
  -- Cada valor: número dentro de su rango, o null (fuera de rango se ignora)
  steps int; sleep int; rhr int; hrv numeric; vo2 numeric; kg numeric;
begin
  if auth.uid() is null then raise exception 'No autenticado'; end if;
  if p_source not in ('health_kit', 'health_connect') then raise exception 'Fuente no válida'; end if;
  if jsonb_typeof(p_days) <> 'array' or jsonb_array_length(p_days) > 31 then
    raise exception 'Se esperan hasta 31 días';
  end if;

  for d in select * from jsonb_array_elements(p_days) loop
    v_day := (d->>'day')::date;
    -- Solo los últimos 31 días y nunca el futuro (margen de 1 día por zona horaria)
    if v_day is null or v_day < current_date - 31 or v_day > current_date + 1 then continue; end if;

    steps := case when (d->>'steps')::numeric between 0 and 200000 then round((d->>'steps')::numeric)::int end;
    sleep := case when (d->>'sleep_min')::numeric between 0 and 1440 then round((d->>'sleep_min')::numeric)::int end;
    rhr   := case when (d->>'resting_hr')::numeric between 20 and 250 then round((d->>'resting_hr')::numeric)::int end;
    hrv   := case when (d->>'hrv_ms')::numeric between 0 and 2000 then round((d->>'hrv_ms')::numeric, 1) end;
    vo2   := case when (d->>'vo2max')::numeric between 5 and 99.9 then round((d->>'vo2max')::numeric, 1) end;
    kg    := case when (d->>'weight_kg')::numeric between 30 and 350 then round((d->>'weight_kg')::numeric, 2) end;

    if coalesce(steps, sleep, rhr) is not null or coalesce(hrv, vo2) is not null then
      insert into public.daily_metrics as m (user_id, day, steps, sleep_min, resting_hr, hrv_ms, vo2max, source, updated_at)
      values (auth.uid(), v_day, steps, sleep, rhr, hrv, vo2, p_source, now())
      on conflict (user_id, day) do update set
        steps      = coalesce(excluded.steps, m.steps),
        sleep_min  = coalesce(excluded.sleep_min, m.sleep_min),
        resting_hr = coalesce(excluded.resting_hr, m.resting_hr),
        hrv_ms     = coalesce(excluded.hrv_ms, m.hrv_ms),
        vo2max     = coalesce(excluded.vo2max, m.vo2max),
        source     = excluded.source,
        updated_at = now();
      n := n + 1;
    end if;

    if kg is not null then
      insert into public.body_measurements (user_id, measured_on, weight_kg, source)
      values (auth.uid(), v_day, kg, p_source)
      on conflict (user_id, measured_on, source) where source in ('health_kit', 'health_connect')
      do update set weight_kg = excluded.weight_kg;
    end if;
  end loop;
  return n;
end $$;

grant execute on function public.sync_health(source_t, jsonb) to authenticated;
