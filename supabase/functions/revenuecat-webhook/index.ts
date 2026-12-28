// ============================================================
// Edge Function: revenuecat-webhook  (POST desde RevenueCat)
// ------------------------------------------------------------
// Mantiene `subscriptions` igual a lo que RevenueCat reporta (D-41).
// La lógica está en logic.ts; aquí solo se conectan las piezas reales.
//
// ANTES DE DESPLEGAR (secretos, nunca en el repositorio):
//   supabase secrets set REVENUECAT_WEBHOOK_SECRET=<valor largo al azar> \
//     REVENUECAT_PROJECT_ID=proj... REVENUECAT_SECRET_API_KEY=sk_...
//   supabase functions deploy revenuecat-webhook --no-verify-jwt
// (--no-verify-jwt: RevenueCat no manda token de Supabase; se autentica
//  con el header Authorization que pones en su panel → Integrations → Webhooks.)
// ============================================================
import { createClient } from "jsr:@supabase/supabase-js@2";
import { handleWebhook, revenueCatApi } from "./logic.ts";

// Llave de servicio: SOLO aquí, en el servidor (CLAUDE.md §5.1)
const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const api = revenueCatApi({
  projectId: Deno.env.get("REVENUECAT_PROJECT_ID") ?? "",
  apiKey: Deno.env.get("REVENUECAT_SECRET_API_KEY") ?? "",
  fetch: (url, init) => fetch(url, init),
});

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response(null, { status: 405 });
  const rawBody = await req.text();
  try {
    const result = await handleWebhook(req.headers.get("Authorization"), rawBody, {
      authorization: Deno.env.get("REVENUECAT_WEBHOOK_SECRET") ?? "",
      activeEntitlements: (id) => api.activeEntitlements(id),
      apply: async (r) => {
        const { data, error } = await admin.rpc("revenuecat_apply", {
          p_event_id: r.eventId, p_event_type: r.eventType, p_user: r.userId, p_entitlement: r.entitlement,
          p_status: r.status, p_product: r.productId, p_expires: r.expiresAt, p_read_at: r.readAt,
        });
        if (error) throw new Error(`revenuecat_apply falló (código ${error.code ?? "?"})`);
        return data as "saved" | "stale" | "unknown_user";
      },
      now: () => new Date(),
    });
    return Response.json(result.body, { status: result.status });
  } catch (e) {
    // 500 → RevenueCat reintenta. Solo el mensaje técnico, sin datos del usuario.
    console.error(`revenuecat-webhook: ${e instanceof Error ? e.message : "error"}`);
    return Response.json({ error: "retry" }, { status: 500 });
  }
});
