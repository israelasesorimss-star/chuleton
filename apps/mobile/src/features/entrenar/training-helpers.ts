// ============================================================
// training-helpers.ts — Lógica pura de Entrenar (sin red ni React)
// Las CIFRAS (1RM, carga sugerida, avisos) salen de packages/core;
// aquí solo: agrupar historial, validar lo tecleado y textos.
// ============================================================
import type { LoggedSet } from "@chuleton/core";
import { parseDecimal } from "../../lib/numbers";

export const WEEKDAY_LABEL = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"]; // weekday 1–7

/** program_sessions.weekday: 1 = lunes … 7 = domingo. */
export function weekdayOf(isoDate: string): number {
  return ((new Date(`${isoDate}T00:00:00Z`).getUTCDay() + 6) % 7) + 1;
}

export interface HistorySet extends LoggedSet {
  workoutId: string;
  exerciseId: string;
}

/**
 * Series de la ÚLTIMA sesión en que se hizo cada ejercicio.
 * `workoutOrder` = ids de sesiones de la más reciente a la más vieja.
 */
export function lastSessionByExercise(sets: HistorySet[], workoutOrder: string[]): Map<string, LoggedSet[]> {
  const rank = new Map(workoutOrder.map((id, i) => [id, i]));
  const best = new Map<string, { rank: number; sets: LoggedSet[] }>();
  for (const s of sets) {
    const r = rank.get(s.workoutId);
    if (r === undefined) continue;
    const cur = best.get(s.exerciseId);
    if (!cur || r < cur.rank) best.set(s.exerciseId, { rank: r, sets: [{ weightKg: s.weightKg, reps: s.reps }] });
    else if (r === cur.rank) cur.sets.push({ weightKg: s.weightKg, reps: s.reps });
  }
  return new Map([...best].map(([k, v]) => [k, v.sets]));
}

/** "26 kg × 10" de la mejor serie (más peso) de la última sesión; null sin historial. */
export function lastTimeLabel(sets: LoggedSet[] | undefined): string | null {
  if (!sets?.length) return null;
  const top = [...sets].sort((a, b) => (b.weightKg ?? 0) - (a.weightKg ?? 0) || (b.reps ?? 0) - (a.reps ?? 0))[0];
  if (top.weightKg && top.reps) return `${top.weightKg.toLocaleString("es-MX")} kg × ${top.reps}`;
  if (top.reps) return `${top.reps} reps`;
  return null;
}

/** Rango "8–10 reps" o "10 reps" si min = max. */
export const repsLabel = (min: number, max: number) => (min === max ? `${min} reps` : `${min}–${max} reps`);

/** "1:30" a partir de segundos. */
export function clock(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export type SetInput = { weightKg: number | null; reps: number; rpe: number | null };

/**
 * Valida una serie. Rangos de la base: weight_kg numeric(6,2), rpe numeric(3,1).
 * kg vacío = peso corporal (válido). Reps obligatorias (entero ≥ 1). RPE 1–10 opcional.
 */
export function validateSet(kgText: string, repsText: string, rpeText: string): { value?: SetInput; error?: string } {
  const reps = parseDecimal(repsText);
  if (reps === null || !Number.isInteger(reps) || reps < 1 || reps > 999) return { error: "Escribe las repeticiones (número entero)." };
  let weightKg: number | null = null;
  if (kgText.trim() !== "") {
    weightKg = parseDecimal(kgText);
    if (weightKg === null || weightKg < 0 || weightKg >= 10000) return { error: "Escribe un peso válido en kg (o déjalo vacío si es peso corporal)." };
    if (weightKg === 0) weightKg = null;
  }
  let rpe: number | null = null;
  if (rpeText.trim() !== "") {
    rpe = parseDecimal(rpeText);
    if (rpe === null || rpe < 1 || rpe > 10) return { error: "El RPE va de 1 a 10." };
  }
  return { value: { weightKg, reps, rpe } };
}

export type SquashInput = { durationMin: number; rpe: number | null; avgHr: number | null; maxHr: number | null };

/** Valida el registro del partido. Duración obligatoria; lo demás opcional. */
export function validateSquash(f: { duration: string; rpe: string; avgHr: string; maxHr: string }): { value?: SquashInput; error?: string } {
  const durationMin = parseDecimal(f.duration);
  if (durationMin === null || !Number.isInteger(durationMin) || durationMin < 1 || durationMin > 600) {
    return { error: "Escribe la duración en minutos (número entero)." };
  }
  const optInt = (t: string, min: number, max: number) => {
    if (t.trim() === "") return { ok: true as const, v: null };
    const n = parseDecimal(t);
    return n !== null && Number.isInteger(n) && n >= min && n <= max ? { ok: true as const, v: n } : { ok: false as const, v: null };
  };
  const avg = optInt(f.avgHr, 30, 250);
  const max = optInt(f.maxHr, 30, 250);
  if (!avg.ok || !max.ok) return { error: "La frecuencia cardiaca va de 30 a 250 lpm." };
  let rpe: number | null = null;
  if (f.rpe.trim() !== "") {
    rpe = parseDecimal(f.rpe);
    if (rpe === null || rpe < 1 || rpe > 10) return { error: "El RPE va de 1 a 10." };
  }
  return { value: { durationMin, rpe, avgHr: avg.v, maxHr: max.v } };
}
