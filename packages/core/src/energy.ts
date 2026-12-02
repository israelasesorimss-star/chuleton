// ============================================================
// energy.ts — Gasto energético (cuántas calorías gasta el cuerpo)
// ------------------------------------------------------------
// Aquí viven las fórmulas para estimar el metabolismo basal (TMB)
// y el gasto total diario (TDEE). Son el PUNTO DE PARTIDA: después
// de 2–3 semanas, adaptive.ts corrige la estimación con datos reales.
// ============================================================

export type Sex = "male" | "female";

/** Niveles de actividad con su factor multiplicador sobre la TMB. */
export const ACTIVITY_FACTORS = {
  sedentario: 1.2, // trabajo de escritorio, casi sin ejercicio
  ligero: 1.375, // 1–3 sesiones por semana
  moderado: 1.55, // 3–5 sesiones por semana
  alto: 1.725, // 6–7 sesiones por semana
  muy_alto: 1.9, // doble sesión o trabajo físico pesado
} as const;

export type ActivityLevel = keyof typeof ACTIVITY_FACTORS;

/**
 * Metabolismo basal con Mifflin-St Jeor.
 * Hombre: 10·peso + 6.25·estatura − 5·edad + 5
 * Mujer:  10·peso + 6.25·estatura − 5·edad − 161
 */
export function bmrMifflin(sex: Sex, weightKg: number, heightCm: number, ageYears: number): number {
  assertPositive({ weightKg, heightCm, ageYears });
  const base = 10 * weightKg + 6.25 * heightCm - 5 * ageYears;
  return Math.round(sex === "male" ? base + 5 : base - 161);
}

/**
 * Metabolismo basal con Katch-McArdle.
 * Se usa cuando conocemos el % de grasa (báscula de bioimpedancia):
 * 370 + 21.6 · masa libre de grasa (kg)
 */
export function bmrKatch(weightKg: number, bodyFatPct: number): number {
  assertPositive({ weightKg });
  if (bodyFatPct <= 0 || bodyFatPct >= 70) throw new Error("bodyFatPct fuera de rango (0–70)");
  const leanMass = weightKg * (1 - bodyFatPct / 100);
  return Math.round(370 + 21.6 * leanMass);
}

/** Gasto total diario = TMB × factor de actividad. */
export function tdeeEstimate(bmr: number, activity: ActivityLevel): number {
  return Math.round(bmr * ACTIVITY_FACTORS[activity]);
}

/** Edad cumplida a partir de la fecha de nacimiento (ISO "AAAA-MM-DD"). */
export function ageFromBirthdate(birthdate: string, today: Date = new Date()): number {
  const b = new Date(birthdate + "T00:00:00Z");
  let age = today.getUTCFullYear() - b.getUTCFullYear();
  const beforeBirthday =
    today.getUTCMonth() < b.getUTCMonth() ||
    (today.getUTCMonth() === b.getUTCMonth() && today.getUTCDate() < b.getUTCDate());
  if (beforeBirthday) age -= 1;
  return age;
}

/**
 * Fecha "de hoy" (AAAA-MM-DD) en la zona horaria del usuario, NO en UTC.
 * Sin esto, después de las 18:00 en CDMX (UTC−6) "hoy" ya sería mañana y
 * comidas, pesajes y metas quedarían en el día equivocado.
 * `timeZone` = profiles.timezone (por defecto America/Mexico_City).
 */
export function localDateIso(timeZone = "America/Mexico_City", now: Date = new Date()): string {
  // "en-CA" formatea como AAAA-MM-DD
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

// --- utilidades internas -------------------------------------
function assertPositive(values: Record<string, number>): void {
  for (const [k, v] of Object.entries(values)) {
    if (!Number.isFinite(v) || v <= 0) throw new Error(`${k} debe ser un número positivo`);
  }
}
