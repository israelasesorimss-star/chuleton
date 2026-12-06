// ============================================================
// adaptive.ts — Ajuste semanal con datos reales
// ------------------------------------------------------------
// 1) trendWeight: suaviza el peso diario (agua, sal, digestión)
//    con un promedio móvil exponencial → "peso tendencial".
// 2) adaptiveTdee: con calorías registradas + cambio del peso
//    tendencial calcula cuánto gasta REALMENTE la persona.
// 3) weeklyAdjustment: decide si mover las calorías y cuánto.
// ============================================================

import { kcalFloor, type Targets } from "./targets.ts";

/** ~7,700 kcal equivalen a 1 kg de tejido corporal (aprox.). */
export const KCAL_PER_KG = 7700;

export interface WeightPoint {
  date: string; // "AAAA-MM-DD"
  kg: number;
}

/**
 * Peso tendencial por día. alpha=0.1 da una curva suave
 * (cada día nuevo pesa 10% en el promedio).
 * Los días sin pesaje se rellenan con el último valor tendencial.
 */
export function trendWeight(points: WeightPoint[], alpha = 0.1): WeightPoint[] {
  if (points.length === 0) return [];
  const sorted = [...points].sort((a, b) => a.date.localeCompare(b.date));
  const result: WeightPoint[] = [];
  let trend = sorted[0].kg;
  for (const p of sorted) {
    trend = trend + alpha * (p.kg - trend);
    result.push({ date: p.date, kg: round1(trend) });
  }
  return result;
}

export interface AdaptiveInput {
  /** Calorías promedio registradas por día en el periodo. */
  avgIntakeKcal: number;
  /** Peso tendencial al inicio y al final del periodo. */
  trendStartKg: number;
  trendEndKg: number;
  /** Días del periodo (mínimo 14 para que sea confiable). */
  days: number;
}

/**
 * Gasto real ≈ lo que comiste − (cambio de energía corporal / días).
 * Si bajaste de peso, gastaste más de lo que comiste.
 */
export function adaptiveTdee({ avgIntakeKcal, trendStartKg, trendEndKg, days }: AdaptiveInput): number {
  if (days < 14) throw new Error("Se necesitan al menos 14 días de datos");
  const deltaKg = trendEndKg - trendStartKg;
  const dailyStoredKcal = (deltaKg * KCAL_PER_KG) / days;
  return Math.round(avgIntakeKcal - dailyStoredKcal);
}

export interface WeeklyInput {
  current: Targets;
  bmr: number;
  /** Cambio del peso tendencial en la semana (kg, negativo = bajó). */
  weeklyTrendChangeKg: number;
  /** Cambio de cintura en la semana (cm, negativo = bajó). Opcional. */
  weeklyWaistChangeCm?: number;
  /** % de días con registro y plan cumplido (0–100). */
  adherencePct: number;
  /** Peso actual para calcular el ritmo meta (0.5–1% por semana). */
  weightKg: number;
  goal: "perder_grasa" | "recomposicion" | "ganar_musculo" | "mantener";
}

export interface WeeklyResult {
  next: Targets;
  changeKcal: number;
  reason: string;
}

/** Máximo cambio de calorías en una sola semana. */
export const MAX_WEEKLY_CHANGE = 150;

export function weeklyAdjustment(input: WeeklyInput): WeeklyResult {
  const { current, bmr, weeklyTrendChangeKg, weeklyWaistChangeCm, adherencePct, weightKg, goal } = input;

  // Regla 1: con baja adherencia el dato no es confiable → no mover nada.
  if (adherencePct < 70) {
    return keep(current, "Adherencia menor a 70%: primero cumplir el plan actual, luego ajustamos.");
  }

  // Ritmo meta en kg por semana según objetivo.
  const pct = goal === "perder_grasa" ? -0.0075 : goal === "recomposicion" ? -0.004 : goal === "ganar_musculo" ? 0.0025 : 0;
  const targetChange = weightKg * pct;

  // Regla 2: si la cintura bajó ≥0.5 cm, la recomposición va bien aunque la báscula no se mueva.
  if (goal !== "ganar_musculo" && (weeklyWaistChangeCm ?? 0) <= -0.5 && weeklyTrendChangeKg <= 0) {
    return keep(current, "Tu cintura bajó: vas bien, mantenemos el plan.");
  }

  // Diferencia entre lo que pasó y lo que buscábamos, convertida a kcal/día.
  const gapKg = weeklyTrendChangeKg - targetChange; // + = subiste más / bajaste menos de lo esperado
  const tolerance = Math.max(0.1, Math.abs(targetChange) * 0.25);
  if (Math.abs(gapKg) <= tolerance) {
    return keep(current, "Vas al ritmo esperado; mantenemos calorías.");
  }

  const rawChange = -((gapKg * KCAL_PER_KG) / 7);
  let changeKcal = clamp(Math.round(rawChange / 10) * 10, -MAX_WEEKLY_CHANGE, MAX_WEEKLY_CHANGE);

  // Regla 3: nunca bajar de la TMB ni de MIN_KCAL (D-21).
  const floor = kcalFloor(bmr);
  if (current.kcal + changeKcal < floor) changeKcal = floor - current.kcal;
  if (changeKcal === 0) return keep(current, "Ya estás en el mínimo seguro de calorías; ajustamos con pasos y entrenamiento.");

  // El cambio se aplica a carbohidrato y grasa; la proteína no se toca.
  const kcal = current.kcal + changeKcal;
  const fatG = Math.round((kcal * 0.27) / 9);
  const carbsG = Math.max(0, Math.round((kcal - current.proteinG * 4 - fatG * 9) / 4));
  const direction = changeKcal < 0 ? "Bajamos" : "Subimos";
  const reason = `${direction} ${Math.abs(changeKcal)} kcal/día según tu tendencia de la semana.`;
  return { next: { ...current, kcal, fatG, carbsG, reason }, changeKcal, reason };
}

// --- utilidades internas -------------------------------------
function keep(current: Targets, reason: string): WeeklyResult {
  return { next: { ...current, reason }, changeKcal: 0, reason };
}
function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}
function round1(v: number): number {
  return Math.round(v * 10) / 10;
}
