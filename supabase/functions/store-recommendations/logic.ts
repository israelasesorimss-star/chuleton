// ============================================================
// logic.ts — Decisión de la recomendación de tienda (sin red)
// ------------------------------------------------------------
// Regla de negocio en core (shouldSuggestProduct): 3 días seguidos con
// faltante de proteína ≥ 25 g → primero sugerir COMIDA; si ya se sugirió
// comida, entonces un PRODUCTO.
// Aquí solo se arman los datos de entrada correctamente:
//  - Solo días COMPLETOS: los 3 anteriores a hoy (antes contaba hoy, que
//    aún no termina, como día "con faltante").
//  - Fechas en la zona del usuario.
// ============================================================
import { shouldSuggestProduct } from "../../../packages/core/src/index.ts";

const DAY = 864e5;
export const addDays = (iso: string, days: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10);

/** Proteína registrada por día en los 3 días completos anteriores a `today` (solo días con registros). */
export function proteinLast3Days(logs: { logged_on: string; protein_g: number | null }[], today: string): number[] {
  const from = addDays(today, -3);
  const byDay = new Map<string, number>();
  for (const l of logs) {
    if (l.logged_on < from || l.logged_on >= today) continue; // fuera de la ventana o día en curso
    byDay.set(l.logged_on, (byDay.get(l.logged_on) ?? 0) + (l.protein_g ?? 0));
  }
  return [...byDay.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([, g]) => g);
}

export function decideAction(targetProteinG: number, logs: { logged_on: string; protein_g: number | null }[], today: string, foodSuggestionShown: boolean) {
  return shouldSuggestProduct(targetProteinG, proteinLast3Days(logs, today), foodSuggestionShown);
}

/** No volver a registrar la misma oferta mostrada en las últimas 24 h (antes se duplicaba en cada carga de Hoy). */
export const RECENT_MS = 24 * 3600 * 1000;
