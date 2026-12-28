-- Pruebas de la migración 0009: ejercicios en 3D (exercises.model_3d).
\set ON_ERROR_STOP on
grant select, insert, update, delete on all tables in schema public to authenticated;
insert into auth.users values ('00000000-0000-0000-0000-000000000019','z@test');

-- 1) El seed liga los 10 ejercicios de ejemplo con su animación 3D
do $$ begin
  if (select count(*) from public.exercises) = 10
     and not exists (select 1 from public.exercises where model_3d is null)
     and (select model_3d from public.exercises where name = 'Sentadilla goblet') = 'dumbbell-goblet-squat'
  then raise notice 'PASS 97-1: los 10 ejercicios del seed tienen model_3d';
  else raise exception 'FAIL 97-1'; end if;
end $$;

-- 2) La base rechaza ids que podrían romper una URL o un comando del WebView
do $$ begin
  begin
    update public.exercises set model_3d = '../../secreto' where name = 'Plancha';
    raise exception 'FAIL 97-2: aceptó un id inválido';
  exception when check_violation then raise notice 'PASS 97-2: id con caracteres raros rechazado (CHECK)';
  end;
end $$;

-- 3) El usuario lee el id 3D pero no puede cambiarlo (catálogo de solo lectura por RLS)
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000019';
do $$ declare n int; begin
  update public.exercises set model_3d = 'otro-ejercicio' where name = 'Plancha';
  get diagnostics n = row_count;
  if n = 0 and (select model_3d from public.exercises where name = 'Plancha') = 'front-plank-on-elbows'
  then raise notice 'PASS 97-3: el usuario lee model_3d y no puede modificarlo';
  else raise exception 'FAIL 97-3'; end if;
end $$;
reset role;

select 'PRUEBAS EJERCICIOS 3D 0009 PASARON' as resultado;
