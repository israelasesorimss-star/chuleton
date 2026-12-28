// ============================================================
// privacy-filters.ts — Lo que SÍ puede salir a Sentry y PostHog (D-42).
// Lógica pura (probada con Vitest). CLAUDE.md §5.1: nunca peso, cintura,
// condiciones, medicamentos, PAR-Q+, fotos ni mensajes al coach.
// Estrategia: lista BLANCA. Lo que no está aquí, no se manda.
// ============================================================

// ---------- PostHog: eventos y propiedades permitidos ----------
export const ANALYTICS_EVENTS = [
  "paywall_visto",
  "compra_completada",
  "plan_gratis_elegido",
  "reloj_conectado",
  "datos_exportados",
  "cuenta_borrada",
] as const;
export type AnalyticsEvent = (typeof ANALYTICS_EVENTS)[number];

/** Únicas propiedades permitidas, con sus valores posibles (nada libre, nada numérico de salud). */
const ALLOWED_PROPS: Record<string, readonly string[]> = {
  plan: ["MONTHLY", "ANNUAL"],
  plataforma: ["ios", "android"],
};

export function cleanAnalyticsProps(props: Record<string, unknown> | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(props ?? {})) {
    if (typeof v === "string" && ALLOWED_PROPS[k]?.includes(v)) out[k] = v;
  }
  return out;
}

/** Ruta sin ids: /producto/3f2a…-…  →  /producto/:id (los ids no van a analítica). */
export function screenName(pathname: string): string {
  return pathname
    .split("/")
    .map((s) => (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s) || /^\d+$/.test(s) ? ":id" : s))
    .join("/") || "/";
}

// ---------- Sentry: qué se conserva de un error ----------
/** Forma mínima de un evento de Sentry (no importamos sus tipos aquí). */
export interface SentryEventLike {
  user?: unknown;
  request?: unknown;
  extra?: unknown;
  breadcrumbs?: { category?: string }[];
  contexts?: Record<string, unknown>;
}

/** Contextos técnicos que sirven para depurar y no dicen nada del usuario. */
const KEEP_CONTEXTS = ["os", "device", "app", "react_native_context", "runtime"];

export function scrubSentryEvent<E extends SentryEventLike>(event: E): E {
  delete event.user;      // ni id ni correo
  delete event.request;   // cuerpos y parámetros de peticiones
  delete event.extra;     // datos libres que alguien pudiera adjuntar
  if (event.contexts) {
    event.contexts = Object.fromEntries(Object.entries(event.contexts).filter(([k]) => KEEP_CONTEXTS.includes(k)));
  }
  if (event.breadcrumbs) event.breadcrumbs = event.breadcrumbs.filter(keepBreadcrumb);
  return event;
}

/** Solo navegación: consola, red y toques pueden llevar datos de la pantalla. */
export function keepBreadcrumb(b: { category?: string }): boolean {
  return b.category === "navigation";
}
