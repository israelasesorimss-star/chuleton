// Distingue "sin conexión" de otros errores para mostrar el estado correcto
// (CLAUDE.md §5.5: cada pantalla tiene cargando / vacío / sin conexión / error).
// Sin dependencias nuevas: se reconoce por el mensaje que da fetch al fallar la red.
const NETWORK_MESSAGES = ["Network request failed", "Failed to fetch", "Network Error", "AuthRetryableFetchError"];

export function isNetworkError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const { message, name } = error as { message?: unknown; name?: unknown };
  const text = `${typeof name === "string" ? name : ""} ${typeof message === "string" ? message : ""}`;
  return NETWORK_MESSAGES.some((m) => text.includes(m));
}
