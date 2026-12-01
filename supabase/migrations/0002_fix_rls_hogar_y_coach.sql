-- =============================================================
-- 0002 · Corrección de RLS: recursión en hogares + coach que podía borrar
-- -------------------------------------------------------------
-- Problema 1 (recursión infinita):
--   households_member_read consulta household_members, y las políticas
--   de household_members consultan households → Postgres entra en un
--   ciclo y responde "infinite recursion detected". Efecto: NADIE podía
--   leer meal_plans (ni el dueño), porque mp_access consulta household_members.
--   Solución: funciones SECURITY DEFINER que leen las tablas de hogar
--   sin pasar por RLS (mismo patrón que is_coach_of en 0001).
--
-- Problema 2 (coach con permisos de escritura):
--   mp_access, mps_access, ps_access y se_access eran "for all". En un
--   DELETE solo se evalúa USING, y USING incluía la lectura del coach
--   (is_coach_of / herencia de programs). Resultado: un coach asignado
--   podía BORRAR planes de comida y sesiones de entrenamiento del cliente
--   (y, en meal_plan_slots, también insertar). La regla del proyecto es
--   que el coach SOLO LEE.
--   Solución: separar cada política en una de lectura (select) y una de
--   escritura (insert/update/delete) que exige ser el dueño.
--
-- No crea ni cambia tablas/columnas: docs/SCHEMA.md no cambia.
-- Pruebas: supabase/tests/20_rls_0002_test.sql
-- =============================================================

-- ---------- Funciones auxiliares (sin RLS, sin recursión) ----------

-- ¿El usuario actual es miembro del hogar?
create or replace function public.is_household_member(hh uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.household_members m
                 where m.household_id = hh and m.user_id = auth.uid())
$$;

-- ¿El usuario actual es dueño del hogar?
create or replace function public.is_household_owner(hh uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.households h
                 where h.id = hh and h.owner_id = auth.uid())
$$;

-- ---------- Hogares: mismas reglas, sin consultas cruzadas ----------
drop policy households_member_read on public.households;
create policy households_member_read on public.households for select to authenticated
  using (public.is_household_member(id));

drop policy hm_self_read on public.household_members;
create policy hm_self_read on public.household_members for select to authenticated
  using (user_id = auth.uid() or public.is_household_owner(household_id));

drop policy hm_owner_write on public.household_members;
create policy hm_owner_write on public.household_members for all to authenticated
  using (public.is_household_owner(household_id))
  with check (public.is_household_owner(household_id));

-- ---------- Planes de comida ----------
-- Lectura: dueño, miembros del hogar y coach asignado (igual que antes).
-- Escritura: solo el dueño del plan o el dueño del hogar (lo que ya decía
-- el WITH CHECK original; ahora también aplica a UPDATE/DELETE).
drop policy mp_access on public.meal_plans;
create policy mp_read on public.meal_plans for select to authenticated
  using (user_id = auth.uid()
         or public.is_household_member(household_id)
         or public.is_coach_of(user_id));
create policy mp_write on public.meal_plans for all to authenticated
  using (user_id = auth.uid() or public.is_household_owner(household_id))
  with check (user_id = auth.uid() or public.is_household_owner(household_id));

-- Opciones de cada comida: leen quienes leen el plan; escriben quienes escriben el plan.
drop policy mps_access on public.meal_plan_slots;
create policy mps_read on public.meal_plan_slots for select to authenticated
  using (exists (select 1 from public.meal_plans p where p.id = plan_id));
create policy mps_write on public.meal_plan_slots for all to authenticated
  using (exists (select 1 from public.meal_plans p where p.id = plan_id
                 and (p.user_id = auth.uid() or public.is_household_owner(p.household_id))))
  with check (exists (select 1 from public.meal_plans p where p.id = plan_id
                 and (p.user_id = auth.uid() or public.is_household_owner(p.household_id))));

-- ---------- Programa de entrenamiento ----------
-- Lectura: hereda de programs (dueño + coach). Escritura: solo el dueño del programa.
drop policy ps_access on public.program_sessions;
create policy ps_read on public.program_sessions for select to authenticated
  using (exists (select 1 from public.programs p where p.id = program_id));
create policy ps_write on public.program_sessions for all to authenticated
  using (exists (select 1 from public.programs p where p.id = program_id and p.user_id = auth.uid()))
  with check (exists (select 1 from public.programs p where p.id = program_id and p.user_id = auth.uid()));

drop policy se_access on public.session_exercises;
create policy se_read on public.session_exercises for select to authenticated
  using (exists (select 1 from public.program_sessions s where s.id = session_id));
create policy se_write on public.session_exercises for all to authenticated
  using (exists (select 1 from public.program_sessions s join public.programs p on p.id = s.program_id
                 where s.id = session_id and p.user_id = auth.uid()))
  with check (exists (select 1 from public.program_sessions s join public.programs p on p.id = s.program_id
                      where s.id = session_id and p.user_id = auth.uid()));
