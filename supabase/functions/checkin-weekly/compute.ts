// ============================================================
// compute.ts — Cálculo PURO del check-in semanal (sin red ni base)
// ------------------------------------------------------------
// Separado de index.ts para poder probarlo con `deno test`.
// Todas las cifras salen de packages/core (CLAUDE.md §5.2):
//   peso tendencial (trendWeight), TMB (Katch si hay % grasa, si no
//   Mifflin — igual que el onboarding, D-05) y weeklyAdjustment.
// Devuelve la PROPUESTA; quien llama la guarda en weekly_checkins.
// ============================================================
import {
  ageFromBirthdate, bmrKatch, bmrMifflin, trendWeight, weeklyAdjustment,
  type Goal, type Sex, type Targets, type WeeklyResult,
} from "../../../packages/core/src/index.ts";

export interface CheckinInput {
  /** Hoy en la zona del usuario ("AAAA-MM-DD"). */
  today: string;
  profile: { sex: Sex | null; birthdate: string | null; height_cm: number | null; goal: Goal | null };
  /** Medidas de los últimos 14 días (cualquier orden). */
  measurements: { measured_on: string; weight_kg: number | null; waist_cm: number | null; body_fat_pct: number | null }[];
  /** Meta vigente. */
  target: { kcal: number; protein_g: number; carbs_g: number; fat_g: number };
  /** Días distintos con comida registrada (cualquier fecha; se filtra la semana anterior). */
  loggedDays: string[];
}

export type CheckinOutput =
  | { skipped: string }
  | {
      weekStart: string;
      trendWeightKg: number;
      waistCm: number | null;
      adherencePct: number;
      result: WeeklyResult;
      /** null si no hay cambio de calorías. */
      proposed: Targets | null;
    };

const DAY = 864e5;
export const addDays = (iso: string, days: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10);
/** Lunes de la semana de `iso` (la semana del check-in empieza en lunes). */
export const mondayOf = (iso: string) => addDays(iso, -((new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7));

export function computeCheckin(input: CheckinInput): CheckinOutput {
  const { profile, target } = input;
  if (!profile.sex || !profile.birthdate || !profile.height_cm || !profile.goal) return { skipped: "perfil incompleto" };

  const weekStart = mondayOf(input.today);
  const weekAgo = addDays(weekStart, -7);
  const sorted = [...input.measurements].sort((a, b) => a.measured_on.localeCompare(b.measured_on));
  const weights = sorted.filter((m) => m.weight_kg !== null).map((m) => ({ date: m.measured_on, kg: Number(m.weight_kg) }));
  // Mínimo 4 pesajes en 14 días para que la tendencia signifique algo
  if (weights.length < 4) return { skipped: "datos insuficientes" };

  // 1) Peso tendencial y su cambio en la última semana
  const trend = trendWeight(weights);
  const last = trend[trend.length - 1];
  const ref = trend.find((t) => t.date >= weekAgo) ?? trend[0];

  // 2) Cintura: cambio entre la primera y la última medida del periodo
  const waists = sorted.filter((m) => m.waist_cm !== null).map((m) => Number(m.waist_cm));
  const waistChange = waists.length >= 2 ? waists[waists.length - 1] - waists[0] : undefined;

  // 3) Adherencia = días con comida registrada en los 7 días ANTERIORES al lunes
  const days = new Set(input.loggedDays.filter((d) => d >= weekAgo && d < weekStart));
  const adherencePct = Math.round((days.size / 7) * 100);

  // 4) TMB con la MISMA regla que el onboarding (D-05): Katch si hay % de grasa reciente
  const lastFat = [...sorted].reverse().find((m) => m.body_fat_pct !== null)?.body_fat_pct ?? null;
  const age = ageFromBirthdate(profile.birthdate, new Date(`${input.today}T12:00:00Z`));
  const bmr = lastFat !== null
    ? bmrKatch(last.kg, Number(lastFat))
    : bmrMifflin(profile.sex, last.kg, Number(profile.height_cm), age);

  const result = weeklyAdjustment({
    current: { kcal: target.kcal, proteinG: target.protein_g, fatG: target.fat_g, carbsG: target.carbs_g, reason: "" },
    bmr,
    weeklyTrendChangeKg: last.kg - ref.kg,
    weeklyWaistChangeCm: waistChange,
    adherencePct,
    weightKg: last.kg,
    goal: profile.goal,
  });

  return {
    weekStart,
    trendWeightKg: last.kg,
    waistCm: waists.length ? waists[waists.length - 1] : null,
    adherencePct,
    result,
    proposed: result.changeKcal !== 0 ? result.next : null,
  };
}
