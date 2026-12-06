-- Pruebas de la Etapa 7 (Tienda): catálogo, leyendas sanitarias, clics y privacidad.
-- Usuarios: X (dueño), Y (extraño).
\set ON_ERROR_STOP on
grant select, insert, update, delete on all tables in schema public to authenticated;
insert into auth.users values
 ('00000000-0000-0000-0000-000000000017','x@test'),
 ('00000000-0000-0000-0000-000000000018','y@test');
-- Una oferta patrocinada de prueba (además de las del seed, que no lo son)
update public.product_offers set sponsored = true
 where product_id = (select id from public.products where name = 'Creatina monohidratada 300 g');

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000017';

-- 1) Catálogo visible y TODO producto trae la leyenda "Este producto no es un medicamento"
do $$ begin
  if (select count(*) from public.products where active) = 3
     and not exists (select 1 from public.products where not ('Este producto no es un medicamento' = any(sanitary_legends)))
     and not exists (select 1 from public.product_offers where price_mxn is not null) -- el seed no inventa precios
  then raise notice 'PASS 99-1: catálogo con leyenda sanitaria en todos los productos y sin precios inventados';
  else raise exception 'FAIL 99-1'; end if;
end $$;

-- 2) Clic desde la tienda: crea la fila con clicked_at y "patrocinado" calculado por la base
do $$ declare rid uuid; r record; begin
  rid := public.record_offer_click((select o.id from public.product_offers o join public.products p on p.id = o.product_id
                                    where p.name = 'Creatina monohidratada 300 g'));
  select * into r from public.recommendations where id = rid;
  if r.clicked_at is not null and r.reason = 'tienda' and r.sponsored and r.user_id = auth.uid()
  then raise notice 'PASS 99-2: clic de tienda registrado y marcado como patrocinado';
  else raise exception 'FAIL 99-2'; end if;
end $$;

-- 3) Clic desde una recomendación: marca SU clicked_at (una sola vez, no se sobrescribe)
do $$ declare oid uuid; rid uuid; first_click timestamptz; begin
  select o.id into oid from public.product_offers o join public.products p on p.id = o.product_id where p.name = 'Proteína de suero 1 kg';
  insert into public.recommendations (user_id, offer_id, reason) values (auth.uid(), oid, 'brecha_proteina') returning id into rid;
  perform public.record_offer_click(oid, rid);
  select clicked_at into first_click from public.recommendations where id = rid;
  perform pg_sleep(0.01);
  perform public.record_offer_click(oid, rid);
  if first_click is not null and (select clicked_at from public.recommendations where id = rid) = first_click
     and (select count(*) from public.recommendations where offer_id = oid) = 1
  then raise notice 'PASS 99-3: clic de recomendación registrado una vez, sin duplicar filas';
  else raise exception 'FAIL 99-3'; end if;
end $$;

-- 4) Oferta inactiva: no se registra clic
do $$ begin
  reset role;
  update public.product_offers set active = false where product_id = (select id from public.products where name = 'Báscula de cocina digital');
  set role authenticated;
  begin
    perform public.record_offer_click((select o.id from public.product_offers o join public.products p on p.id = o.product_id where p.name = 'Báscula de cocina digital'));
    raise exception 'FAIL 99-4';
  exception when raise_exception then
    if sqlerrm like 'FAIL%' then raise; end if;
    raise notice 'PASS 99-4: oferta inactiva no registra clic';
  end;
end $$;

-- 5) Las recomendaciones son privadas; la de otro no se puede marcar
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000018';
do $$ declare oid uuid; other uuid; newid uuid; begin
  if (select count(*) from public.recommendations) <> 0 then raise exception 'FAIL 99-5: ve recomendaciones ajenas'; end if;
  reset role;
  select id, offer_id into other, oid from public.recommendations where reason = 'brecha_proteina' limit 1;
  set role authenticated;
  newid := public.record_offer_click(oid, other); -- intenta marcar la de X
  if newid <> other and (select count(*) from public.recommendations) = 1
  then raise notice 'PASS 99-5: no se puede marcar la recomendación de otro (se registra como clic propio)';
  else raise exception 'FAIL 99-5'; end if;
end $$;

reset role;
select 'PRUEBAS TIENDA PASARON' as resultado;
