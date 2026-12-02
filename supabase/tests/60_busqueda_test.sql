-- Pruebas de la migración 0004 (búsqueda de alimentos sin acentos), como usuario autenticado.
\set ON_ERROR_STOP on
grant select, insert, update, delete on all tables in schema public to authenticated;
insert into auth.users values ('00000000-0000-0000-0000-000000000008','n@test');
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000008';

-- 1) Sin acento encuentra con acento (y al revés)
do $$ begin
  if (select count(*) from public.search_foods('atun')) = 1 and (select count(*) from public.search_foods('ATÚN')) = 1
  then raise notice 'PASS 60-1: "atun" y "ATÚN" encuentran "Atún en agua drenado"';
  else raise exception 'FAIL 60-1'; end if;
end $$;

-- 2) Palabra a medias y sin importar mayúsculas
do $$ begin
  if (select name from public.search_foods('POLL') limit 1) = 'Pechuga de pollo sin piel'
     and (select count(*) from public.search_foods('nopal')) = 1
  then raise notice 'PASS 60-2: busca palabras a medias y sin mayúsculas';
  else raise exception 'FAIL 60-2'; end if;
end $$;

-- 3) Comodines tecleados se buscan literal (un "%" no devuelve todo el catálogo)
do $$ begin
  if (select count(*) from public.search_foods('%')) = 0 and (select count(*) from public.search_foods('_')) = 0
  then raise notice 'PASS 60-3: %% y _ no funcionan como comodines';
  else raise exception 'FAIL 60-3'; end if;
end $$;

-- 4) Tope de filas
do $$ begin
  if (select count(*) from public.search_foods('a', 2)) = 2 and (select count(*) from public.search_foods('a', 500)) <= 50
  then raise notice 'PASS 60-4: respeta el máximo de filas (tope 50)';
  else raise exception 'FAIL 60-4'; end if;
end $$;

reset role;
select 'PRUEBAS BUSQUEDA 0004 PASARON' as resultado;
