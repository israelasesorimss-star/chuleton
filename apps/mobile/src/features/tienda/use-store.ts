// ============================================================
// use-store.ts — Datos de la Tienda (Etapa 7)
// ------------------------------------------------------------
// - Catálogo: products activos + sus product_offers activas.
// - Ficha: un producto con sus ofertas y leyendas sanitarias.
// - Kits (migración 0010): selección de productos, SIN precio propio;
//   cada producto se compra por separado con su link externo.
// - Clic: record_offer_click (SQL) registra clicked_at; desde un kit,
//   record_kit_click (reason 'kit_<slug>'). La base decide "patrocinado".
// - Recomendación de Hoy: store-recommendations (core decide
//   "comida" → "producto"). Que ya se sugirió comida se guarda en el
//   teléfono (no hay columna para eso; no es dato de salud).
// ============================================================
import { useEffect, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import * as SecureStore from "expo-secure-store";
import { supabase } from "../../lib/supabase";
import { useSessionValue } from "../auth/use-session";
import { foodSuggestionStillShown, toKits, type Kit, type KitRow } from "./store-helpers";

function must<T>(res: { data: T; error: unknown }): T {
  if (res.error) throw res.error;
  return res.data;
}

const PRODUCT_SELECT = "id, name, category, description, sanitary_legends, product_offers(id, kind, url, price_mxn, sponsored, active)";

export interface Offer { id: string; kind: string; url: string; price_mxn: number | null; sponsored: boolean; active: boolean }
export interface Product { id: string; name: string; category: string; description: string | null; sanitary_legends: string[]; product_offers: Offer[] }

export function useCatalog() {
  return useQuery({
    queryKey: ["catalog"],
    queryFn: async (): Promise<Product[]> => {
      const rows = must(await supabase.from("products").select(PRODUCT_SELECT).eq("active", true).order("category").order("name")) ?? [];
      // Solo productos con al menos una oferta activa (sin link no se puede comprar)
      return (rows as unknown as Product[])
        .map((p) => ({ ...p, product_offers: p.product_offers.filter((o) => o.active) }))
        .filter((p) => p.product_offers.length > 0);
    },
  });
}

export function useProduct(id: string | undefined) {
  return useQuery({
    queryKey: ["product", id],
    enabled: !!id,
    queryFn: async (): Promise<Product | null> => {
      const p = must(await supabase.from("products").select(PRODUCT_SELECT).eq("id", id!).eq("active", true).maybeSingle()) as unknown as Product | null;
      return p ? { ...p, product_offers: p.product_offers.filter((o) => o.active) } : null;
    },
  });
}

// ---------- Kits ----------
export type { Kit } from "./store-helpers";

const KIT_SELECT = `id, slug, name, description, kit_items(position, note, products(active, ${PRODUCT_SELECT}))`;

export function useKits() {
  return useQuery({
    queryKey: ["kits"],
    queryFn: async (): Promise<Kit[]> =>
      toKits((must(await supabase.from("kits").select(KIT_SELECT).eq("active", true).order("position").order("name")) ?? []) as unknown as KitRow[]),
  });
}

export function useKit(id: string | undefined) {
  return useQuery({
    queryKey: ["kit", id],
    enabled: !!id,
    queryFn: async (): Promise<Kit | null> => {
      const row = must(await supabase.from("kits").select(KIT_SELECT).eq("id", id!).eq("active", true).maybeSingle()) as unknown as KitRow | null;
      return row ? toKits([row])[0] ?? null : null;
    },
  });
}

/** Registra el clic. No bloquea abrir el link: si falla (sin red), la compra no se frena. */
export function useRecordClick() {
  return useMutation({
    mutationFn: async ({ offerId, recommendationId, kitId }: { offerId: string; recommendationId?: string | null; kitId?: string | null }) => {
      // Desde un kit: la base valida que la oferta sea de ese kit y guarda reason 'kit_<slug>'
      const { error } = kitId
        ? await supabase.rpc("record_kit_click", { p_kit: kitId, p_offer: offerId })
        : await supabase.rpc("record_offer_click", { p_offer: offerId, p_recommendation: recommendationId ?? undefined });
      if (error) throw error;
    },
  });
}

// ---------- Recomendación de Hoy ----------
export const FOOD_SHOWN_KEY = "chuleton.food_suggestion_shown_at";

export interface RecommendedItem {
  recommendationId: string | null;
  offerId: string;
  url: string;
  priceMxn: number | null;
  sponsored: boolean;
  product: { id: string; name: string; category: string; sanitary_legends: string[] };
}
export interface StoreRecommendation { action: "nada" | "comida" | "producto"; items: RecommendedItem[] }

export function useStoreRecommendation() {
  const userId = useSessionValue()?.user.id;
  // Se lee primero si ya se mostró la sugerencia de comida (guardado en el teléfono)
  const [foodShown, setFoodShown] = useState<boolean | null>(null);
  useEffect(() => {
    SecureStore.getItemAsync(FOOD_SHOWN_KEY).then((v) => setFoodShown(foodSuggestionStillShown(v))).catch(() => setFoodShown(false));
  }, []);

  const query = useQuery({
    queryKey: ["store-recommendation", userId, foodShown],
    enabled: !!userId && foodShown !== null,
    queryFn: async (): Promise<StoreRecommendation> => {
      const { data, error } = await supabase.functions.invoke<StoreRecommendation>("store-recommendations", { body: { foodSuggestionShown: foodShown } });
      if (error) throw error;
      return data ?? { action: "nada", items: [] };
    },
  });

  /** Al MOSTRAR la sugerencia de comida se guarda la fecha: la próxima vez puede tocar producto. */
  const markFoodShown = () => SecureStore.setItemAsync(FOOD_SHOWN_KEY, new Date().toISOString()).catch(() => undefined);
  return { ...query, markFoodShown };
}
