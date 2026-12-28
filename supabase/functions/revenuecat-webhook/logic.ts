// ============================================================
// revenuecat-webhook · lógica pura (probada sin red en logic.test.ts)
// ------------------------------------------------------------
// Diseño según la guía oficial de RevenueCat para webhooks (D-41):
//  1) Autenticar: el header Authorization debe ser EXACTAMENTE el valor
//     que pusiste en el panel de RevenueCat (secreto REVENUECAT_WEBHOOK_SECRET).
//  2) NO confiar en el aviso para dar/quitar acceso: llegan tarde, repetidos
//     y desordenados, y una CANCELLATION normalmente conserva el acceso
//     hasta fin de periodo. Se vuelve a consultar al cliente en la
//     REST API v2 y se guarda lo que reporta.
//  3) Responder EXACTAMENTE 200 cuando quedó guardado. Si algo falla, 500:
//     RevenueCat reintenta (hasta 5 veces, ~80 min).
// Nunca se registran datos de pago ni de salud; solo tipo de aviso y códigos.
// ============================================================

export const REVENUECAT_API = "https://api.revenuecat.com";
/** Únicos accesos que conoce CHULETÓN (enum de subscriptions.entitlement en 0001). */
export const ENTITLEMENTS = ["premium_coach", "premium"] as const; // orden = prioridad
export type Entitlement = (typeof ENTITLEMENTS)[number];
export type SubStatus = "trial" | "active" | "grace" | "expired" | "cancelled";

/** Avisos que no cambian el acceso: se contestan 200 sin consultar. */
const NO_ACCESS_CHANGE = new Set([
  "TEST", "PRICE_INCREASE_CONSENT_REQUIRED", "PRICE_INCREASE_CONSENT_APPROVED",
  "INVOICE_ISSUANCE", "EXPERIMENT_ENROLLMENT", "VIRTUAL_CURRENCY_TRANSACTION",
]);

/** Solo los ids de usuario de CHULETÓN (UUID de Supabase): la app hace Purchases.logIn(user.id).
 *  Los anónimos ($RCAnonymousID:…) no son de nadie todavía. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface RevenueCatEvent {
  id?: string;
  type?: string;
  period_type?: string | null;
  product_id?: string | null;
  app_user_id?: string | null;
  original_app_user_id?: string | null;
  aliases?: string[] | null;
  transferred_from?: string[] | null;
  transferred_to?: string[] | null;
  redeemed_by?: string[] | null;
}

/** Lo que se guarda por usuario (argumentos de revenuecat_apply, migración 0012). */
export interface AccessRow {
  eventId: string;
  eventType: string;
  userId: string;
  entitlement: Entitlement | null; // null = sin acceso activo
  status: SubStatus;
  productId: string | null;
  expiresAt: string | null;        // ISO; null = sin vencimiento
  readAt: string;                  // cuándo se consultó a RevenueCat
}

export interface WebhookDeps {
  /** Valor esperado del header Authorization (vacío = mal configurado). */
  authorization: string;
  /** Accesos activos HOY del cliente: lookup_key → vence (ms) o null. null = RevenueCat no lo conoce (404). */
  activeEntitlements(appUserId: string): Promise<Record<string, number | null> | null>;
  apply(row: AccessRow): Promise<"saved" | "stale" | "unknown_user">;
  now(): Date;
}

export interface HttpResult { status: number; body: Record<string, unknown> }

/** Comparación en tiempo constante (no revela cuántos caracteres coinciden). */
export function safeEqual(a: string, b: string): boolean {
  const x = new TextEncoder().encode(a);
  const y = new TextEncoder().encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

/** Usuarios de CHULETÓN que toca el aviso (TRANSFER y PURCHASE_REDEEMED no traen app_user_id). */
export function userIdsOf(e: RevenueCatEvent): string[] {
  const all = [e.app_user_id, e.original_app_user_id, ...(e.aliases ?? []),
    ...(e.transferred_from ?? []), ...(e.transferred_to ?? []), ...(e.redeemed_by ?? [])];
  return [...new Set(all.filter((id): id is string => typeof id === "string" && UUID.test(id)).map((id) => id.toLowerCase()))];
}

/** El mejor acceso activo y su estado. El estado es informativo; el acceso real lo da la fecha. */
export function pickAccess(active: Record<string, number | null>, e: RevenueCatEvent, userId: string) {
  const entitlement = ENTITLEMENTS.find((k) => k in active) ?? null;
  if (!entitlement) return { entitlement: null, status: "expired" as SubStatus, expiresAt: null };
  const ms = active[entitlement];
  const own = (e.app_user_id ?? "").toLowerCase() === userId;
  const status: SubStatus = own && e.period_type === "TRIAL" ? "trial" : e.type === "BILLING_ISSUE" ? "grace" : "active";
  return { entitlement, status, expiresAt: ms == null ? null : new Date(ms).toISOString() };
}

export async function handleWebhook(authHeader: string | null, rawBody: string, deps: WebhookDeps): Promise<HttpResult> {
  // 1) Configuración y autenticación
  if (!deps.authorization) {
    console.error("revenuecat-webhook: falta el secreto REVENUECAT_WEBHOOK_SECRET");
    return { status: 500, body: { error: "config" } };
  }
  if (!authHeader || !safeEqual(authHeader, deps.authorization)) return { status: 401, body: { error: "unauthorized" } };

  // 2) Lectura defensiva: RevenueCat agrega campos y tipos sin avisar
  let event: RevenueCatEvent | null = null;
  try { event = (JSON.parse(rawBody) as { event?: RevenueCatEvent })?.event ?? null; } catch { /* abajo */ }
  if (!event || typeof event.id !== "string" || typeof event.type !== "string") return { status: 400, body: { error: "bad_payload" } };
  if (NO_ACCESS_CHANGE.has(event.type)) return { status: 200, body: { ok: true, skipped: event.type } };

  const users = userIdsOf(event);
  if (users.length === 0) {
    // Compra anónima (antes de iniciar sesión): no hay a quién asignarla todavía
    console.warn(`revenuecat-webhook: ${event.type} sin usuario de CHULETÓN; se ignora`);
    return { status: 200, body: { ok: true, users: 0 } };
  }

  // 3) Por cada usuario: volver a consultar y guardar
  const results: string[] = [];
  for (const userId of users) {
    const readAt = deps.now().toISOString();
    const active = await deps.activeEntitlements(userId); // si falla, lanza → 500 → reintento
    if (active === null) {
      // 404: RevenueCat no conoce ese id. NUNCA se quita acceso por esto (puede ser llave/proyecto equivocado).
      results.push("not_found");
      continue;
    }
    const access = pickAccess(active, event, userId);
    const own = (event.app_user_id ?? "").toLowerCase() === userId;
    results.push(await deps.apply({
      eventId: event.id, eventType: event.type, userId, ...access,
      productId: own ? event.product_id ?? null : null, readAt,
    }));
  }
  if (results.includes("not_found")) {
    console.error(`revenuecat-webhook: cliente no encontrado en RevenueCat (${event.type}); revisa REVENUECAT_PROJECT_ID y la llave`);
    return { status: 500, body: { error: "customer_not_found" } }; // se queda reintentando y visible en el panel
  }
  return { status: 200, body: { ok: true, users: results.length } };
}

// ------------------------------------------------------------
// Cliente mínimo de la REST API v2 (GET con paginación)
// Llave: secreta v2 (sk_…) con permisos customer_information:customers:read
// y project_configuration:entitlements:read.
// ------------------------------------------------------------
type Fetch = (url: string, init: { headers: Record<string, string> }) => Promise<Response>;

export function revenueCatApi(cfg: { projectId: string; apiKey: string; fetch: Fetch }) {
  const project = `/v2/projects/${encodeURIComponent(cfg.projectId)}`;
  let keys: Map<string, string> | null = null; // entitlement id (entl…) → lookup_key (premium)

  // deno-lint-ignore no-explicit-any
  async function get(path: string): Promise<any> {
    const res = await cfg.fetch(`${REVENUECAT_API}${path}`, { headers: { Authorization: `Bearer ${cfg.apiKey}` } });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`RevenueCat GET respondió ${res.status}`); // 401/403 = llave; 429/5xx = reintento
    return res.json();
  }

  async function lookupKey(id: string): Promise<string | undefined> {
    if (!keys || !keys.has(id)) {
      const next = new Map<string, string>();
      let page = await get(`${project}/entitlements?limit=100`);
      if (page === null) throw new Error("Proyecto de RevenueCat no encontrado");
      while (page) {
        for (const e of page.items ?? []) next.set(e.id, e.lookup_key);
        page = page.next_page ? await get(page.next_page) : null;
      }
      keys = next;
    }
    return keys.get(id);
  }

  return {
    async activeEntitlements(appUserId: string): Promise<Record<string, number | null> | null> {
      const customer = await get(`${project}/customers/${encodeURIComponent(appUserId)}`);
      if (customer === null) return null;
      // Una lista ausente NUNCA se lee como "sin acceso"
      if (!customer.active_entitlements) throw new Error("RevenueCat respondió sin active_entitlements");
      const out: Record<string, number | null> = {};
      let page = customer.active_entitlements;
      while (page) {
        for (const item of page.items ?? []) {
          const key = await lookupKey(item.entitlement_id);
          if (key) out[key] = item.expires_at ?? null;
        }
        page = page.next_page ? await get(page.next_page) : null;
      }
      return out;
    },
  };
}
