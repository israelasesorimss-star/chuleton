// ============================================================
// Edge Function: store-recommendations
// ------------------------------------------------------------
// Sugiere productos SOLO cuando hay una brecha real (ej. proteína
// baja 3 días seguidos) y DESPUÉS de haber sugerido comida.
// Todo producto patrocinado o de vendedor se marca como tal.
// El pago de productos físicos es externo (Apple guía 3.1.3(e)).
// ============================================================
import { createClient } from "jsr:@supabase/supabase-js@2";
import { shouldSuggestProduct } from "../../../packages/core/src/index.ts";

Deno.serve(async (req) => {
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
  });
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new Response("No autenticado", { status: 401 });
  const { foodSuggestionShown = false } = await req.json().catch(() => ({}));

  const since = new Date(Date.now() - 3 * 864e5).toISOString().slice(0, 10);
  const [{ data: target }, { data: logs }] = await Promise.all([
    supabase.from("targets").select("protein_g").eq("user_id", user.id).order("effective_from", { ascending: false }).limit(1).single(),
    supabase.from("food_logs").select("logged_on, protein_g").eq("user_id", user.id).gte("logged_on", since),
  ]);
  if (!target) return Response.json({ action: "nada", items: [] });

  // Proteína por día
  const byDay = new Map<string, number>();
  for (const l of logs ?? []) byDay.set(l.logged_on, (byDay.get(l.logged_on) ?? 0) + (l.protein_g ?? 0));
  const action = shouldSuggestProduct(target.protein_g, [...byDay.values()].slice(-3), foodSuggestionShown);

  if (action !== "producto") return Response.json({ action, items: [] });

  const { data: offers } = await supabase
    .from("product_offers")
    .select("id, url, price_mxn, sponsored, kind, products!inner(name, category, sanitary_legends, active)")
    .eq("active", true).eq("products.active", true).eq("products.category", "proteina").limit(3);

  // Registrar qué se mostró (para medir clic y compra)
  if (offers?.length) {
    await supabase.from("recommendations").insert(offers.map((o) => ({
      user_id: user.id, offer_id: o.id, reason: "brecha_proteina", sponsored: o.sponsored || o.kind === "vendedor",
    })));
  }
  return Response.json({ action, items: offers ?? [] });
});
