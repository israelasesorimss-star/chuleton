-- Pruebas de la migración 0012 (suscripciones). Usuarios: P (paga), Q (no paga).
\set ON_ERROR_STOP on
grant select, insert, update, delete on all tables in schema public to authenticated;
insert into auth.users values
 ('00000000-0000-0000-0000-000000000025','p@test'),
 ('00000000-0000-0000-0000-000000000026','q@test');

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000026';

-- 1) La app NO puede darse premium: ni con la función ni escribiendo la tabla
do $$ begin
  begin
    perform public.revenuecat_apply('e0', 'INITIAL_PURCHASE', auth.uid(), 'premium', 'active', 'x', now() + interval '30 days', now());
    raise exception 'FAIL 93-1a: la app se dio premium';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.subscriptions(user_id, entitlement, status, expires_at) values (auth.uid(), 'premium', 'active', now() + interval '30 days');
    raise exception 'FAIL 93-1b: la app escribió subscriptions';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.revenuecat_events(id, user_id, type) values ('e0', auth.uid(), 'TEST');
    raise exception 'FAIL 93-1c: la app escribió revenuecat_events';
  exception when insufficient_privilege then null;
  end;
  if public.is_premium() then raise exception 'FAIL 93-1d'; end if;
  raise notice 'PASS 93-1: la app no puede darse premium; sin suscripción is_premium = false';
end $$;

-- 2) El servidor guarda el acceso; el usuario lo ve y is_premium = true
reset role;
do $$ declare r text; begin
  r := public.revenuecat_apply('e1', 'INITIAL_PURCHASE', '00000000-0000-0000-0000-000000000025', 'premium', 'trial',
                               'chuleton_mensual', now() + interval '7 days', now() - interval '1 minute');
  if r <> 'saved' then raise exception 'FAIL 93-2: %', r; end if;
end $$;
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000025';
do $$ begin
  if public.is_premium() and (select status from public.subscriptions where user_id = auth.uid()) = 'trial'
  then raise notice 'PASS 93-2: el servidor guarda la prueba gratis y el usuario es premium';
  else raise exception 'FAIL 93-2'; end if;
end $$;

-- 3) Privacidad: Q no ve la suscripción de P
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000026';
do $$ begin
  if (select count(*) from public.subscriptions) = 0 and not public.is_premium()
  then raise notice 'PASS 93-3: nadie ve la suscripción de otro';
  else raise exception 'FAIL 93-3'; end if;
end $$;

-- 4) Una lectura VIEJA no pisa una nueva; el mismo aviso no se duplica
reset role;
do $$ declare r text; begin
  r := public.revenuecat_apply('e1', 'INITIAL_PURCHASE', '00000000-0000-0000-0000-000000000025', null, 'expired',
                               null, null, now() - interval '1 hour');
  if r <> 'stale' then raise exception 'FAIL 93-4a: %', r; end if;
  if (select status from public.subscriptions where user_id = '00000000-0000-0000-0000-000000000025') <> 'trial'
     or (select count(*) from public.revenuecat_events where id = 'e1') <> 1
  then raise exception 'FAIL 93-4b'; end if;
  raise notice 'PASS 93-4: una lectura vieja no quita el acceso y el aviso no se duplica';
end $$;

-- 5) Vence: sin acceso activo → expired y deja de ser premium; la fila de Q no se crea
do $$ declare r text; begin
  r := public.revenuecat_apply('e2', 'EXPIRATION', '00000000-0000-0000-0000-000000000025', null, 'expired', null, null, now());
  r := public.revenuecat_apply('e3', 'EXPIRATION', '00000000-0000-0000-0000-000000000026', null, 'expired', null, null, now());
  if (select status from public.subscriptions where user_id = '00000000-0000-0000-0000-000000000025') <> 'expired'
     or exists (select 1 from public.subscriptions where user_id = '00000000-0000-0000-0000-000000000026')
  then raise exception 'FAIL 93-5'; end if;
end $$;
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000025';
do $$ begin
  if not public.is_premium() then raise notice 'PASS 93-5: al vencer deja de ser premium';
  else raise exception 'FAIL 93-5b'; end if;
end $$;

-- 6) Vigencia por fecha: activo pero con fecha pasada ya no es premium; entitlement desconocido se rechaza
reset role;
do $$ declare ok boolean; begin
  perform public.revenuecat_apply('e4', 'RENEWAL', '00000000-0000-0000-0000-000000000025', 'premium', 'active', null,
                                  now() - interval '1 second', now() + interval '1 second');
  begin
    perform public.revenuecat_apply('e5', 'RENEWAL', '00000000-0000-0000-0000-000000000025', 'gratis_para_siempre', 'active', null, null, now() + interval '2 seconds');
    raise exception 'FAIL 93-6a';
  exception when raise_exception then
    if sqlerrm like 'FAIL%' then raise; end if;
  end;
end $$;
set role authenticated;
do $$ begin
  if not public.is_premium() and (select product_id from public.subscriptions where user_id = auth.uid()) = 'chuleton_mensual'
  then raise notice 'PASS 93-6: fecha vencida no da acceso; entitlement desconocido rechazado; producto conservado';
  else raise exception 'FAIL 93-6'; end if;
end $$;

-- 7) Cuenta borrada: el servidor no truena y no guarda nada; borrar cuenta limpia sus avisos
reset role;
do $$ declare r text; begin
  r := public.revenuecat_apply('e6', 'RENEWAL', '00000000-0000-0000-0000-0000000000ff', 'premium', 'active', null, null, now());
  if r <> 'unknown_user' then raise exception 'FAIL 93-7a'; end if;
  delete from auth.users where id = '00000000-0000-0000-0000-000000000025';
  if exists (select 1 from public.subscriptions where user_id = '00000000-0000-0000-0000-000000000025')
     or exists (select 1 from public.revenuecat_events where user_id = '00000000-0000-0000-0000-000000000025')
  then raise exception 'FAIL 93-7b'; end if;
  raise notice 'PASS 93-7: id desconocido se ignora; borrar cuenta borra suscripción y avisos';
end $$;

select 'PRUEBAS SUSCRIPCIONES 0012 PASARON' as resultado;
