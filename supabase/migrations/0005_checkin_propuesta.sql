-- =============================================================
-- 0005 · Check-in semanal: la IA/servidor PROPONE, el usuario DECIDE
-- -------------------------------------------------------------
-- Antes: checkin-weekly insertaba la meta nueva en `targets` en cuanto
-- corría (la meta cambiaba antes de que el usuario aceptara).
-- Ahora (Etapa 5, docs/PROMPTS.md):
--   1) checkin-weekly guarda la PROPUESTA en weekly_checkins (columnas nuevas)
--      sin tocar `targets`.
--   2) Aceptar  → decide_checkin crea la meta nueva (copia exacta de la
--      propuesta: la app NUNCA recalcula) y marca accepted = true.
--   3) Rechazar → accepted = false; la meta anterior sigue vigente.
--      No hay fila de `targets` que revertir: nunca se creó.
-- Todo en una sola transacción (función SQL), con los permisos del usuario.
-- Pruebas: supabase/tests/80_checkin_test.sql
-- =============================================================

alter table public.weekly_checkins
  add column proposed_kcal      int check (proposed_kcal between 1000 and 6000),  -- mismo rango que targets.kcal
  add column proposed_protein_g int,
  add column proposed_carbs_g   int,
  add column proposed_fat_g     int,
  add column reason_text        text,
  add column decided_at         timestamptz;

-- Acepta o rechaza el check-in. Devuelve el id de la meta creada (o null).
create or replace function public.decide_checkin(p_checkin uuid, p_accept boolean)
returns uuid
language plpgsql security invoker set search_path = public as $$
declare
  c        public.weekly_checkins%rowtype;
  cur      record;
  today    date;
  new_id   uuid;
begin
  -- Solo el dueño (RLS de weekly_checkins aplica: security invoker)
  select * into c from public.weekly_checkins where id = p_checkin and user_id = auth.uid() for update;
  if not found then raise exception 'Check-in no encontrado'; end if;
  if c.accepted is not null then raise exception 'Este check-in ya se decidió'; end if;
  if exists (select 1 from public.weekly_checkins w where w.user_id = c.user_id and w.week_start > c.week_start) then
    raise exception 'Hay un check-in más reciente';
  end if;

  update public.weekly_checkins set accepted = p_accept, decided_at = now() where id = c.id;

  -- Solo al aceptar un cambio real se crea la meta nueva (copia de la propuesta)
  if p_accept and c.kcal_change <> 0 and c.proposed_kcal is not null then
    -- Fecha de hoy en la zona del usuario (nunca UTC)
    select (now() at time zone coalesce(p.timezone, 'America/Mexico_City'))::date into today
      from public.profiles p where p.id = c.user_id;
    today := coalesce(today, (now() at time zone 'America/Mexico_City')::date);
    -- Pasos y agua se conservan de la meta vigente
    select t.steps, t.water_ml into cur from public.targets t
      where t.user_id = c.user_id order by t.effective_from desc, t.created_at desc limit 1;
    insert into public.targets (user_id, effective_from, kcal, protein_g, carbs_g, fat_g, steps, water_ml, reason_kind, reason_text)
    values (c.user_id, today, c.proposed_kcal, c.proposed_protein_g, c.proposed_carbs_g, c.proposed_fat_g,
            coalesce(cur.steps, 8000), coalesce(cur.water_ml, 2500), 'ajuste_semanal', c.reason_text)
    returning id into new_id;
  end if;
  return new_id;
end $$;

grant execute on function public.decide_checkin(uuid, boolean) to authenticated;

-- ---------- Cron: lunes 6:00 hora de México ----------
-- México no usa horario de verano desde 2022: 6:00 CDMX = 12:00 UTC todo el año.
-- Solo se programa donde existen pg_cron y pg_net (Supabase); en el Postgres de
-- pruebas local se omite. La URL del proyecto y la llave de servicio NO van aquí:
-- se guardan en Vault (README → "Programar el check-in semanal").
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron')
     and exists (select 1 from pg_available_extensions where name = 'pg_net') then
    create extension if not exists pg_cron;
    create extension if not exists pg_net;
    perform cron.schedule('checkin-weekly-lunes-6am-mx', '0 12 * * 1', $cron$
      select net.http_post(
        url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url') || '/functions/v1/checkin-weekly',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'service_role_key')),
        body := '{}'::jsonb
      );
    $cron$);
  else
    raise notice 'pg_cron/pg_net no disponibles: el cron del check-in no se programó (normal en pruebas locales).';
  end if;
end $$;
