-- Pruebas de la migración 0013 (exportar y borrar cuenta).
-- Corre AL FINAL (99_zz): usa a todos los usuarios que las pruebas
-- anteriores llenaron de datos (comidas, entrenos, coach, reloj, tienda…).
\set ON_ERROR_STOP on

-- 1) Ninguna llave hacia auth.users bloquea el borrado (cascade o set null)
do $$ declare bad text; begin
  select string_agg(c.conrelid::regclass::text || '.' || a.attname, ', ') into bad
    from pg_constraint c join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any (c.conkey)
   where c.contype = 'f' and c.connamespace = 'public'::regnamespace
     and c.confrelid = 'auth.users'::regclass and c.confdeltype not in ('c', 'n');
  if bad is not null then raise exception 'FAIL zz-1: bloquean el borrado: %', bad; end if;
  raise notice 'PASS zz-1: ninguna tabla bloquea borrar una cuenta';
end $$;

-- Usuario E con datos en varias tablas (perfil, consentimiento, peso, comida, receta propia)
insert into auth.users values ('00000000-0000-0000-0000-000000000027', 'e@test');
insert into public.profiles(id) values ('00000000-0000-0000-0000-000000000027') on conflict do nothing;
insert into public.consents(user_id, kind, version) values ('00000000-0000-0000-0000-000000000027', 'datos_salud', 'pendiente-legal-v0');
insert into public.body_measurements(user_id, measured_on, weight_kg, source)
  values ('00000000-0000-0000-0000-000000000027', current_date, 80.5, 'manual');
insert into public.recipes(title, meal, created_by) values ('Receta de E', 'comida', '00000000-0000-0000-0000-000000000027');

-- 2) Exportar: trae lo del usuario y SOLO lo del usuario
grant usage on schema public to authenticated;
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000027';
do $$ declare j jsonb; begin
  j := public.export_my_data();
  if j->>'user_id' <> auth.uid()::text
     or jsonb_array_length(j->'profiles.id') <> 1
     or (j->'body_measurements.user_id'->0->>'weight_kg')::numeric <> 80.5
     or jsonb_array_length(j->'recipes.created_by') <> 1
     or exists (select 1 from jsonb_each(j) e, jsonb_array_elements(case when jsonb_typeof(e.value) = 'array' then e.value else '[]' end) x
                where x ? 'user_id' and x->>'user_id' <> auth.uid()::text)
  then raise exception 'FAIL zz-2: %', left(j::text, 300); end if;
  raise notice 'PASS zz-2: exportar trae los datos del usuario y nada ajeno';
end $$;

-- 3) Sin sesión no se exporta nada
reset role;
set request.jwt.claim.sub = '';
do $$ begin
  begin
    perform public.export_my_data();
    raise exception 'FAIL zz-3';
  exception when raise_exception then
    if sqlerrm like 'FAIL%' then raise; end if;
    raise notice 'PASS zz-3: sin sesión no se exporta';
  end;
end $$;

-- 4) Borrar TODAS las cuentas de prueba: no queda ningún dato suyo en ninguna tabla
do $$ declare r record; n int; total_before int := 0; tables_with_data int := 0; left_over text := ''; begin
  -- Antes: cuántas filas apuntan a usuarios (para asegurar que la prueba sí revisa algo)
  for r in select c.conrelid::regclass::text as tbl, a.attname::text as col
             from pg_constraint c join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any (c.conkey)
            where c.contype = 'f' and c.connamespace = 'public'::regnamespace and c.confrelid = 'auth.users'::regclass loop
    execute format('select count(*) from %s where %I is not null', r.tbl, r.col) into n;
    total_before := total_before + n;
    if n > 0 then tables_with_data := tables_with_data + 1; end if;
  end loop;
  if tables_with_data < 15 then raise exception 'FAIL zz-4a: solo % tablas con datos; la prueba no es representativa', tables_with_data; end if;

  delete from auth.users;   -- lo que hace delete-account con auth.admin.deleteUser

  for r in select c.conrelid::regclass::text as tbl, a.attname::text as col
             from pg_constraint c join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any (c.conkey)
            where c.contype = 'f' and c.connamespace = 'public'::regnamespace and c.confrelid = 'auth.users'::regclass loop
    execute format('select count(*) from %s where %I is not null', r.tbl, r.col) into n;
    if n > 0 then left_over := left_over || r.tbl || '.' || r.col || '=' || n || ' '; end if;
  end loop;
  -- Hijas sin user_id: tampoco deben quedar huérfanas
  if exists (select 1 from public.program_sessions) or exists (select 1 from public.meal_plan_slots)
     or exists (select 1 from public.household_members) then left_over := left_over || 'hijas '; end if;
  if left_over <> '' then raise exception 'FAIL zz-4b: quedaron datos: %', left_over; end if;
  -- La receta de E sigue (sin autor) y la bitácora se conserva (D-42)
  if not exists (select 1 from public.recipes where title = 'Receta de E' and created_by is null) then raise exception 'FAIL zz-4c'; end if;
  raise notice 'PASS zz-4: borrar cuenta elimina sus datos en todas las tablas (% filas en % tablas antes)', total_before, tables_with_data;
end $$;

select 'PRUEBAS CUENTA 0013 PASARON' as resultado;
