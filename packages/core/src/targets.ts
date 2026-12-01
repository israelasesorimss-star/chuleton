// ============================================================
// targets.ts — Metas diarias iniciales (calorías y macros)
// ------------------------------------------------------------
// Toma el gasto total (TDEE) y el objetivo del usuario y devuelve
// calorías, proteína, grasa y carbohidrato. Reglas basadas en ISSN:
//  - proteína 1.4–2.0 g/kg (más alta en déficit para cuidar músculo)
//  - grasa ~25–30% de las calorías
//  - nunca por debajo de la TMB (piso de seguridad)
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
  // 1) Calorías según objetivo, con piso en la TMB
  const rawKcal = tdee * KCAL_FACTOR[goal];
  const kcal = Math.round(Math.max(rawKcal, bmr));

  // 2) Proteína por kg (de referencia si se dio)
  const proteinWeight = referenceWeightKg ?? weightKg;
  const proteinG = Math.round(proteinWeight * PROTEIN_G_PER_KG[goal]);

  // 3) Grasa al 27% de las calorías (9 kcal por gramo)
  const fatG = Math.round((kcal * 0.27) / 9);

  // 4) Carbohidrato = lo que sobra (4 kcal por gramo), nunca negativo
  const carbsG = Math.max(0, Math.round((kcal - proteinG * 4 - fatG * 9) / 4));

  const floorApplied = rawKcal < bmr;
  const reason = floorApplied
    ? "Calorías ajustadas al mínimo seguro (tu metabolismo basal)."
    : `Plan inicial para ${goal.replace("_", " ")}; se recalibra con tus datos en 2–3 semanas.`;

  return { kcal, proteinG, fatG, carbsG, reason };
}
