// ============================================================
// telemetry.ts — Errores (Sentry) y uso (PostHog), SIN datos de salud.
// - Sin DSN / llave en .env no se manda nada (desarrollo y pruebas).
// - Sentry: sin usuario, sin capturas de pantalla, sin cuerpos de
//   peticiones; solo migas de navegación (privacy-filters.ts).
// - PostHog: anónimo (sin identify), sin grabación de sesión, solo los
//   eventos de la lista blanca y pantallas sin ids.
// Los SDK se cargan con require() al usarse: en pruebas no se tocan.
// ============================================================
import { cleanAnalyticsProps, keepBreadcrumb, screenName, scrubSentryEvent, type AnalyticsEvent, type SentryEventLike } from "./privacy-filters";

type PostHogClient = import("posthog-react-native").PostHog;
let posthog: PostHogClient | null = null;
let started = false;

export function initTelemetry(): void {
  if (started) return;
  started = true;

  const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN;
  if (dsn) {
    const Sentry = require("@sentry/react-native") as typeof import("@sentry/react-native");
    Sentry.init({
      dsn,
      environment: __DEV__ ? "development" : "production",
      sendDefaultPii: false,
      attachScreenshot: false,
      attachViewHierarchy: false,
      tracesSampleRate: 0, // sin trazas de rendimiento en la beta
      beforeBreadcrumb: (b) => (keepBreadcrumb(b) ? b : null),
      beforeSend: (event) => scrubSentryEvent(event as typeof event & SentryEventLike),
    });
  }

  const key = process.env.EXPO_PUBLIC_POSTHOG_KEY;
  const host = process.env.EXPO_PUBLIC_POSTHOG_HOST;
  if (key && host) {
    const { PostHog } = require("posthog-react-native") as typeof import("posthog-react-native");
    posthog = new PostHog(key, {
      host,
      persistence: "file",
      personProfiles: "never",        // nunca perfiles de persona: todo anónimo
      enableSessionReplay: false,
      captureAppLifecycleEvents: true, // abrir / cerrar la app (sin datos)
    });
  }
}

/** Raíz de la app envuelta por Sentry (captura errores de render) solo si está configurado. */
export function wrapRoot<P extends Record<string, unknown>>(Root: React.ComponentType<P>): React.ComponentType<P> {
  if (!process.env.EXPO_PUBLIC_SENTRY_DSN) return Root;
  return (require("@sentry/react-native") as typeof import("@sentry/react-native")).wrap(Root);
}

/** Evento de uso. Solo los de la lista blanca y propiedades permitidas. */
export function track(event: AnalyticsEvent, props?: Record<string, unknown>): void {
  posthog?.capture(event, cleanAnalyticsProps(props));
}

/** Pantalla vista (sin ids en la ruta). */
export function trackScreen(pathname: string): void {
  void posthog?.screen(screenName(pathname));
}

/** Al borrar la cuenta: se olvida el id anónimo de este teléfono. */
export function resetTelemetry(): void {
  posthog?.reset();
}
