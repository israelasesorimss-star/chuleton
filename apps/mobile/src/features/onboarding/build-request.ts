// ============================================================
// build-request.ts — Convierte el borrador en el cuerpo que espera
// la Edge Function onboarding-complete.
// CONTRATO: debe coincidir con `OnboardingBody` en
// supabase/functions/onboarding-complete/index.ts. Si cambias uno,
// cambia el otro (lo cubre build-request.test.ts).
// Las respuestas de los bloques 4–7 sin columna propia viajan en
// `lifestyle` → tabla lifestyle_profiles (migración 0003).
// ============================================================
import type { ActivityLevel, Goal, ParqAnswers } from "@chuleton/core";
import { PARQ_GENERAL } from "@chuleton/core";
import type { Enums, TablesInsert } from "../../lib/database.types";
import type { OnboardingDraft } from "./draft";
import { CONSENT_VERSION } from "./labels";
import { birthdateIso, parseDecimal, STEPS, isStepValid } from "./validation";

export interface OnboardingRequest {
  consents: { privacidad: boolean; datos_salud: boolean; terminos: boolean; marketing?: boolean; version: string };
  profile: {
    display_name: string | null;
    sex: Enums<"sex_t">;
    birthdate: string;
    height_cm: number;
    goal: Goal;
    level: Enums<"level_t">;
  };
  body: { weight_kg: number; waist_cm?: number; body_fat_pct?: number };
  parq: ParqAnswers;
  activity: ActivityLevel;
  conditions?: { condition?: string; medication?: string; uses_glp1?: boolean }[];
  /** Columnas de lifestyle_profiles (tipo GENERADO); user_id lo pone el servidor. */
  lifestyle: Omit<TablesInsert<"lifestyle_profiles">, "user_id" | "created_at" | "updated_at">;
}

/** Texto opcional: vacío → null (así la base guarda "sin respuesta" y no un texto vacío). */
const textOrNull = (t: string) => t.trim() || null;

/**
 * Devuelve el cuerpo listo para enviar, o null si algún paso no es válido
 * (doble candado: la pantalla ya no deja avanzar con errores).
 */
export function buildRequest(d: OnboardingDraft, today?: Date): OnboardingRequest | null {
  if (!STEPS.every((s) => isStepValid(s, d, today))) return null;

  const bodyFat = parseDecimal(d.bodyFatPct);
  const condition = d.condition.trim();
  const medication = d.medication.trim();
  // Solo se crea una fila de condiciones si hay algo que guardar
  const hasHealthInfo = condition !== "" || medication !== "" || d.usesGlp1 === true;

  return {
    consents: {
      privacidad: d.consents.privacidad,
      terminos: d.consents.terminos,
      datos_salud: d.consents.datos_salud,
      marketing: d.consents.marketing,
      version: CONSENT_VERSION,
    },
    profile: {
      display_name: d.displayName.trim() || null,
      sex: d.sex!,
      birthdate: birthdateIso(d)!,
      height_cm: parseDecimal(d.heightCm)!,
      goal: d.goal!,
      level: d.level!,
    },
    body: {
      weight_kg: parseDecimal(d.weightKg)!,
      waist_cm: parseDecimal(d.waistCm)!,
      ...(bodyFat !== null ? { body_fat_pct: bodyFat } : {}),
    },
    // Las 7 claves, siempre booleanas (validation ya exigió que estén todas)
    parq: Object.fromEntries(PARQ_GENERAL.map((k) => [k, d.parq[k] === true])) as ParqAnswers,
    activity: d.activity!,
    conditions: hasHealthInfo
      ? [{ condition: condition || undefined, medication: medication || undefined, uses_glp1: d.usesGlp1 === true }]
      : [],
    lifestyle: {
      family_history: textOrNull(d.familyHistory),
      sports: textOrNull(d.sports),
      usual_daily_steps: parseDecimal(d.dailySteps),
      work_type: textOrNull(d.workType),
      meal_times: textOrNull(d.mealTimes),
      who_cooks: textOrNull(d.whoCooks),
      food_restrictions: textOrNull(d.restrictions),
      food_budget_note: textOrNull(d.budget),
      sleep_hours: parseDecimal(d.sleepHours),
      stress_1_10: parseDecimal(d.stress1to10),
      devices: d.devices,
    },
  };
}
