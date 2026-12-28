// ============================================================
// health-map.ts — Convierte lo leído del teléfono en "días" para
// sync_health (migración 0011). Lógica PURA (sin librerías nativas):
// así se prueba con Vitest y es igual en iPhone y Android.
//
// Reglas (D-40):
//  - El día se calcula en la zona horaria DEL TELÉFONO (donde está el reloj).
//  - Pasos: el total del día que ya da la plataforma (ella quita duplicados
//    entre teléfono y reloj).
//  - Sueño: los tramos "dormido" se UNEN (si teléfono y reloj registran la
//    misma noche no se cuenta doble) y cada bloque cuenta en el día en que
//    TERMINA (la noche del lunes al martes es sueño del martes).
//  - FC en reposo, HRV, VO2máx y peso: el ÚLTIMO valor de cada día.
//  - HRV: iPhone da SDNN y Android RMSSD; se guarda tal cual (source dice cuál).
// Aquí no se calcula ninguna cifra de salud: solo se ordenan datos.
// ============================================================
import { localDateIso } from "@chuleton/core";

export interface Interval { start: Date; end: Date }
export interface Sample { at: Date; value: number }

/** Lo que entrega cada plataforma (adaptadores health-ios / health-android). */
export interface RawHealth {
  stepsByDay: Record<string, number>; // "AAAA-MM-DD" → pasos
  sleep: Interval[];                  // solo tramos dormido
  restingHr: Sample[];
  hrv: Sample[];
  vo2max: Sample[];
  weightKg: Sample[];
}

/** Un día para sync_health: solo trae las llaves que tienen dato.
 *  (type y no interface: así es asignable al tipo Json del RPC) */
export type HealthDay = {
  day: string;
  steps?: number;
  sleep_min?: number;
  resting_hr?: number;
  hrv_ms?: number;
  vo2max?: number;
  weight_kg?: number;
};

/** Zona horaria del teléfono (Hermes trae Intl). */
export function deviceTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "America/Mexico_City";
}

/** Une tramos que se enciman o se tocan. */
export function mergeIntervals(list: Interval[]): Interval[] {
  const sorted = list.filter((i) => i.end > i.start).sort((a, b) => a.start.getTime() - b.start.getTime());
  const out: Interval[] = [];
  for (const i of sorted) {
    const last = out[out.length - 1];
    if (last && i.start.getTime() <= last.end.getTime()) {
      if (i.end > last.end) last.end = i.end;
    } else {
      out.push({ start: i.start, end: i.end });
    }
  }
  return out;
}

/** Minutos dormidos por día (el día en que termina cada bloque). */
export function sleepMinutesByDay(list: Interval[], timeZone: string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const b of mergeIntervals(list)) {
    const day = localDateIso(timeZone, b.end);
    out[day] = (out[day] ?? 0) + (b.end.getTime() - b.start.getTime()) / 60000;
  }
  for (const d of Object.keys(out)) out[d] = Math.round(out[d]);
  return out;
}

/** Último valor de cada día. */
export function latestByDay(samples: Sample[], timeZone: string): Record<string, number> {
  const best: Record<string, Sample> = {};
  for (const s of samples) {
    if (!Number.isFinite(s.value)) continue;
    const day = localDateIso(timeZone, s.at);
    if (!best[day] || s.at > best[day].at) best[day] = s;
  }
  return Object.fromEntries(Object.entries(best).map(([d, s]) => [d, s.value]));
}

/** Arma los días (de `days`) con lo que haya; los días sin ningún dato se omiten. */
export function buildDays(raw: RawHealth, days: string[], timeZone: string): HealthDay[] {
  const sleep = sleepMinutesByDay(raw.sleep, timeZone);
  const rhr = latestByDay(raw.restingHr, timeZone);
  const hrv = latestByDay(raw.hrv, timeZone);
  const vo2 = latestByDay(raw.vo2max, timeZone);
  const kg = latestByDay(raw.weightKg, timeZone);
  const out: HealthDay[] = [];
  for (const day of days) {
    const d: HealthDay = { day };
    // Pasos en 0 cuentan solo si la plataforma los reportó (no se inventa un 0)
    if (raw.stepsByDay[day] !== undefined && Number.isFinite(raw.stepsByDay[day])) d.steps = Math.round(raw.stepsByDay[day]);
    if (sleep[day] !== undefined && sleep[day] > 0) d.sleep_min = sleep[day];
    if (rhr[day] !== undefined) d.resting_hr = Math.round(rhr[day]);
    if (hrv[day] !== undefined) d.hrv_ms = Math.round(hrv[day] * 10) / 10;
    if (vo2[day] !== undefined) d.vo2max = Math.round(vo2[day] * 10) / 10;
    if (kg[day] !== undefined) d.weight_kg = Math.round(kg[day] * 100) / 100;
    if (Object.keys(d).length > 1) out.push(d);
  }
  return out;
}

/** Los últimos `n` días (de hoy hacia atrás) en la zona del teléfono. */
export function lastDays(n: number, timeZone: string, now: Date = new Date()): string[] {
  const today = localDateIso(timeZone, now);
  const base = new Date(`${today}T00:00:00Z`);
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(base);
    d.setUTCDate(d.getUTCDate() - (n - 1 - i));
    return d.toISOString().slice(0, 10);
  });
}

/** Medianoche LOCAL del teléfono de un día "AAAA-MM-DD" (para pedir rangos a la plataforma). */
export function localMidnight(day: string): Date {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d);
}
