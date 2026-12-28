-- Pruebas de kits (migración 0010): catálogo de solo lectura y clic desde un kit.
-- Usuarios: K (dueño del clic), L (extraño). No modifica productos ni ofertas
-- (la prueba 99 de la Tienda cuenta con ellos tal como vienen del seed).
\set ON_ERROR_STOP on
grant select, insert, update, delete on all tables in schema public to authenticated;
insert into auth.users values
 ('00000000-0000-0000-0000-000000000021','k@test'),
 ('00000000-0000-0000-0000-000000000022','l@test');

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000021';

-- 1) El kit del seed se lee con sus productos en orden, y no tiene precio propio
do $$ begin
  if (select count(*) from public.kits where active) = 1
     and (select array_agg(p.name order by ki.position) from public.kit_items ki
            join public.products p on p.id = ki.product_id
            join public.kits k on k.id = ki.kit_id where k.slug = 'inicio')
         = array['Báscula de cocina digital', 'Proteína de suero 1 kg']
     and not exists (select 1 from information_schema.columns
                      where table_schema = 'public' and table_name = 'kits' and column_name like '%price%')
  then raise notice 'PASS 98-1: kit del seed legible, en orden y sin precio de paquete';
  else raise exception 'FAIL 98-1'; end if;
end $$;

-- 2) Un usuario NO puede crear ni editar kits (solo admin)
do $$ declare n int; begin
  begin
    insert into public.kits (slug, name) values ('mio', 'Kit pirata');
    raise exception 'FAIL 98-2: insertó un kit';
  exception when insufficient_privilege then null; end;
  update public.kits set name = 'Cambiado' where slug = 'inicio';
  get diagnostics n = row_count;
  if n = 0 then raise notice 'PASS 98-2: kits de solo lectura para usuarios';
  else raise exception 'FAIL 98-2: editó un kit'; end if;
end $$;

-- 3) Clic desde el kit: reason = 'kit_<slug>', clicked_at y "patrocinado" desde la base
do $$ declare rid uuid; r record; begin
  rid := public.record_kit_click(
    (select id from public.kits where slug = 'inicio'),
    (select o.id from public.product_offers o join public.products p on p.id = o.product_id where p.name = 'Proteína de suero 1 kg'));
  select * into r from public.recommendations where id = rid;
  if r.reason = 'kit_inicio' and r.clicked_at is not null and not r.sponsored and r.user_id = auth.uid()
  then raise notice 'PASS 98-3: clic de kit registrado con reason kit_inicio';
  else raise exception 'FAIL 98-3'; end if;
end $$;

-- 4) Una oferta que NO está en el kit no se registra como clic del kit
do $$ begin
  begin
    perform public.record_kit_click(
      (select id from public.kits where slug = 'inicio'),
      (select o.id from public.product_offers o join public.products p on p.id = o.product_id where p.name = 'Creatina monohidratada 300 g'));
    raise exception 'FAIL 98-4';
  exception when raise_exception then
    if sqlerrm like 'FAIL%' then raise; end if;
    raise notice 'PASS 98-4: oferta ajena al kit rechazada';
  end;
end $$;

-- 5) Kit inactivo: no registra clic (se reactiva al final)
do $$ begin
  reset role;
  update public.kits set active = false where slug = 'inicio';
  set role authenticated;
  begin
    perform public.record_kit_click(
      (select id from public.kits where slug = 'inicio'),
      (select o.id from public.product_offers o join public.products p on p.id = o.product_id where p.name = 'Proteína de suero 1 kg'));
    raise exception 'FAIL 98-5';
  exception when raise_exception then
    if sqlerrm like 'FAIL%' then raise; end if;
    raise notice 'PASS 98-5: kit inactivo no registra clic';
  end;
  reset role;
  update public.kits set active = true where slug = 'inicio';
end $$;

-- 6) El clic de kit es privado: otro usuario no lo ve
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000022';
do $$ begin
  if (select count(*) from public.recommendations) = 0
  then raise notice 'PASS 98-6: el clic de kit no lo ve otro usuario';
  else raise exception 'FAIL 98-6'; end if;
end $$;

reset role;
-- Limpieza: la prueba 99 asume que no hay recomendaciones previas
delete from public.recommendations where reason like 'kit\_%';
select 'PRUEBAS KITS PASARON' as resultado;
