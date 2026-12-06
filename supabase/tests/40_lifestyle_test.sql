-- Pruebas de la migración 0003 (lifestyle_profiles).
-- Usuarios: I (dueño), J (coach de I), K (extraño)
\set ON_ERROR_STOP on
grant select, insert, update, delete on all tables in schema public to authenticated;
insert into auth.users values
 ('00000000-0000-0000-0000-000000000003','i@test'),
 ('00000000-0000-0000-0000-000000000004','j@test'),
 ('00000000-0000-0000-0000-000000000005','k@test');
insert into public.coach_assignments(coach_id, client_id) values
 ('00000000-0000-0000-0000-000000000004','00000000-0000-0000-0000-000000000003');

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000003';

-- 1) Sin consentimiento de datos de salud no se guarda
do $$ begin
  begin
    insert into public.lifestyle_profiles(user_id, sleep_hours) values (auth.uid(), 7);
    raise exception 'FAIL 40-1: guardó sin consentimiento';
  exception when raise_exception then
    if sqlerrm like 'FAIL%' then raise; end if;
    raise notice 'PASS 40-1: estilo de vida bloqueado sin consentimiento';
  end;
end $$;

-- 2) Con consentimiento: upsert (insert y luego update), una sola fila
insert into public.consents(user_id, kind, version) values (auth.uid(), 'datos_salud', 'pendiente-legal-v0');
do $$ begin
  insert into public.lifestyle_profiles(user_id, sports, usual_daily_steps, sleep_hours, stress_1_10, devices)
    values (auth.uid(), 'squash', 8000, 6.5, 7, '{"Galaxy Watch / Samsung Health"}')
    on conflict (user_id) do update set sleep_hours = excluded.sleep_hours;
  insert into public.lifestyle_profiles(user_id, sleep_hours) values (auth.uid(), 7.5)
    on conflict (user_id) do update set sleep_hours = excluded.sleep_hours;
  if (select count(*) from public.lifestyle_profiles) = 1 and (select sleep_hours from public.lifestyle_profiles) = 7.5
  then raise notice 'PASS 40-2: upsert guarda una fila por usuario';
  else raise exception 'FAIL 40-2'; end if;
end $$;

-- 3) Rangos: estrés 1–10, sueño 0–24
do $$ begin
  begin
    update public.lifestyle_profiles set stress_1_10 = 11;
    raise exception 'FAIL 40-3: aceptó estrés 11';
  exception when check_violation then raise notice 'PASS 40-3: rangos validados por CHECK';
  end;
end $$;

-- 4) Un extraño no ve nada
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000005';
do $$ begin
  if (select count(*) from public.lifestyle_profiles) = 0 then raise notice 'PASS 40-4: extraño no ve estilo de vida ajeno';
  else raise exception 'FAIL 40-4'; end if;
end $$;

-- 5) El coach lee pero no modifica ni borra
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000004';
do $$ declare n1 int; n2 int; begin
  update public.lifestyle_profiles set sports = 'hackeado'; get diagnostics n1 = row_count;
  delete from public.lifestyle_profiles;                    get diagnostics n2 = row_count;
  if (select count(*) from public.lifestyle_profiles) = 1 and n1 + n2 = 0
  then raise notice 'PASS 40-5: coach lee, no modifica ni borra';
  else raise exception 'FAIL 40-5'; end if;
end $$;

-- 6) Borrar la cuenta borra sus datos de estilo de vida (cascade)
reset role;
do $$ begin
  delete from auth.users where id = '00000000-0000-0000-0000-000000000003';
  if (select count(*) from public.lifestyle_profiles where user_id = '00000000-0000-0000-0000-000000000003') = 0
  then raise notice 'PASS 40-6: borrar cuenta elimina estilo de vida';
  else raise exception 'FAIL 40-6'; end if;
end $$;

select 'PRUEBAS LIFESTYLE 0003 PASARON' as resultado;
