// ============================================================
// uuid.ts — Identificadores UUID v4 generados EN EL TELÉFONO.
// Por qué: una serie registrada sin conexión ya tiene su id final;
// al sincronizar se hace upsert por id, así un reintento NUNCA duplica.
// Usa crypto.getRandomValues si el motor lo trae; si no, Math.random
// (suficiente para ids únicos; no se usa para nada de seguridad).
// Sin dependencias nuevas.
// ============================================================

function randomBytes(n: number): Uint8Array {
  const bytes = new Uint8Array(n);
  const c = (globalThis as { crypto?: { getRandomValues?: (a: Uint8Array) => Uint8Array } }).crypto;
  if (c?.getRandomValues) return c.getRandomValues(bytes);
  for (let i = 0; i < n; i++) bytes[i] = Math.floor(Math.random() * 256);
  return bytes;
}

export function uuidv4(): string {
  const b = randomBytes(16);
  b[6] = (b[6] & 0x0f) | 0x40; // versión 4
  b[8] = (b[8] & 0x3f) | 0x80; // variante RFC 4122
  const hex = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
