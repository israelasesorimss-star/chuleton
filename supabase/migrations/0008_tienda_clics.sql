-- =============================================================
-- 0008 · Tienda (Etapa 7): registrar el clic al abrir el link externo
-- -------------------------------------------------------------
-- record_offer_click(oferta, recomendación?)
--  - Si el clic viene de una recomendación (Hoy / "Para ti"): marca su
--    clicked_at (solo la primera vez; no se sobrescribe).
--  - Si viene de navegar la tienda: crea la fila en `recommendations`
--    con reason = 'tienda' y clicked_at = ahora.
--  - `sponsored` lo calcula la BASE desde la oferta (sponsored o vendedor),
--    no la app: así la marca de "Patrocinado" no depende del cliente.
-- security invoker: corre con los permisos y RLS del usuario.
-- La compra SIEMPRE es fuera de la app (Apple 3.1.3(e), D-14).
-- Pruebas: supabase/tests/100_tienda_test.sql
-- =============================================================

create or replace function public.record_offer_click(p_offer uuid, p_recommendation uuid default null)
returns uuid
language plpgsql security invoker set search_path = public as $$
declare
  o   record;
  rid uuid;
begin
  if auth.uid() is null then raise exception 'No autenticado'; end if;
  select id, sponsored, kind into o from public.product_offers where id = p_offer and active;
  if not found then raise exception 'Oferta no disponible'; end if;

  if p_recommendation is not null then
    update public.recommendations set clicked_at = coalesce(clicked_at, now())
     where id = p_recommendation and user_id = auth.uid() and offer_id = p_offer
     returning id into rid;
    if rid is not null then return rid; end if;
    -- Si la recomendación no es suya o no coincide, se registra como clic de tienda
  end if;

  insert into public.recommendations (user_id, offer_id, reason, sponsored, clicked_at)
  values (auth.uid(), o.id, 'tienda', o.sponsored or o.kind = 'vendedor', now())
  returning id into rid;
  return rid;
end $$;

grant execute on function public.record_offer_click(uuid, uuid) to authenticated;
