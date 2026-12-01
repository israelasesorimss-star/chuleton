// ============================================================
// validation.ts — Reglas de cada paso del onboarding (lógica pura)
// ------------------------------------------------------------
// Los rangos numéricos copian los CHECK de supabase/migrations/0001_init.sql:
// si la app deja pasar un valor, la base también lo acepta.
// No hay fórmulas de salud aquí: la edad sale de ageFromBirthdate (core).
// ============================================================
import { ageFromBirthdate, PARQ_GENERAL } from "@chuleton/core";
import type { OnboardingDraft } from "./draft";

// Orden de los pasos. Los consentimientos van PRIMERO (D-22, decisión del dueño):
// antes de pedir cualquier dato, y en particular los de salud (peso y cintura ya lo son).
export const STEPS = [
  "consentimientos",
  "objetivo",
  "datos_corporales",
  "parq",
  "historial_salud",
  "actividad",
  "alimentacion",
  "estilo_vida",
] as const;
export type StepId = (typeof STEPS)[number];

/** [mínimo, máximo] inclusivos. Fuente: CHECK de la migración (salvo donde se indica). */
export const RANGES = {
  heightCm: [100, 250], // profiles.height_cm
  weightKg: [30, 350], // body_measurements.weight_kg
  waistCm: [40, 250], // body_measurements.waist_cm
  // body_measurements.body_fat_pct permite 2–70, pero bmrKatch (core) exige < 70: tope 69.9
  bodyFatPct: [2, 69.9],
  // Edad permitida (D-23, decisión del dueño). 16–17 años requieren consentimiento de
  // padre, madre o tutor: [TEXTO LEGAL PENDIENTE] y fórmulas para adolescentes [VALIDAR NUTRIÓLOGO]
  ageYears: [16, 100],
  sleepHours: [0, 24],
  stress1to10: [1, 10],
  dailySteps: [0, 100000],
} as const;

export type FieldErrors = Partial<Record<keyof OnboardingDraft | "birthdate", string>>;

/** Convierte lo tecleado a número. Acepta coma decimal ("95,5"). Vacío o basura → null. */
export function parseDecimal(text: string): number | null {
  const clean = text.trim().replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(clean)) return null;
  return Number(clean);
}

/** Fecha de nacimiento como "AAAA-MM-DD", o null si no es una fecha real (ej. 31 de febrero). */
export function birthdateIso(d: Pick<OnboardingDraft, "birthDay" | "birthMonth" | "birthYear">): string | null {
  const day = Number(d.birthDay), month = Number(d.birthMonth), year = Number(d.birthYear);
  if (![day, month, year].every(Number.isInteger) || year < 1900) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  // Si JavaScript "corrigió" la fecha (31/02 → 03/03), no era real
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return date.toISOString().slice(0, 10);
}

function checkRange(text: string, [min, max]: readonly [number, number], label: string, unit: string): string | undefined {
  const n = parseDecimal(text);
  if (n === null) return `Escribe tu ${label} en ${unit}.`;
  if (n < min || n > max) return `Tu ${label} debe estar entre ${min} y ${max} ${unit}.`;
  return undefined;
}

function optionalRange(text: string, [min, max]: readonly [number, number], message: string, integer = false): string | undefined {
  if (text.trim() === "") return undefined; // opcional
  const n = parseDecimal(text);
  if (n === null || n < min || n > max || (integer && !Number.isInteger(n))) return message;
  return undefined;
}

/** Errores del paso (objeto vacío = se puede continuar). `today` se inyecta para poder probar. */
export function validateStep(step: StepId, d: OnboardingDraft, today: Date = new Date()): FieldErrors {
  const e: FieldErrors = {};
  switch (step) {
    case "objetivo":
      if (!d.goal) e.goal = "Elige tu objetivo.";
      break;

    case "consentimientos":
      if (!d.consents.privacidad) e.consents = "Necesitas aceptar el aviso de privacidad para continuar.";
      else if (!d.consents.terminos) e.consents = "Necesitas aceptar los términos para continuar.";
      else if (!d.consents.datos_salud) e.consents = "Necesitas autorizar el uso de tus datos de salud para calcular tu plan.";
      break;

    case "datos_corporales": {
      if (!d.sex) e.sex = "Elige una opción.";
      const iso = birthdateIso(d);
      if (!iso) e.birthdate = "Escribe una fecha de nacimiento válida.";
      else {
        const age = ageFromBirthdate(iso, today);
        const [min, max] = RANGES.ageYears;
        if (age < min || age > max) e.birthdate = `La edad debe estar entre ${min} y ${max} años.`;
      }
      e.heightCm = checkRange(d.heightCm, RANGES.heightCm, "estatura", "cm");
      e.weightKg = checkRange(d.weightKg, RANGES.weightKg, "peso", "kg");
      e.waistCm = checkRange(d.waistCm, RANGES.waistCm, "cintura", "cm");
      e.bodyFatPct = optionalRange(d.bodyFatPct, RANGES.bodyFatPct, `El % de grasa debe estar entre ${RANGES.bodyFatPct[0]} y ${RANGES.bodyFatPct[1]}.`);
      break;
    }

    case "parq":
      if (PARQ_GENERAL.some((k) => d.parq[k] === undefined)) e.parq = "Contesta las 7 preguntas.";
      break;

    case "historial_salud":
      if (d.usesGlp1 === null) e.usesGlp1 = "Contesta si usas un medicamento GLP-1.";
      break;

    case "actividad":
      if (!d.activity) e.activity = "Elige tu nivel de actividad.";
      if (!d.level) e.level = "Elige tu experiencia entrenando.";
      e.dailySteps = optionalRange(d.dailySteps, RANGES.dailySteps, "Escribe tus pasos como número entero.", true);
      break;

    case "alimentacion":
      break; // todo opcional

    case "estilo_vida":
      e.sleepHours = optionalRange(d.sleepHours, RANGES.sleepHours, "Las horas de sueño van de 0 a 24.");
      e.stress1to10 = optionalRange(d.stress1to10, RANGES.stress1to10, "El estrés va de 1 a 10 (entero).", true);
      break;
  }
  // Quitar las llaves sin error para que "vacío" signifique "válido"
  for (const k of Object.keys(e) as (keyof FieldErrors)[]) if (!e[k]) delete e[k];
  return e;
}

/** Mayoría de edad en México: debajo de esto se muestra el aviso de consentimiento del tutor. */
export const ADULT_AGE = 18;

/** Edad a partir del borrador, o null si la fecha aún no es válida. */
export function draftAge(d: Pick<OnboardingDraft, "birthDay" | "birthMonth" | "birthYear">, today: Date = new Date()): number | null {
  const iso = birthdateIso(d);
  return iso ? ageFromBirthdate(iso, today) : null;
}

export const isStepValid = (step: StepId, d: OnboardingDraft, today?: Date) =>
  Object.keys(validateStep(step, d, today)).length === 0;
