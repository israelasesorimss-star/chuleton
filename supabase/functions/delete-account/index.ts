// ============================================================
// Edge Function: delete-account  (POST desde la app, con sesión)
// ------------------------------------------------------------
// Borrar cuenta (Apple 5.1.1(v), LFPDPPP derecho de cancelación; D-42).
// La lógica está en logic.ts; aquí solo se conectan las piezas reales.
//
// RevenueCat: el dueño pidió borrar también al cliente allá, pero su
// REST API v2 pública NO muestra un endpoint para borrar clientes
// (revisado en el cliente oficial RevenueCat/cli). No se inventa uno:
// [DATO PENDIENTE] confirmar el endpoint con RevenueCat y conectarlo en
// deleteBillingCustomer. Mientras, se borra a mano en su panel
// (Customer → Delete), como indica docs/PUBLICACION.md.
// ============================================================
import { createClient } from "jsr:@supabase/supabase-js@2";
import { handleDelete } from "./logic.ts";

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response(null, { status: 405 });
  const auth = req.headers.get("Authorization") ?? "";
  const asUser = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: auth } },
  });
  const body = await req.json().catch(() => null);

  const result = await handleDelete(body, {
    getUserId: async () => (await asUser.auth.getUser()).data.user?.id ?? null,
    deleteUser: async (userId) => {
      // Llave de servicio SOLO aquí, en el servidor
      const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
      const { error } = await admin.auth.admin.deleteUser(userId);
      if (error) throw new Error(`deleteUser (${error.status ?? "?"})`);
    },
  });
  return Response.json(result.body, { status: result.status });
});
