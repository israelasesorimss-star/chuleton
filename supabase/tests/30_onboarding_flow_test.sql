-- Pruebas del flujo de escrituras de onboarding-complete, en el MISMO orden que la función,
-- como usuario autenticado (RLS activo). Usuario: H (nuevo, sin fila en profiles).
\set ON_ERROR_STOP on
grant select, insert, update, delete on all tables in schema public to authenticated;
insert into auth.users values ('00000000-0000-0000-0000-000000000002','h@test');

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';

-- 1) Sin consentimiento, el tamizaje (dato de salud) se rechaza → por eso consentimientos va primero
do $$ begin
  begin
    insert into public.health_screenings(user_id, answers, result) values (auth.uid(), '{}', 'apto');
    raise exception 'FAIL 30-1: guardó tamizaje sin consentimiento';
  exception when raise_exception then
    if sqlerrm like 'FAIL%' then raise; end if;
    raise notice 'PASS 30-1: tamizaje bloqueado sin consentimiento';
  end;
end $$;

-- 2) Secuencia completa de la función: consentimientos → tamizaje → condiciones → medida → metas → perfil
do $$ begin
  insert into public.consents(user_id, kind, version) values
    (auth.uid(), 'privacidad', 'pendiente-legal-v0'), (auth.uid(), 'terminos', 'pendiente-legal-v0'),
    (auth.uid(), 'datos_salud', 'pendiente-legal-v0');
  insert into public.health_screenings(user_id, answers, result) values (auth.uid(), '{"chest_pain": false}', 'apto');
  insert into public.health_conditions(user_id, condition, medication, uses_glp1) values (auth.uid(), null, null, true);
  insert into public.body_measurements(user_id, measured_on, weight_kg, waist_cm, body_fat_pct) values (auth.uid(), current_date, 45, 70, null);
  -- Meta en el piso D-21 (1000 kcal): la base la acepta
  insert into public.targets(user_id, effective_from, kcal, protein_g, carbs_g, fat_g, reason_kind, reason_text)
    values (auth.uid(), current_date, 1000, 81, 112, 30, 'inicial', 'Calorías ajustadas al mínimo seguro de 1000 kcal.');
  -- Perfil al final (upsert = insert … on conflict, igual que PostgREST)
  insert into public.profiles(id, display_name, sex, birthdate, height_cm, goal, level)
    values (auth.uid(), null, 'female', '1971-06-15', 150, 'perder_grasa', 'principiante')
    on conflict (id) do update set sex = excluded.sex, birthdate = excluded.birthdate, height_cm = excluded.height_cm;
  if (select count(*) from public.profiles where id = auth.uid() and sex is not null and birthdate is not null and height_cm is not null) = 1
  then raise notice 'PASS 30-2: flujo completo guarda todo y deja el perfil completo';
  else raise exception 'FAIL 30-2'; end if;
end $$;

-- 3) Una meta bajo 1000 kcal (lo que daba el motor antes de D-21) la rechaza la base
do $$ begin
  begin
    insert into public.targets(user_id, effective_from, kcal, protein_g, carbs_g, fat_g, reason_kind)
      values (auth.uid(), current_date, 952, 81, 100, 29, 'inicial');
    raise exception 'FAIL 30-3: aceptó 952 kcal';
  exception when check_violation then raise notice 'PASS 30-3: la base rechaza metas < 1000 kcal (código 23514)';
  end;
end $$;

-- 4) Reintento del onboarding (la función se puede volver a llamar): el upsert del perfil no truena
do $$ begin
  insert into public.profiles(id, sex, birthdate, height_cm, goal, level)
    values (auth.uid(), 'female', '1971-06-15', 151, 'recomposicion', 'principiante')
    on conflict (id) do update set height_cm = excluded.height_cm, goal = excluded.goal;
  if (select height_cm from public.profiles where id = auth.uid()) = 151 then raise notice 'PASS 30-4: reintento actualiza el perfil';
  else raise exception 'FAIL 30-4'; end if;
end $$;

reset role;
select 'PRUEBAS FLUJO ONBOARDING PASARON' as resultado;
