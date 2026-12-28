// ============================================================
// store-helpers.ts — Lógica pura de la Tienda (sin red ni React)
// Reglas (CLAUDE.md §5.4):
//  - Todo producto patrocinado o de vendedor externo se marca.
//  - Sin precios inventados: si price_mxn es null, no se muestra precio.
//  - La compra es SIEMPRE fuera de la app (link externo).
// ============================================================

/** Categorías del catálogo (comentario de products.category en 0001_init.sql). */
export const CATEGORY_LABEL: Record<string, string> = {
  proteina: "Proteína",
  creatina: "Creatina",
  barras: "Barras",
  electrolitos: "Electrolitos",
  accesorios: "Accesorios",
};
export const categoryLabel = (c: string) => CATEGORY_LABEL[c] ?? c.charAt(0).toUpperCase() + c.slice(1);

/** "Patrocinado" si la oferta lo es o si viene de un vendedor externo. */
export const isSponsored = (o: { sponsored: boolean; kind: string }) => o.sponsored || o.kind === "vendedor";

/** Precio para mostrar, o null si no hay dato (NUNCA un precio "razonable"). */
export function priceLabel(priceMxn: number | null | undefined): string | null {
  if (priceMxn === null || priceMxn === undefined || !Number.isFinite(Number(priceMxn))) return null;
  return `$${Number(priceMxn).toLocaleString("es-MX", { minimumFractionDigits: 0, maximumFractionDigits: 2 })} MXN`;
}

/** Solo se abren enlaces web (http/https): nada de esquemas raros que abran otras apps. */
export function safeExternalUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  return /^https?:\/\/[^\s]+$/i.test(url.trim()) ? url.trim() : null;
}

/** La sugerencia de comida cuenta como "ya mostrada" durante 7 días (luego se vuelve a sugerir comida primero). */
export const FOOD_SUGGESTION_TTL_DAYS = 7;
export function foodSuggestionStillShown(lastShownIso: string | null, now: Date = new Date()): boolean {
  if (!lastShownIso) return false;
  const t = Date.parse(lastShownIso);
  return Number.isFinite(t) && now.getTime() - t < FOOD_SUGGESTION_TTL_DAYS * 864e5;
}
