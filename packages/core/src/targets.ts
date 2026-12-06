// ============================================================
// targets.ts — Metas diarias iniciales (calorías y macros)
// ------------------------------------------------------------
// Toma el gasto total (TDEE) y el objetivo del usuario y devuelve
// calorías, proteína, grasa y carbohidrato. Reglas basadas en ISSN:
//  - proteína 1.4–2.0 g/kg (más alta en déficit para cuidar músculo)
//  - grasa ~25–30% de las calorías
//  - nunca por debajo de la TMB NI de MIN_KCAL (piso de seguridad)
// ============================================================

export type Goal = "perder_grasa" | "recomposicion" | "ganar_musculo" | "mantener";

export interface Targets {
  kcal: number;
  proteinG: number;
  fatG: number;
  carbsG: number;
  /** Explicación corta en español para mostrar en la app. */
  reason: string;
}

/**
 * Piso absoluto de calorías diarias (decisión D-21). Aunque la TMB de alguien
 * sea menor (p. ej. mujer de 150 cm y 45 kg), nunca proponemos menos de esto.
 * Coincide con el CHECK de la base: targets.kcal between 1000 and 6000.
 * [VALIDAR NUTRIÓLOGO]
 */
export const MIN_KCAL = 1000;

/** Piso de seguridad efectivo: el mayor entre la TMB y MIN_KCAL. */
export function kcalFloor(bmr: number): number {
  return Math.max(bmr, MIN_KCAL);
}

/** Ajuste de calorías respecto al gasto según objetivo. */
const KCAL_FACTOR: Record<Goal, number> = {
  perder_grasa: 0.8, // déficit de 20%
  recomposicion: 0.9, // déficit suave de 10%
  ganar_musculo: 1.1, // superávit de 10%
  mantener: 1.0,
};

/** Gramos de proteína por kg de peso corporal según objetivo. */
const PROTEIN_G_PER_KG: Record<Goal, number> = {
  perder_grasa: 1.8,
  recomposicion: 1.7,
  ganar_musculo: 1.6,
  mantener: 1.4,
};

export interface TargetInput {
  tdee: number;
  bmr: number;
  weightKg: number;
  goal: Goal;
  /**
   * Opcional: peso de referencia para proteína (ej. peso meta) cuando
   * hay mucho exceso de grasa y el peso actual inflaría la cifra.
   */
  referenceWeightKg?: number;
}

export function initialTargets({ tdee, bmr, weightKg, goal, referenceWeightKg }: TargetInput): Targets {
  // 1) Calorías según objetivo, con piso en la TMB y en MIN_KCAL
  const rawKcal = tdee * KCAL_FACTOR[goal];
  const floor = kcalFloor(bmr);
  const kcal = Math.round(Math.max(rawKcal, floor));

  // 2) Proteína por kg (de referencia si se dio)
  const proteinWeight = referenceWeightKg ?? weightKg;
  const proteinG = Math.round(proteinWeight * PROTEIN_G_PER_KG[goal]);

  // 3) Grasa al 27% de las calorías (9 kcal por gramo)
  const fatG = Math.round((kcal * 0.27) / 9);

  // 4) Carbohidrato = lo que sobra (4 kcal por gramo), nunca negativo
  const carbsG = Math.max(0, Math.round((kcal - proteinG * 4 - fatG * 9) / 4));

  const floorApplied = rawKcal < floor;
  const reason = floorApplied
    ? floor > bmr
      ? `Calorías ajustadas al mínimo seguro de ${MIN_KCAL} kcal.`
      : "Calorías ajustadas al mínimo seguro (tu metabolismo basal)."
    : `Plan inicial para ${goal.replace("_", " ")}; se recalibra con tus datos en 2–3 semanas.`;

  return { kcal, proteinG, fatG, carbsG, reason };
}
