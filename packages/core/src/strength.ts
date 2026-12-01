// ============================================================
// strength.ts — Fuerza y recomendaciones de tienda
// ------------------------------------------------------------
// - e1rm: estima el máximo a 1 repetición (fórmula de Epley)
// - proteinGap: cuántos gramos de proteína faltan en promedio
// - shouldSuggestProduct: decide si mostrar un producto en Tienda
//   (solo después de sugerir comida real).
// ============================================================

/** 1RM estimado (Epley): peso × (1 + reps/30). Válido hasta ~12 reps. */
export function e1rm(weightKg: number, reps: number): number {
  if (weightKg <= 0 || reps <= 0) throw new Error("Peso y repeticiones deben ser positivos");
  if (reps === 1) return weightKg;
  return Math.round(weightKg * (1 + reps / 30) * 10) / 10;
}

/** Faltante promedio de proteína (g/día) en los últimos días registrados. */
export function proteinGap(targetG: number, loggedG: number[]): number {
  if (loggedG.length === 0) return 0;
  const avg = loggedG.reduce((a, b) => a + b, 0) / loggedG.length;
  return Math.max(0, Math.round(targetG - avg));
}

/**
 * Regla de recomendación: 3+ días seguidos con faltante ≥ 25 g.
 * Devuelve qué mostrar primero: comida o producto.
 */
export function shouldSuggestProduct(targetG: number, last3DaysG: number[], foodSuggestionShown: boolean): "nada" | "comida" | "producto" {
  if (last3DaysG.length < 3) return "nada";
  const allShort = last3DaysG.every((g) => targetG - g >= 25);
  if (!allShort) return "nada";
  return foodSuggestionShown ? "producto" : "comida";
}
