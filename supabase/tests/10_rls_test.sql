-- Pruebas de seguridad por fila (RLS). Cada bloque debe imprimir PASS.
-- Usuarios: A (cliente), B (otro cliente), C (coach de A)
\set ON_ERROR_STOP on
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage on all sequences in schema public to authenticated;

insert into auth.users values
 ('00000000-0000-0000-0000-00000000000a','a@test'),
 ('00000000-0000-0000-0000-00000000000b','b@test'),
 ('00000000-0000-0000-0000-00000000000c','c@test');
insert into public.profiles(id, display_name, sex, height_cm) values
 ('00000000-0000-0000-0000-00000000000a','A','male',175),
 ('00000000-0000-0000-0000-00000000000b','B','female',165);
-- C se crea como coach por un proceso de admin (aquí sin RLS, como superusuario)
alter table public.profiles disable trigger t_profiles_role;
insert into public.profiles(id, display_name, role) values ('00000000-0000-0000-0000-00000000000c','C','coach');
alter table public.profiles enable trigger t_profiles_role;
insert into public.coach_assignments(coach_id, client_id) values
 ('00000000-0000-0000-0000-00000000000c','00000000-0000-0000-0000-00000000000a');

set role authenticated;

-- 1) A sin consentimiento no puede guardar medidas
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
do $$ begin
  begin
    insert into public.body_measurements(user_id, measured_on, weight_kg) values (auth.uid(), current_date, 95.5);
    raise exception 'FAIL: guardó sin consentimiento';
  exception when raise_exception then
    if sqlerrm like 'FAIL%' then raise; end if;
    raise notice 'PASS 1: salud bloqueada sin consentimiento';
  end;
end $$;

-- 2) Con consentimiento sí guarda
insert into public.consents(user_id, kind, version) values (auth.uid(), 'datos_salud', 'v1');
insert into public.body_measurements(user_id, measured_on, weight_kg, waist_cm) values (auth.uid(), current_date, 95.5, 100);
do $$ begin
  if (select count(*) from public.body_measurements) = 1 then raise notice 'PASS 2: A guarda y ve su medida';
  else raise exception 'FAIL 2'; end if;
end $$;

-- 3) A no puede escribir a nombre de B
do $$ begin
  begin
    insert into public.targets(user_id, effective_from, kcal, protein_g, carbs_g, fat_g, reason_kind)
    values ('00000000-0000-0000-0000-00000000000b', current_date, 2000, 150, 200, 60, 'manual');
    raise exception 'FAIL: escribió datos ajenos';
  exception when insufficient_privilege then raise notice 'PASS 3: no escribe datos ajenos';
  end;
end $$;

-- 4) A no puede hacerse admin
do $$ begin
  begin
    update public.profiles set role = 'admin' where id = auth.uid();
    raise exception 'FAIL: escaló rol';
  exception when raise_exception then
    if sqlerrm like 'FAIL%' then raise; end if;
    raise notice 'PASS 4: no hay escalamiento de rol';
  end;
end $$;

-- 5) B no ve las medidas de A
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
do $$ begin
  if (select count(*) from public.body_measurements) = 0 then raise notice 'PASS 5: B no ve datos de A';
  else raise exception 'FAIL 5'; end if;
end $$;

-- 6) El coach C sí ve las medidas de A, pero no sus consentimientos
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
do $$ begin
  if (select count(*) from public.body_measurements) = 1 and (select count(*) from public.consents) = 0
  then raise notice 'PASS 6: coach lee medidas, no consentimientos';
  else raise exception 'FAIL 6'; end if;
end $$;

-- 7) El coach no puede modificar las medidas de A
do $$ declare n int; begin
  update public.body_measurements set weight_kg = 80;
  get diagnostics n = row_count;
  if n = 0 then raise notice 'PASS 7: coach no modifica'; else raise exception 'FAIL 7'; end if;
end $$;

-- 8) Catálogos: usuario normal lee pero no escribe
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
do $$ begin
  begin
    insert into public.exercises(name, pattern) values ('Hack', 'x');
    raise exception 'FAIL: usuario escribió catálogo';
  exception when insufficient_privilege then raise notice 'PASS 8: catálogo protegido';
  end;
end $$;

reset role;
select 'TODAS LAS PRUEBAS RLS PASARON' as resultado;
