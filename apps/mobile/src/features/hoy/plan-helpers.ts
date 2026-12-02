// ============================================================
// plan-helpers.ts — Lógica pura de la pantalla Hoy (sin red ni React)
// ------------------------------------------------------------
// No hay cifras de nutrición aquí (esas viven en packages/core):
// solo fechas, horarios y textos para mostrar.
// ============================================================
import type { Enums } from "../../lib/database.types";
import { parseDecimal } from "../../lib/numbers";

export type Meal = Enums<"meal_t">;

export const MEAL_LABEL: Record<Meal, string> = {
  desayuno: "Desayuno",
  comida: "Comida",
  cena: "Cena",
  colacion: "Colación",
};

/** "13:30:00" → 810 minutos desde medianoche. */
export function timeToMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + (m || 0);
}

/** "13:30:00" → "13:30". */
export const shortTime = (time: string) => time.slice(0, 5);

/** Hora actual en minutos, en la zona del usuario (no la del servidor). */
export function nowMinutes(timeZone: string, now: Date = new Date()): number {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit", hour12: false }).format(now);
  return timeToMinutes(parts);
}

/** Suma días a una fecha "AAAA-MM-DD" (sin zonas horarias de por medio). */
export function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Día de la semana con lunes = 0 … domingo = 6 (la semana del plan empieza en lunes). */
export function weekdayIndex(iso: string): number {
  return (new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7;
}

/** Lunes de la semana de una fecha "AAAA-MM-DD". */
export const mondayOf = (iso: string) => addDays(iso, -weekdayIndex(iso));

export interface SlotLike {
  meal: Meal;
  at_time: string | null;
}

/**
 * La comida "en curso": el último horario que ya empezó hoy.
 * Antes del primer horario → el primero del día. Horarios sin hora van al final.
 */
export function pickCurrentSlot<T extends SlotLike>(slots: T[], minutesNow: number): T | null {
  if (slots.length === 0) return null;
  const timed = slots.filter((s) => s.at_time !== null).sort((a, b) => timeToMinutes(a.at_time!) - timeToMinutes(b.at_time!));
  if (timed.length === 0) return slots[0];
  const started = timed.filter((s) => timeToMinutes(s.at_time!) <= minutesNow);
  return started.length > 0 ? started[started.length - 1] : timed[0];
}

/** Regla del día: el plan trae hasta 7 reglas (una por día); si trae menos, se repiten. */
export function ruleOfTheDay(rules: string[], isoDate: string): string | null {
  if (rules.length === 0) return null;
  return rules[weekdayIndex(isoDate) % rules.length];
}

/** Etiqueta de receta para mostrar: "sin_chile" → "Sin chile". */
export function tagLabel(tag: string): string {
  const text = tag.replace(/_/g, " ").trim();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Resumen de ingredientes para la tarjeta: "200 g Bistec de res magro, 150 g Nopal asado". */
export function ingredientSummary(items: { grams: number; name: string }[]): string {
  return items.map((i) => `${formatGrams(i.grams)} g ${i.name}`).join(", ");
}

const formatGrams = (g: number) => (Number.isInteger(g) ? String(g) : g.toFixed(1));

/**
 * Porciones del usuario en un plan de hogar: scale_by_user = {"<user_id>": 1.25}.
 * Sin dato para el usuario (o plan personal) → 1 porción.
 */
export function servingsFor(scaleByUser: unknown, userId: string): number {
  if (scaleByUser && typeof scaleByUser === "object" && !Array.isArray(scaleByUser)) {
    const v = (scaleByUser as Record<string, unknown>)[userId];
    if (typeof v === "number" && v > 0) return v;
  }
  return 1;
}

/** Porciones tecleadas. food_logs.servings es numeric(5,2): más de 0 y menos de 1,000. */
export function validServings(text: string): number | null {
  const n = parseDecimal(text);
  return n !== null && n > 0 && n < 1000 ? n : null;
}
