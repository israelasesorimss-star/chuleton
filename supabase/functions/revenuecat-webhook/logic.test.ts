// ============================================================
// Pruebas del webhook de RevenueCat con respuestas SIMULADAS (sin red).
// Aceptación de la Etapa 9: el webhook actualiza la tabla, rechaza avisos
// sin autorización y nunca quita acceso por un aviso suelto.
// Correr: cd supabase/functions && deno test --no-lock
// ============================================================
import { type AccessRow, handleWebhook, revenueCatApi, safeEqual, userIdsOf, type WebhookDeps } from "./logic.ts";

function assertEquals(actual: unknown, expected: unknown, msg = "") {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(`${msg}\n  esperado: ${JSON.stringify(expected)}\n  obtenido: ${JSON.stringify(actual)}`);
  }
}
const assert = (cond: boolean, msg: string) => { if (!cond) throw new Error(msg); };

const U1 = "11111111-1111-4111-8111-111111111111";
const U2 = "22222222-2222-4222-8222-222222222222";
const SECRET = "un-valor-largo-de-prueba";
const NOW = new Date("2026-12-28T18:00:00Z");
const IN_7_DAYS = NOW.getTime() + 7 * 86400000;

/** RevenueCat falso: accesos activos por usuario. */
function fakeDeps(active: Record<string, Record<string, number | null> | null>, over: Partial<WebhookDeps> = {}) {
  const applied: AccessRow[] = [];
  const reads: string[] = [];
  const deps: WebhookDeps = {
    authorization: SECRET,
    activeEntitlements: async (id) => { reads.push(id); return id in active ? active[id] : {}; },
    apply: async (r) => { applied.push(r); return "saved"; },
    now: () => NOW,
    ...over,
  };
  return { deps, applied, reads };
}
const body = (event: Record<string, unknown>) => JSON.stringify({ api_version: "1.0", event });

Deno.test("sin el header correcto → 401 y no cambia nada; sin secreto configurado → 500", async () => {
  const { deps, applied } = fakeDeps({ [U1]: { premium: IN_7_DAYS } });
  const ev = body({ id: "e1", type: "INITIAL_PURCHASE", app_user_id: U1 });
  assertEquals((await handleWebhook(null, ev, deps)).status, 401);
  assertEquals((await handleWebhook("Bearer otro", ev, deps)).status, 401);
  assertEquals((await handleWebhook(SECRET, ev, { ...deps, authorization: "" })).status, 500);
  assertEquals(applied.length, 0);
  assert(safeEqual("abc", "abc") && !safeEqual("abc", "abd") && !safeEqual("abc", "abcd"), "safeEqual");
});

Deno.test("aviso TEST del panel → 200 sin consultar ni guardar; cuerpo roto → 400", async () => {
  const { deps, applied, reads } = fakeDeps({});
  const r = await handleWebhook(SECRET, body({ id: "t", type: "TEST", app_user_id: U1 }), deps);
  assertEquals(r.status, 200);
  assertEquals([applied.length, reads.length], [0, 0]);
  assertEquals((await handleWebhook(SECRET, "no es json", deps)).status, 400);
  assertEquals((await handleWebhook(SECRET, JSON.stringify({ event: { type: "RENEWAL" } }), deps)).status, 400);
});

Deno.test("compra con prueba gratis → se guarda 'trial' con la fecha que reporta RevenueCat", async () => {
  const { deps, applied } = fakeDeps({ [U1]: { premium: IN_7_DAYS } });
  const r = await handleWebhook(SECRET, body({ id: "e1", type: "INITIAL_PURCHASE", period_type: "TRIAL", app_user_id: U1, product_id: "chuleton_mensual" }), deps);
  assertEquals(r.status, 200);
  assertEquals(applied, [{
    eventId: "e1", eventType: "INITIAL_PURCHASE", userId: U1, entitlement: "premium", status: "trial",
    expiresAt: new Date(IN_7_DAYS).toISOString(), productId: "chuleton_mensual", readAt: NOW.toISOString(),
  }]);
});

Deno.test("CANCELLATION con periodo vigente NO quita el acceso (manda la consulta, no el aviso)", async () => {
  const { deps, applied } = fakeDeps({ [U1]: { premium: IN_7_DAYS } });
  await handleWebhook(SECRET, body({ id: "e2", type: "CANCELLATION", app_user_id: U1 }), deps);
  assertEquals([applied[0].entitlement, applied[0].status], ["premium", "active"]);
});

Deno.test("EXPIRATION sin accesos activos → se guarda como vencida", async () => {
  const { deps, applied } = fakeDeps({ [U1]: {} });
  await handleWebhook(SECRET, body({ id: "e3", type: "EXPIRATION", app_user_id: U1 }), deps);
  assertEquals([applied[0].entitlement, applied[0].status, applied[0].expiresAt], [null, "expired", null]);
});

Deno.test("BILLING_ISSUE con acceso → 'grace'; premium_coach gana sobre premium; accesos ajenos se ignoran", async () => {
  const { deps, applied } = fakeDeps({ [U1]: { premium: IN_7_DAYS, premium_coach: null, otra_app: IN_7_DAYS } });
  await handleWebhook(SECRET, body({ id: "e4", type: "BILLING_ISSUE", app_user_id: U1 }), deps);
  assertEquals([applied[0].entitlement, applied[0].status, applied[0].expiresAt], ["premium_coach", "grace", null]);
});

Deno.test("TRANSFER (sin app_user_id) → se re-consulta a origen y destino", async () => {
  const { deps, applied, reads } = fakeDeps({ [U1]: {}, [U2]: { premium: IN_7_DAYS } });
  const r = await handleWebhook(SECRET, body({ id: "e5", type: "TRANSFER", transferred_from: [U1, "$RCAnonymousID:abc"], transferred_to: [U2] }), deps);
  assertEquals(r.status, 200);
  assertEquals(reads, [U1, U2]);
  assertEquals(applied.map((a) => [a.userId, a.entitlement, a.productId]), [[U1, null, null], [U2, "premium", null]]);
});

Deno.test("compra anónima (antes de iniciar sesión) → 200 sin guardar", async () => {
  const { deps, applied } = fakeDeps({});
  const r = await handleWebhook(SECRET, body({ id: "e6", type: "INITIAL_PURCHASE", app_user_id: "$RCAnonymousID:abc" }), deps);
  assertEquals([r.status, applied.length], [200, 0]);
  assertEquals(userIdsOf({ app_user_id: U1.toUpperCase(), aliases: [U1, "x"] }), [U1]);
});

Deno.test("RevenueCat no conoce al cliente (404) → 500 para reintentar y NUNCA quita acceso", async () => {
  const { deps, applied } = fakeDeps({ [U1]: null });
  const r = await handleWebhook(SECRET, body({ id: "e7", type: "EXPIRATION", app_user_id: U1 }), deps);
  assertEquals([r.status, applied.length], [500, 0]);
});

Deno.test("si la consulta falla, el error sube (index.ts responde 500 y RevenueCat reintenta)", async () => {
  const { deps, applied } = fakeDeps({}, { activeEntitlements: async () => { throw new Error("RevenueCat GET respondió 503"); } });
  let threw = false;
  try { await handleWebhook(SECRET, body({ id: "e8", type: "RENEWAL", app_user_id: U1 }), deps); } catch { threw = true; }
  assert(threw && applied.length === 0, "debió lanzar sin guardar");
});

// ---------- Cliente REST v2 ----------
function fakeFetch(routes: Record<string, { status: number; json?: unknown }>) {
  const calls: { url: string; auth: string }[] = [];
  const f = async (url: string, init: { headers: Record<string, string> }) => {
    calls.push({ url, auth: init.headers.Authorization });
    const r = routes[url.replace("https://api.revenuecat.com", "")] ?? { status: 404 };
    return new Response(r.json === undefined ? null : JSON.stringify(r.json), { status: r.status });
  };
  return { f, calls };
}

Deno.test("REST v2: traduce ids de acceso a lookup_key, sigue páginas y manda la llave", async () => {
  const { f, calls } = fakeFetch({
    "/v2/projects/proj1/customers/u1": { status: 200, json: { active_entitlements: { items: [{ entitlement_id: "entl1", expires_at: 123 }], next_page: "/v2/p2" } } },
    "/v2/p2": { status: 200, json: { items: [{ entitlement_id: "entlX", expires_at: null }], next_page: null } },
    "/v2/projects/proj1/entitlements?limit=100": { status: 200, json: { items: [{ id: "entl1", lookup_key: "premium" }], next_page: null } },
  });
  const api = revenueCatApi({ projectId: "proj1", apiKey: "sk_test", fetch: f });
  assertEquals(await api.activeEntitlements("u1"), { premium: 123 }); // entlX no es de CHULETÓN → se ignora
  assert(calls.every((c) => c.auth === "Bearer sk_test"), "llave en cada llamada");
  assertEquals(await api.activeEntitlements("nadie"), null); // 404
});

Deno.test("REST v2: respuesta sin lista o con error → lanza (nunca se lee como 'sin acceso')", async () => {
  const { f } = fakeFetch({
    "/v2/projects/proj1/customers/u1": { status: 200, json: {} },
    "/v2/projects/proj1/customers/u2": { status: 401, json: { message: "llave" } },
  });
  const api = revenueCatApi({ projectId: "proj1", apiKey: "sk_test", fetch: f });
  for (const id of ["u1", "u2"]) {
    let threw = false;
    try { await api.activeEntitlements(id); } catch { threw = true; }
    assert(threw, `debió lanzar para ${id}`);
  }
});
