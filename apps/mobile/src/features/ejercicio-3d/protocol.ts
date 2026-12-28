// ============================================================
// protocol.ts — Mensajes entre la app y el reproductor 3D (WebView)
// ------------------------------------------------------------
// Lo usan los DOS lados: la app (React Native) y el reproductor
// web (apps/mobile/player/src/entry.ts, que esbuild empaqueta).
// Lógica pura: sin React ni red, para poder probarla con Vitest.
//
//  app ──(injectJavaScript: comando)──▶ reproductor
//  app ◀──(postMessage: evento JSON)─── reproductor
// ============================================================

export type Sex = "male" | "female";

/** Un error de técnica que el reproductor sabe mostrar (catálogo de talktofit). */
export interface Mistake { id: string; region: string }

/** Comandos que la app manda al reproductor. */
export type PlayerCommand =
  | { type: "load"; id: string; sex: Sex; opacity: number[] }
  | { type: "speed"; value: number }
  | { type: "compare"; mistake: Mistake | null; wrong: boolean }
  | { type: "select"; muscle: number }
  | { type: "play" }
  | { type: "pause" };

/** Eventos que el reproductor manda a la app. */
export type PlayerEvent =
  | { type: "ready" }
  | { type: "loaded"; frames: number }
  | { type: "error"; reason: "webgl" | "load" | "unknown" };

/** Ids del catálogo: solo minúsculas, números y guiones (también lo exige la base). */
export const MODEL_ID_RE = /^[a-z0-9-]+$/;
export const isModelId = (v: unknown): v is string => typeof v === "string" && v.length <= 80 && MODEL_ID_RE.test(v);

/** Carpeta pública del bucket en Supabase Storage (migración 0009). */
export const BUCKET = "ejercicios-3d";
export function dataBaseUrl(supabaseUrl: string): string {
  return `${supabaseUrl.replace(/\/+$/, "")}/storage/v1/object/public/${BUCKET}`;
}

/** Origen (esquema + host) de una URL, para la política de seguridad del HTML. */
export function originOf(url: string): string | null {
  const m = /^(https?:\/\/[^/?#\s]+)/i.exec(url);
  return m ? m[1] : null;
}

/**
 * Texto JS que se inyecta en el WebView para ejecutar un comando.
 * JSON.stringify produce un literal válido; el `true;` final lo pide react-native-webview.
 */
export function commandScript(cmd: PlayerCommand): string {
  return `window.chuletonPlayer && window.chuletonPlayer(${JSON.stringify(cmd)});true;`;
}

/** Lee un evento del reproductor; cualquier cosa rara se ignora (null). */
export function parseEvent(raw: string): PlayerEvent | null {
  let v: unknown;
  try { v = JSON.parse(raw); } catch { return null; }
  if (!v || typeof v !== "object") return null;
  const e = v as Record<string, unknown>;
  if (e.type === "ready") return { type: "ready" };
  if (e.type === "loaded" && typeof e.frames === "number" && e.frames >= 0) return { type: "loaded", frames: e.frames };
  if (e.type === "error") {
    const reason = e.reason === "webgl" || e.reason === "load" ? e.reason : "unknown";
    return { type: "error", reason };
  }
  return null;
}

/**
 * Arma el HTML final del reproductor a partir de la plantilla generada
 * (player-html.generated.ts). La política de seguridad (CSP) solo deja
 * descargar datos del origen de Supabase: el WebView no puede ir a otro lado.
 */
export function buildPlayerHtml(template: string, opts: { dataUrl: string; accent: string; background: string }): string {
  const origin = originOf(opts.dataUrl);
  if (!origin) throw new Error("URL de datos inválida");
  const config = JSON.stringify({ data: opts.dataUrl, accent: opts.accent, background: opts.background })
    .replace(/</g, "\\u003c"); // que nada cierre el <script> antes de tiempo
  return template
    .split("__ORIGIN__").join(origin)
    .split("__BG__").join(opts.background)
    .split("__CONFIG__").join(config);
}
