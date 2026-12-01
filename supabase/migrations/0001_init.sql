-- =============================================================
-- CHULETÓN · Esquema inicial (Supabase / Postgres 15+)
-- -------------------------------------------------------------
-- 32 tablas en 10 dominios. Reglas clave:
--  * Toda tabla con datos personales tiene user_id y RLS activado.
--  * El dueño ve/edita lo suyo; un coach asignado solo LEE salud,
--    medición, plan y entreno de sus clientes.
--  * No se escriben datos de salud sin consentimiento vigente.
--  * Catálogos (alimentos, ejercicios, productos) son de lectura
--    pública para usuarios autenticados; solo admin escribe.
-- =============================================================

create extension if not exists "pgcrypto";

-- ---------- Tipos ------------------------------------------------
create type sex_t        as enum ('male','female');
create type goal_t       as enum ('perder_grasa','recomposicion','ganar_musculo','mantener');
create type level_t      as enum ('principiante','intermedio','avanzado');
create type role_t       as enum ('user','coach','admin');
create type consent_t    as enum ('privacidad','datos_salud','marketing','terminos');
create type parq_t       as enum ('apto','precaucion','referir');
create type source_t     as enum ('manual','bascula','health_kit','health_connect','coach');
create type target_why_t as enum ('inicial','ajuste_semanal','coach','manual');
create type meal_t       as enum ('desayuno','comida','cena','colacion');
create type log_method_t as enum ('busqueda','foto','plan','codigo_barras');
create type smae_group_t as enum ('verduras','frutas','cereales_tuberculos','leguminosas',
  'aoa_muy_bajo_grasa','aoa_bajo_grasa','aoa_moderado_grasa','aoa_alto_grasa',
  'leche','aceites_grasas','azucares','libres','otros');
create type offer_t      as enum ('afiliado','propio','vendedor');
create type vendor_st_t  as enum ('pendiente','verificado','suspendido');
create type sub_st_t     as enum ('trial','active','grace','expired','cancelled');

-- ---------- Funciones de apoyo -----------------------------------
create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

-- =================================================================
-- 1. CUENTA
-- =================================================================
create table public.profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  display_name  text,
  sex           sex_t,
  birthdate     date,
  height_cm     numeric(5,1) check (height_cm between 100 and 250),
  goal          goal_t default 'recomposicion',
  level         level_t default 'intermedio',
  role          role_t not null default 'user',
  timezone      text not null default 'America/Mexico_City',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table public.consents (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  kind        consent_t not null,
  version     text not null,
  accepted_at timestamptz not null default now(),
  revoked_at  timestamptz
);

create table public.households (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  owner_id   uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.household_members (
  household_id uuid not null references public.households(id) on delete cascade,
  user_id      uuid not null references auth.users(id) on delete cascade,
  role         text not null default 'miembro',
  primary key (household_id, user_id)
);

-- =================================================================
-- 2. SALUD
-- =================================================================
create table public.health_screenings (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  answers     jsonb not null,           -- respuestas PAR-Q+ y seguimientos
  result      parq_t not null,
  taken_at    timestamptz not null default now(),
  valid_until date not null default (current_date + 365)
);

create table public.health_conditions (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  condition  text,
  medication text,
  uses_glp1  boolean not null default false,
  notes      text,
  created_at timestamptz not null default now()
);

-- =================================================================
-- 3. MEDICIÓN
-- =================================================================
create table public.body_measurements (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users(id) on delete cascade,
  measured_on     date not null,
  weight_kg       numeric(5,2) check (weight_kg between 30 and 350),
  waist_cm        numeric(5,1) check (waist_cm between 40 and 250),
  body_fat_pct    numeric(4,1) check (body_fat_pct between 2 and 70),
  muscle_mass_kg  numeric(5,2),
  photo_front_path text,
  photo_side_path  text,
  source          source_t not null default 'manual',
  created_at      timestamptz not null default now()
);
create index on public.body_measurements (user_id, measured_on);

create table public.daily_metrics (
  user_id      uuid not null references auth.users(id) on delete cascade,
  day          date not null,
  steps        int,
  sleep_min    int,
  resting_hr   int,
  hrv_ms       numeric(5,1),
  vo2max       numeric(4,1),
  water_ml     int,
  source       source_t not null default 'health_kit',
  updated_at   timestamptz not null default now(),
  primary key (user_id, day)
);

-- =================================================================
-- 4. PLAN
-- =================================================================
create table public.targets (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references auth.users(id) on delete cascade,
  effective_from date not null,
  kcal           int not null check (kcal between 1000 and 6000),
  protein_g      int not null,
  carbs_g        int not null,
  fat_g          int not null,
  steps          int not null default 8000,
  water_ml       int not null default 2500,
  reason_kind    target_why_t not null,
  reason_text    text,
  created_at     timestamptz not null default now()
);
create index on public.targets (user_id, effective_from desc);

create table public.weekly_checkins (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users(id) on delete cascade,
  week_start      date not null,
  trend_weight_kg numeric(5,2),
  waist_cm        numeric(5,1),
  adherence_pct   int check (adherence_pct between 0 and 100),
  energy_1_10     int check (energy_1_10 between 1 and 10),
  kcal_change     int not null default 0,
  accepted        boolean,             -- el usuario acepta o no el ajuste
  created_at      timestamptz not null default now(),
  unique (user_id, week_start)
);

-- =================================================================
-- 5. NUTRICIÓN
-- =================================================================
create table public.foods (
  id           uuid primary key default gen_random_uuid(),
  name         text not null,
  brand        text,
  barcode      text unique,
  smae_group   smae_group_t not null,
  portion_desc text not null,         -- "1 taza", "30 g", "1 pieza mediana"
  portion_g    numeric(7,2),
  kcal         numeric(7,2) not null,
  protein_g    numeric(6,2) not null,
  carbs_g      numeric(6,2) not null,
  fat_g        numeric(6,2) not null,
  fiber_g      numeric(6,2),
  country      text not null default 'MX',
  verified     boolean not null default false,
  created_at   timestamptz not null default now()
);
create index on public.foods using gin (to_tsvector('spanish', name));

create table public.recipes (
  id           uuid primary key default gen_random_uuid(),
  title        text not null,
  meal         meal_t not null,
  servings     int not null default 1,
  why_it_works text,                  -- "Por qué funciona para ti"
  steps        text,
  tags         text[] not null default '{}',  -- 'para_llevar','sin_chile','sin_huevo'
  kcal         int, protein_g int, carbs_g int, fat_g int,
  created_by   uuid references auth.users(id),
  created_at   timestamptz not null default now()
);

create table public.recipe_ingredients (
  recipe_id uuid not null references public.recipes(id) on delete cascade,
  food_id   uuid not null references public.foods(id),
  grams     numeric(7,2) not null,     -- peso en CRUDO
  note      text,
  primary key (recipe_id, food_id)
);

create table public.meal_plans (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid references auth.users(id) on delete cascade,
  household_id uuid references public.households(id) on delete cascade,
  week_start   date not null,
  rules        text[] not null default '{}',   -- "las 7 reglas" de la semana
  created_at   timestamptz not null default now(),
  check (user_id is not null or household_id is not null)
);

create table public.meal_plan_slots (
  id         uuid primary key default gen_random_uuid(),
  plan_id    uuid not null references public.meal_plans(id) on delete cascade,
  meal       meal_t not null,
  at_time    time,
  recipe_ids uuid[] not null default '{}',    -- opciones intercambiables
  scale_by_user jsonb                          -- {"user_id": 1.25} porciones por miembro del hogar
);

create table public.food_logs (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  logged_on   date not null,
  meal        meal_t not null,
  food_id     uuid references public.foods(id),
  recipe_id   uuid references public.recipes(id),
  servings    numeric(5,2) not null default 1,
  method      log_method_t not null default 'busqueda',
  kcal        int, protein_g int, carbs_g int, fat_g int,
  created_at  timestamptz not null default now(),
  check (food_id is not null or recipe_id is not null)
);
create index on public.food_logs (user_id, logged_on);

-- =================================================================
-- 6. ENTRENAMIENTO
-- =================================================================
create table public.exercises (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  pattern    text not null,     -- sentadilla, bisagra, empuje, jalón, acarreo, core, metabólico
  equipment  text[] not null default '{}',
  muscles    text[] not null default '{}',
  level      level_t not null default 'principiante',
  video_url  text,
  cues       text
);

create table public.programs (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  name        text not null,
  days_per_week int not null check (days_per_week between 1 and 7),
  starts_on   date not null,
  active      boolean not null default true
);

create table public.program_sessions (
  id         uuid primary key default gen_random_uuid(),
  program_id uuid not null references public.programs(id) on delete cascade,
  weekday    int not null check (weekday between 1 and 7),   -- 1 = lunes
  focus      text not null,
  is_high_intensity boolean not null default false
);

create table public.session_exercises (
  id          uuid primary key default gen_random_uuid(),
  session_id  uuid not null references public.program_sessions(id) on delete cascade,
  exercise_id uuid not null references public.exercises(id),
  position    int not null,
  sets        int not null,
  reps_min    int not null,
  reps_max    int not null,
  target_rpe  numeric(3,1),
  rest_sec    int
);

create table public.workout_logs (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  session_id  uuid references public.program_sessions(id),
  started_at  timestamptz not null,
  ended_at    timestamptz,
  session_rpe numeric(3,1),
  notes       text
);

create table public.set_logs (
  id          uuid primary key default gen_random_uuid(),
  workout_id  uuid not null references public.workout_logs(id) on delete cascade,
  user_id     uuid not null references auth.users(id) on delete cascade,
  exercise_id uuid not null references public.exercises(id),
  set_number  int not null,
  weight_kg   numeric(6,2),
  reps        int,
  rpe         numeric(3,1),
  e1rm_kg     numeric(6,2)
);

create table public.sport_sessions (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users(id) on delete cascade,
  sport        text not null default 'squash',
  played_on    date not null,
  duration_min int not null,
  avg_hr       int,
  max_hr       int,
  rpe          numeric(3,1),
  precheck_ok  boolean            -- chequeo de síntomas previo al partido
);

-- =================================================================
-- 7. COACH
-- =================================================================
create table public.coach_assignments (
  coach_id  uuid not null references auth.users(id) on delete cascade,
  client_id uuid not null references auth.users(id) on delete cascade,
  active    boolean not null default true,
  since     date not null default current_date,
  primary key (coach_id, client_id)
);

create table public.messages (
  id         uuid primary key default gen_random_uuid(),
  thread_user uuid not null references auth.users(id) on delete cascade,  -- cliente dueño del hilo
  sender_id  uuid not null references auth.users(id),
  body       text not null,
  attachment_path text,
  created_at timestamptz not null default now()
);

create table public.ai_conversations (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  messages   jsonb not null default '[]',
  summary    text,
  proposed_changes jsonb,             -- cambios que el usuario debe aprobar
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- =================================================================
-- 8. NEGOCIO
-- =================================================================
create table public.subscriptions (
  user_id      uuid primary key references auth.users(id) on delete cascade,
  entitlement  text not null,          -- 'premium', 'premium_coach'
  product_id   text,
  status       sub_st_t not null,
  expires_at   timestamptz,
  updated_at   timestamptz not null default now()
);

-- =================================================================
-- 9. TIENDA
-- =================================================================
create table public.vendors (
  id               uuid primary key default gen_random_uuid(),
  legal_name       text not null,
  rfc              text,
  sanitary_notice  text,               -- aviso de funcionamiento COFEPRIS
  status           vendor_st_t not null default 'pendiente',
  commission_pct   numeric(4,1) not null default 15,
  created_at       timestamptz not null default now()
);

create table public.products (
  id              uuid primary key default gen_random_uuid(),
  name            text not null,
  category        text not null,       -- proteina, creatina, barras, electrolitos, accesorios
  description     text,
  sanitary_legends text[] not null default '{"Este producto no es un medicamento"}',
  image_path      text,
  active          boolean not null default true
);

create table public.product_offers (
  id         uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  kind       offer_t not null,
  vendor_id  uuid references public.vendors(id),
  url        text not null,             -- link de afiliado o checkout externo (nunca compra in-app)
  price_mxn  numeric(10,2),
  sponsored  boolean not null default false,
  active     boolean not null default true,
  check (kind <> 'vendedor' or vendor_id is not null)
);

create table public.recommendations (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  offer_id    uuid not null references public.product_offers(id),
  reason      text not null,            -- 'brecha_proteina', 'kit_squash', ...
  sponsored   boolean not null default false,
  shown_at    timestamptz not null default now(),
  clicked_at  timestamptz,
  purchased_at timestamptz,
  order_ref   text
);

-- =================================================================
-- 10. SISTEMA
-- =================================================================
create table public.audit_log (
  id         bigint generated always as identity primary key,
  actor_id   uuid,
  subject_id uuid,
  table_name text not null,
  action     text not null,
  at         timestamptz not null default now()
);

-- ---------- Funciones de apoyo (después de las tablas que consultan) ----
create or replace function public.current_role_name() returns role_t
language sql stable security definer set search_path = public as $$
  select coalesce((select role from public.profiles where id = auth.uid()), 'user'::role_t)
$$;

create or replace function public.is_admin() returns boolean
language sql stable as $$ select public.current_role_name() = 'admin' $$;

-- ¿El usuario actual es coach asignado (activo) de target_user?
create or replace function public.is_coach_of(target_user uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.coach_assignments ca
                 where ca.coach_id = auth.uid() and ca.client_id = target_user and ca.active)
$$;

-- ¿target_user tiene consentimiento vigente para datos de salud?
create or replace function public.has_health_consent(target_user uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.consents c
                 where c.user_id = target_user and c.kind = 'datos_salud' and c.revoked_at is null)
$$;

-- ---------- Triggers ---------------------------------------------
create trigger t_profiles_upd before update on public.profiles
  for each row execute function public.touch_updated_at();
create trigger t_ai_upd before update on public.ai_conversations
  for each row execute function public.touch_updated_at();

-- Bloquea escritura de datos de salud sin consentimiento vigente.
create or replace function public.require_health_consent() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not public.has_health_consent(new.user_id) then
    raise exception 'Se requiere consentimiento de datos de salud (LFPDPPP)';
  end if;
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['health_screenings','health_conditions','body_measurements','daily_metrics','sport_sessions']
  loop
    execute format('create trigger t_%1$s_consent before insert or update on public.%1$I
                    for each row execute function public.require_health_consent()', t);
  end loop;
end $$;

-- Registra en bitácora cuando un coach o admin lee... (las lecturas se
-- auditan en las Edge Functions); aquí auditamos escrituras de terceros.
create or replace function public.audit_third_party_write() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is distinct from new.user_id then
    insert into public.audit_log(actor_id, subject_id, table_name, action)
    values (auth.uid(), new.user_id, tg_table_name, tg_op);
  end if;
  return new;
end $$;

create trigger t_targets_audit after insert or update on public.targets
  for each row execute function public.audit_third_party_write();

-- =================================================================
-- RLS (Row Level Security)
-- =================================================================
-- Tablas personales: el dueño hace todo; el coach asignado solo lee.
do $$
declare t text;
begin
  foreach t in array array[
    'consents','health_screenings','health_conditions','body_measurements','daily_metrics',
    'targets','weekly_checkins','food_logs','programs','workout_logs','set_logs',
    'sport_sessions','ai_conversations','recommendations']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy %1$s_owner on public.%1$I for all to authenticated
                    using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
    execute format('create policy %1$s_coach_read on public.%1$I for select to authenticated
                    using (public.is_coach_of(user_id))', t);
  end loop;
end $$;

-- El coach NO lee consentimientos ni conversaciones con la IA ni recomendaciones de tienda.
drop policy consents_coach_read on public.consents;
drop policy ai_conversations_coach_read on public.ai_conversations;
drop policy recommendations_coach_read on public.recommendations;

-- profiles
alter table public.profiles enable row level security;
create policy profiles_self on public.profiles for all to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- Nadie puede subirse de rol a sí mismo: solo un admin cambia roles.
create or replace function public.prevent_role_escalation() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' and new.role <> 'user' and not public.is_admin() then
    raise exception 'Solo un admin asigna roles';
  elsif tg_op = 'UPDATE' and new.role is distinct from old.role and not public.is_admin() then
    raise exception 'Solo un admin cambia roles';
  end if;
  return new;
end $$;
create trigger t_profiles_role before insert or update on public.profiles
  for each row execute function public.prevent_role_escalation();
create policy profiles_coach_read on public.profiles for select to authenticated
  using (public.is_coach_of(id));
create policy profiles_admin on public.profiles for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- hogares
alter table public.households enable row level security;
alter table public.household_members enable row level security;
create policy households_owner on public.households for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy households_member_read on public.households for select to authenticated
  using (exists (select 1 from public.household_members m where m.household_id = id and m.user_id = auth.uid()));
create policy hm_self_read on public.household_members for select to authenticated
  using (user_id = auth.uid() or exists (select 1 from public.households h where h.id = household_id and h.owner_id = auth.uid()));
create policy hm_owner_write on public.household_members for all to authenticated
  using (exists (select 1 from public.households h where h.id = household_id and h.owner_id = auth.uid()))
  with check (exists (select 1 from public.households h where h.id = household_id and h.owner_id = auth.uid()));

-- planes de comida (personales o del hogar)
alter table public.meal_plans enable row level security;
alter table public.meal_plan_slots enable row level security;
create policy mp_access on public.meal_plans for all to authenticated
  using (user_id = auth.uid()
         or exists (select 1 from public.household_members m where m.household_id = meal_plans.household_id and m.user_id = auth.uid())
         or public.is_coach_of(user_id))
  with check (user_id = auth.uid()
         or exists (select 1 from public.households h where h.id = meal_plans.household_id and h.owner_id = auth.uid()));
create policy mps_access on public.meal_plan_slots for all to authenticated
  using (exists (select 1 from public.meal_plans p where p.id = plan_id))       -- hereda RLS de meal_plans
  with check (exists (select 1 from public.meal_plans p where p.id = plan_id));

-- sesiones y ejercicios del programa (heredan del programa)
alter table public.program_sessions enable row level security;
alter table public.session_exercises enable row level security;
create policy ps_access on public.program_sessions for all to authenticated
  using (exists (select 1 from public.programs p where p.id = program_id))
  with check (exists (select 1 from public.programs p where p.id = program_id and p.user_id = auth.uid()));
create policy se_access on public.session_exercises for all to authenticated
  using (exists (select 1 from public.program_sessions s where s.id = session_id))
  with check (exists (select 1 from public.program_sessions s join public.programs p on p.id = s.program_id
                      where s.id = session_id and p.user_id = auth.uid()));

-- coach
alter table public.coach_assignments enable row level security;
create policy ca_read on public.coach_assignments for select to authenticated
  using (coach_id = auth.uid() or client_id = auth.uid());
create policy ca_admin on public.coach_assignments for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

alter table public.messages enable row level security;
create policy msg_read on public.messages for select to authenticated
  using (thread_user = auth.uid() or public.is_coach_of(thread_user));
create policy msg_write on public.messages for insert to authenticated
  with check (sender_id = auth.uid() and (thread_user = auth.uid() or public.is_coach_of(thread_user)));

-- suscripciones: solo lectura del dueño (escribe el webhook con service_role)
alter table public.subscriptions enable row level security;
create policy subs_read on public.subscriptions for select to authenticated using (user_id = auth.uid());

-- catálogos: lectura para autenticados, escritura solo admin
do $$
declare t text;
begin
  foreach t in array array['foods','recipes','recipe_ingredients','exercises','products','product_offers']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy %1$s_read on public.%1$I for select to authenticated using (true)', t);
    execute format('create policy %1$s_admin on public.%1$I for all to authenticated
                    using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;

-- vendedores y bitácora: solo admin
alter table public.vendors enable row level security;
create policy vendors_admin on public.vendors for all to authenticated using (public.is_admin()) with check (public.is_admin());
alter table public.audit_log enable row level security;
create policy audit_admin_read on public.audit_log for select to authenticated using (public.is_admin());
