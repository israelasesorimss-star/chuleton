// ============================================================
// health.ts — Indicadores de salud y tamizaje PAR-Q+
// ------------------------------------------------------------
// - waistToHeight: índice cintura/estatura (riesgo cardiometabólico)
// - parqEvaluate: decide si la persona puede entrenar normal,
//   con precaución o si debe ver a su médico primero.
// La app NO diagnostica: solo clasifica y recomienda valoración.
// ============================================================

export type WhtrCategory = "bajo" | "saludable" | "riesgo_aumentado" | "riesgo_alto";

/** Índice cintura/estatura desde el cual el riesgo se considera aumentado. */
export const WHTR_HEALTHY_MAX = 0.5;

export function waistToHeight(waistCm: number, heightCm: number): { ratio: number; category: WhtrCategory } {
  if (waistCm <= 0 || heightCm <= 0) throw new Error("Medidas inválidas");
  const ratio = Math.round((waistCm / heightCm) * 100) / 100;
  let category: WhtrCategory;
  if (ratio < 0.4) category = "bajo";
  else if (ratio < WHTR_HEALTHY_MAX) category = "saludable";
  else if (ratio < 0.6) category = "riesgo_aumentado";
  else category = "riesgo_alto";
  return { ratio, category };
}

/**
 * Cintura meta: por debajo de esta medida el índice queda en rango saludable
 * (estatura × WHTR_HEALTHY_MAX). Se muestra en el onboarding y en Progreso.
 * Ej.: 178 cm → 89 cm.
 */
export function healthyWaistMaxCm(heightCm: number): number {
  if (heightCm <= 0) throw new Error("Estatura inválida");
  return Math.round(heightCm * WHTR_HEALTHY_MAX * 10) / 10;
}

/** Las 7 preguntas generales del PAR-Q+ (claves internas). */
export const PARQ_GENERAL = [
  "heart_condition_or_high_bp", // condición cardiaca o presión alta diagnosticada
  "chest_pain", // dolor de pecho en reposo, en actividad diaria o en ejercicio
  "dizziness_or_fainting", // mareo o pérdida de conciencia en los últimos 12 meses
  "other_chronic_condition", // otra condición crónica diagnosticada
  "chronic_medication", // medicamentos para condición crónica
  "bone_joint_problem", // problema de hueso/articulación que empeora con actividad
  "supervised_activity_advised", // médico indicó actividad solo supervisada
] as const;

export type ParqKey = (typeof PARQ_GENERAL)[number];
export type ParqAnswers = Record<ParqKey, boolean>;

export type ParqResult = "apto" | "precaucion" | "referir";

export interface ParqOutcome {
  result: ParqResult;
  /** Preguntas que requieren seguimiento en la app. */
  followUps: ParqKey[];
  message: string;
}

/** Síntomas que siempre llevan a recomendar valoración médica antes de intensidad alta. */
const RED_FLAGS: ParqKey[] = ["chest_pain", "dizziness_or_fainting", "supervised_activity_advised"];

export function parqEvaluate(answers: ParqAnswers): ParqOutcome {
  const yes = PARQ_GENERAL.filter((k) => answers[k]);
  if (yes.length === 0) {
    return { result: "apto", followUps: [], message: "Puedes empezar el programa. Repetimos este cuestionario en 12 meses." };
  }
  if (yes.some((k) => RED_FLAGS.includes(k))) {
    return {
      result: "referir",
      followUps: yes,
      message: "Antes de entrenar con intensidad, consulta a tu médico. Mientras, te damos un plan de baja intensidad.",
    };
  }
  return {
    result: "precaucion",
    followUps: yes,
    message: "Contesta unas preguntas de seguimiento para ajustar tu programa con seguridad.",
  };
}

/**
 * Chequeo previo a deporte intenso (ej. squash) para mayores de 40.
 * Si reporta cualquier síntoma, la app recomienda no jugar hoy.
 */
export function preMatchCheck(age: number, symptoms: { chestPain: boolean; unusualBreathlessness: boolean; dizziness: boolean }): {
  ok: boolean;
  message: string;
} {
  const any = symptoms.chestPain || symptoms.unusualBreathlessness || symptoms.dizziness;
  if (any) return { ok: false, message: "Hoy no juegues. Estos síntomas deben revisarse con un médico." };
  if (age >= 40) return { ok: true, message: "Calienta 10 minutos y para si sientes dolor de pecho o falta de aire." };
  return { ok: true, message: "Buen partido. Hidrátate." };
}
