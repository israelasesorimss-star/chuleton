// ============================================================
// labels.ts — Textos de interfaz del onboarding (español de México).
// Las CLAVES vienen del esquema y de packages/core; aquí solo se
// traducen a texto para mostrar. No hay cifras ni reglas aquí.
// ============================================================
import type { ActivityLevel, Goal, ParqKey, WhtrCategory } from "@chuleton/core";
import type { Enums } from "../../lib/database.types";

export const GOAL_LABEL: Record<Goal, { title: string; detail: string }> = {
  perder_grasa: { title: "Perder grasa", detail: "Bajar de peso cuidando tu músculo." },
  recomposicion: { title: "Recomposición", detail: "Perder grasa y ganar músculo al mismo tiempo." },
  ganar_musculo: { title: "Ganar músculo", detail: "Subir de fuerza y masa muscular." },
  mantener: { title: "Mantener", detail: "Sostener tu peso y mejorar hábitos." },
};

// Descripciones tomadas de los comentarios de ACTIVITY_FACTORS (packages/core/src/energy.ts)
export const ACTIVITY_LABEL: Record<ActivityLevel, { title: string; detail: string }> = {
  sedentario: { title: "Sedentario", detail: "Trabajo de escritorio, casi sin ejercicio." },
  ligero: { title: "Ligero", detail: "1 a 3 sesiones por semana." },
  moderado: { title: "Moderado", detail: "3 a 5 sesiones por semana." },
  alto: { title: "Alto", detail: "6 a 7 sesiones por semana." },
  muy_alto: { title: "Muy alto", detail: "Doble sesión o trabajo físico pesado." },
};

export const LEVEL_LABEL: Record<Enums<"level_t">, string> = {
  principiante: "Principiante",
  intermedio: "Intermedio",
  avanzado: "Avanzado",
};

export const SEX_LABEL: Record<Enums<"sex_t">, string> = { male: "Hombre", female: "Mujer" };

// Paráfrasis de las 7 preguntas generales (comentarios de PARQ_GENERAL en core/health.ts).
// El texto OFICIAL del PAR-Q+ requiere licencia (README → Antes de producción).
export const PARQ_QUESTION: Record<ParqKey, string> = {
  heart_condition_or_high_bp: "¿Un médico te ha dicho que tienes una condición cardiaca o presión alta?",
  chest_pain: "¿Sientes dolor de pecho en reposo, en tu actividad diaria o al hacer ejercicio?",
  dizziness_or_fainting: "¿En los últimos 12 meses has perdido el equilibrio por mareo o has perdido el conocimiento?",
  other_chronic_condition: "¿Te han diagnosticado otra condición crónica?",
  chronic_medication: "¿Tomas medicamentos para una condición crónica?",
  bone_joint_problem: "¿Tienes un problema de huesos o articulaciones que empeora con la actividad física?",
  supervised_activity_advised: "¿Tu médico te indicó hacer actividad física solo con supervisión médica?",
};
export const PARQ_LICENSE_NOTE = "[TEXTO OFICIAL PAR-Q+ PENDIENTE DE LICENCIA]";

export const WHTR_LABEL: Record<WhtrCategory, string> = {
  bajo: "Bajo",
  saludable: "Saludable",
  riesgo_aumentado: "Riesgo aumentado",
  riesgo_alto: "Riesgo alto",
};

/** Versión de los textos aceptados. La define el abogado junto con los textos finales. */
export const CONSENT_VERSION = "pendiente-legal-v0";
