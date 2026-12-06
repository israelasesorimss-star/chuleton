// ============================================================
// Edge Function: store-recommendations
// ------------------------------------------------------------
// Sugiere productos SOLO cuando hay una brecha real (proteína baja
// 3 días seguidos) y DESPUÉS de haber sugerido comida (core).
// Todo producto patrocinado o de vendedor se marca como tal.
// El pago de productos físicos es externo (Apple guía 3.1.3(e)).
// Cambios (Etapa 7):
//  - Días completos en la zona del usuario (logic.ts).
//  - No duplica `recommendations` en cada carga de Hoy (24 h).
//  - Devuelve el id de la recomendación para registrar el clic.
// ============================================================
import { createClient } from "jsr:@supabase/supabase-js@2";
import { localDateIso } from "../../../packages/core/src/index.ts";
import { addDays, decideAction, RECENT_MS } from "./logic.ts";

Deno.serve(async (req) => {
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
  });
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: "Tu sesión expiró. Vuelve a entrar." }, { status: 401 });
  const { foodSuggestionShown = false } = await req.json().catch(() => ({}));

  const { data: profile } = await supabase.from("profiles").select("timezone").eq("id", user.id).maybeSingle();
  const today = localDateIso(profile?.timezone ?? "America/Mexico_City");

  const [{ data: target }, { data: logs }] = await Promise.all([
    supabase.from("targets").select("protein_g").eq("user_id", user.id)
      .order("effective_from", { ascending: false }).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("food_logs").select("logged_on, protein_g").eq("user_id", user.id)
      .gte("logged_on", addDays(today, -3)).lt("logged_on", today),
  ]);
  if (!target) return Response.json({ action: "nada", items: [] });

  const action = decideAction(target.protein_g, logs ?? [], today, foodSuggestionShown === true);
  if (action !== "producto") return Response.json({ action, items: [] });

  const { data: offers } = await supabase
    .from("product_offers")
    .select("id, url, price_mxn, sponsored, kind, products!inner(id, name, category, sanitary_legends, active)")
    .eq("active", true).eq("products.active", true).eq("products.category", "proteina").limit(3);
  if (!offers?.length) return Response.json({ action, items: [] });

  // Reusar lo mostrado en las últimas 24 h; registrar solo lo nuevo (para medir clic y compra)
  const since = new Date(Date.now() - RECENT_MS).toISOString();
  const { data: recent } = await supabase.from("recommendations").select("id, offer_id")
    .eq("user_id", user.id).in("offer_id", offers.map((o) => o.id)).gte("shown_at", since);
  const recId = new Map((recent ?? []).map((r) => [r.offer_id as string, r.id as string]));
  const toInsert = offers.filter((o) => !recId.has(o.id)).map((o) => ({
    user_id: user.id, offer_id: o.id, reason: "brecha_proteina", sponsored: o.sponsored || o.kind === "vendedor",
  }));
  if (toInsert.length) {
    const { data: inserted } = await supabase.from("recommendations").insert(toInsert).select("id, offer_id");
    for (const r of inserted ?? []) recId.set(r.offer_id as string, r.id as string);
  }

  return Response.json({
    action,
    items: offers.map((o) => ({
      recommendationId: recId.get(o.id) ?? null,
      offerId: o.id,
      url: o.url,
      priceMxn: o.price_mxn, // null = no se muestra precio (nunca se inventa)
      sponsored: o.sponsored || o.kind === "vendedor",
      product: o.products,
    })),
  });
});
