-- Pruebas de la migración 0007: devolver el mensaje del coach si el modelo falló.
\set ON_ERROR_STOP on
grant select, insert, update, delete on all tables in schema public to authenticated;
insert into auth.users values ('00000000-0000-0000-0000-000000000016','w@test');

-- W usa 2 mensajes
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000016';
do $$ declare ok boolean; begin
  ok := public.coach_consume_quota(20);
  ok := public.coach_consume_quota(20);
end $$;

-- 1) La app (authenticated) NO puede devolverse mensajes: se saltaría el límite
do $$ begin
  begin
    perform public.coach_refund_quota(auth.uid());
    raise exception 'FAIL 95-1: el usuario se devolvió un mensaje';
  exception when insufficient_privilege then raise notice 'PASS 95-1: la app no puede llamar al reembolso';
  end;
end $$;

-- 2) El servidor sí: devuelve uno y nunca baja de 0
reset role;
do $$ begin
  perform public.coach_refund_quota('00000000-0000-0000-0000-000000000016');
  if (select messages from public.coach_usage where user_id = '00000000-0000-0000-0000-000000000016') <> 1 then raise exception 'FAIL 95-2'; end if;
  perform public.coach_refund_quota('00000000-0000-0000-0000-000000000016');
  perform public.coach_refund_quota('00000000-0000-0000-0000-000000000016');
  if (select messages from public.coach_usage where user_id = '00000000-0000-0000-0000-000000000016') = 0
  then raise notice 'PASS 95-2: el servidor devuelve el mensaje y el contador no baja de 0';
  else raise exception 'FAIL 95-2'; end if;
end $$;

select 'PRUEBAS REEMBOLSO 0007 PASARON' as resultado;
