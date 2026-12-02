// ============================================================
// nutrition.ts — Cifras de comida registradas en "Hoy"
// ------------------------------------------------------------
// - scaleMacros: macros de un registro = porciones × valores por porción
//   (de `foods` o de `recipes`). Si falta un valor, devuelve null: la app
//   muestra [DATO PENDIENTE] y NO inventa cifras (docs/PROMPTS.md, Etapa 3).
// - dayNutrition: lo consumido hoy vs la meta, y cuánto queda.
// - progressFraction: avance 0–1 para barras y anillos.
// ============================================================

export interface Macros {
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

/** Valores por porción tal como vienen de la base (recipes puede tenerlos vacíos). */
export interface MacrosPerServing {
  kcal: number | null;
  proteinG: number | null;
  carbsG: number | null;
  fatG: number | null;
}

/**
 * Macros de un registro de comida. Redondea a enteros porque food_logs guarda int.
 * Supuesto: los valores de `recipes` son POR PORCIÓN [VALIDAR NUTRIÓLOGO];
 * los de `foods` son por su `portion_desc`.
 */
export function scaleMacros(per: MacrosPerServing, servings: number): Macros | null {
  if (!Number.isFinite(servings) || servings <= 0) throw new Error("Las porciones deben ser mayores a 0");
  const { kcal, proteinG, carbsG, fatG } = per;
  if (kcal === null || proteinG === null || carbsG === null || fatG === null) return null;
  return {
    kcal: Math.round(kcal * servings),
    proteinG: Math.round(proteinG * servings),
    carbsG: Math.round(carbsG * servings),
    fatG: Math.round(fatG * servings),
  };
}

/** Avance de 0 a 1 (meta 0 o sin meta → 0; pasarse de la meta → 1). */
export function progressFraction(value: number, goal: number): number {
  if (!(goal > 0) || !(value > 0)) return 0;
  return Math.min(1, value / goal);
}

export interface LoggedMacros {
  kcal: number | null;
  proteinG: number | null;
}

export interface DayNutrition {
  kcal: { consumed: number; target: number; remaining: number; fraction: number };
  protein: { consumed: number; target: number; remaining: number; fraction: number };
  /** Registros sin cifras (receta sin macros): no suman, se avisa con [DATO PENDIENTE]. */
  pendingLogs: number;
}

/**
 * Totales del día. `remaining` puede ser negativo (te pasaste de la meta):
 * la app decide cómo decirlo; aquí no se recorta para no esconder el dato.
 */
export function dayNutrition(target: { kcal: number; proteinG: number }, logs: LoggedMacros[]): DayNutrition {
  let kcal = 0;
  let protein = 0;
  let pendingLogs = 0;
  for (const l of logs) {
    if (l.kcal === null || l.proteinG === null) pendingLogs += 1;
    kcal += l.kcal ?? 0;
    protein += l.proteinG ?? 0;
  }
  return {
    kcal: { consumed: kcal, target: target.kcal, remaining: target.kcal - kcal, fraction: progressFraction(kcal, target.kcal) },
    protein: {
      consumed: protein, target: target.proteinG, remaining: target.proteinG - protein,
      fraction: progressFraction(protein, target.proteinG),
    },
    pendingLogs,
  };
}
