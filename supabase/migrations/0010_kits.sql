-- =============================================================
-- 0010 · Kits de la Tienda (D-39, sustituye a D-37)
-- -------------------------------------------------------------
-- Un kit es una SELECCIÓN de productos del catálogo (p. ej. "kit squash").
--  - NO tiene precio ni oferta propia: cada producto se compra por
--    separado con su link externo (Apple 3.1.3(e), CLAUDE.md §5.4).
--    Así no se inventa un precio de paquete ni un descuento.
--  - Es catálogo: lo leen los usuarios autenticados y solo lo escribe
--    admin (mismo patrón que products / product_offers en 0001).
--  - El clic desde un kit se registra con record_kit_click: valida
--    que la oferta pertenece al kit y guarda reason = 'kit_<slug>'
--    (la convención que ya anticipaba recommendations.reason en 0001).
-- Pruebas: supabase/tests/98_kits_test.sql
-- =============================================================

create table public.kits (
  id          uuid primary key default gen_random_uuid(),
  -- slug: identificador estable para analítica y reason ('kit_<slug>')
  slug        text not null unique check (slug ~ '^[a-z0-9_]+$' and length(slug) <= 40),
  name        text not null,
  description text,
  position    int  not null default 0,  -- orden en la Tienda
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);

create table public.kit_items (
  kit_id     uuid not null references public.kits(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  position   int  not null default 0,  -- orden dentro del kit
  note       text,                      -- por qué está en el kit ([VALIDAR NUTRIÓLOGO] si es de salud)
  primary key (kit_id, product_id)
);
create index kit_items_product_idx on public.kit_items (product_id);

comment on table public.kits is 'Selección de productos del catálogo. Sin precio propio: cada producto se compra por separado fuera de la app.';
comment on table public.kit_items is 'Productos de cada kit, en orden.';

-- RLS: catálogo de solo lectura; escritura solo admin
alter table public.kits enable row level security;
create policy kits_read  on public.kits for select to authenticated using (true);
create policy kits_admin on public.kits for all to authenticated using (public.is_admin()) with check (public.is_admin());
alter table public.kit_items enable row level security;
create policy kit_items_read  on public.kit_items for select to authenticated using (true);
create policy kit_items_admin on public.kit_items for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- -------------------------------------------------------------
-- record_kit_click(kit, oferta): clic en "comprar" desde un kit.
-- security invoker: corre con los permisos y RLS del usuario.
-- "Patrocinado" lo decide la base desde la oferta, igual que en 0008.
-- -------------------------------------------------------------
create or replace function public.record_kit_click(p_kit uuid, p_offer uuid)
returns uuid
language plpgsql security invoker set search_path = public as $$
declare
  k   record;
  o   record;
  rid uuid;
begin
  if auth.uid() is null then raise exception 'No autenticado'; end if;
  select id, slug into k from public.kits where id = p_kit and active;
  if not found then raise exception 'Kit no disponible'; end if;
  -- La oferta debe estar activa y ser de un producto que está en ESTE kit
  select po.id, po.sponsored, po.kind into o
    from public.product_offers po
    join public.kit_items ki on ki.product_id = po.product_id and ki.kit_id = k.id
   where po.id = p_offer and po.active;
  if not found then raise exception 'La oferta no pertenece al kit'; end if;

  insert into public.recommendations (user_id, offer_id, reason, sponsored, clicked_at)
  values (auth.uid(), o.id, 'kit_' || k.slug, o.sponsored or o.kind = 'vendedor', now())
  returning id into rid;
  return rid;
end $$;

grant execute on function public.record_kit_click(uuid, uuid) to authenticated;
