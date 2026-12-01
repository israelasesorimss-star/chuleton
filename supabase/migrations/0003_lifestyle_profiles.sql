-- =============================================================
-- 0003 · lifestyle_profiles: respuestas del onboarding sin columna
-- -------------------------------------------------------------
-- Aprobada por el dueño (Etapa 2). Antes, estas respuestas solo
-- vivían en memoria y se perdían al terminar el onboarding:
--   bloque 4: antecedentes familiares
--   bloque 5: deportes, pasos habituales, tipo de trabajo
--   bloque 6: horarios de comida, quién cocina, restricciones, presupuesto
--   bloque 7: horas de sueño, estrés, dispositivos
-- Una fila por usuario (PK = user_id) que se actualiza con upsert.
--
-- Reglas (CLAUDE.md §5.1):
--  * RLS: el dueño hace todo; el coach asignado solo lee (como las demás tablas personales).
--  * Antecedentes familiares, sueño y estrés son datos de salud → mismo trigger de
--    consentimiento `datos_salud` que health_conditions/body_measurements.
--  * Borrar cuenta: on delete cascade desde auth.users.
-- Rangos: los mismos que valida la app (apps/mobile/src/features/onboarding/validation.ts).
-- =============================================================

create table public.lifestyle_profiles (
  user_id            uuid primary key references auth.users(id) on delete cascade,
  -- bloque 4 · salud
  family_history     text,
  -- bloque 5 · actividad
  sports             text,
  usual_daily_steps  int check (usual_daily_steps between 0 and 100000),
  work_type          text,
  -- bloque 6 · alimentación (texto libre hasta que la especificación cierre opciones)
  meal_times         text,
  who_cooks          text,
  food_restrictions  text,
  food_budget_note   text,
  -- bloque 7 · estilo de vida
  sleep_hours        numeric(3,1) check (sleep_hours between 0 and 24),
  stress_1_10        int check (stress_1_10 between 1 and 10),
  devices            text[] not null default '{}',
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create trigger t_lifestyle_profiles_upd before update on public.lifestyle_profiles
  for each row execute function public.touch_updated_at();

-- Datos de salud: sin consentimiento vigente no se escribe (función de 0001)
create trigger t_lifestyle_profiles_consent before insert or update on public.lifestyle_profiles
  for each row execute function public.require_health_consent();

alter table public.lifestyle_profiles enable row level security;
create policy lifestyle_profiles_owner on public.lifestyle_profiles for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy lifestyle_profiles_coach_read on public.lifestyle_profiles for select to authenticated
  using (public.is_coach_of(user_id));
