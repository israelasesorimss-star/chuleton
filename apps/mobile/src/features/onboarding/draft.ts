// ============================================================
// draft.ts — Borrador del onboarding (estado local con Zustand)
// ------------------------------------------------------------
// Vive SOLO en memoria: no se guarda en el teléfono porque incluye
// datos de salud (CLAUDE.md §5.1). Se envía completo al final a la
// Edge Function onboarding-complete y luego se borra.
// Los campos numéricos se guardan como texto (lo que el usuario
// teclea) y se convierten/validan en validation.ts.
// ============================================================
import { create } from "zustand";
import type { ActivityLevel, Goal, ParqKey } from "@chuleton/core";
import type { Enums } from "../../lib/database.types";

export interface OnboardingDraft {
  // 1. Objetivo
  goal: Goal | null;
  displayName: string;
  // Consentimientos (antes de cualquier dato de salud)
  consents: { privacidad: boolean; terminos: boolean; datos_salud: boolean; marketing: boolean };
  // 2. Datos corporales
  sex: Enums<"sex_t"> | null;
  birthDay: string;
  birthMonth: string;
  birthYear: string;
  heightCm: string;
  weightKg: string;
  waistCm: string;
  bodyFatPct: string; // opcional
  // 3. PAR-Q+ (7 preguntas; undefined = sin contestar)
  parq: Partial<Record<ParqKey, boolean>>;
  // 4. Historial de salud
  condition: string;
  medication: string;
  usesGlp1: boolean | null;
  familyHistory: string; // → lifestyle_profiles.family_history
  // 5. Actividad
  activity: ActivityLevel | null;
  level: Enums<"level_t"> | null;
  sports: string; // → lifestyle_profiles
  dailySteps: string; // → lifestyle_profiles.usual_daily_steps
  workType: string; // → lifestyle_profiles
  // 6. Alimentación → lifestyle_profiles (migración 0003)
  mealTimes: string;
  whoCooks: string;
  restrictions: string;
  budget: string;
  // 7. Estilo de vida → lifestyle_profiles (migración 0003)
  sleepHours: string;
  stress1to10: string;
  devices: string[];
}

export const EMPTY_DRAFT: OnboardingDraft = {
  goal: null,
  displayName: "",
  consents: { privacidad: false, terminos: false, datos_salud: false, marketing: false },
  sex: null,
  birthDay: "",
  birthMonth: "",
  birthYear: "",
  heightCm: "",
  weightKg: "",
  waistCm: "",
  bodyFatPct: "",
  parq: {},
  condition: "",
  medication: "",
  usesGlp1: null,
  familyHistory: "",
  activity: null,
  level: null,
  sports: "",
  dailySteps: "",
  workType: "",
  mealTimes: "",
  whoCooks: "",
  restrictions: "",
  budget: "",
  sleepHours: "",
  stress1to10: "",
  devices: [],
};

interface DraftState {
  draft: OnboardingDraft;
  /** Actualiza solo los campos que se pasan. */
  patch: (changes: Partial<OnboardingDraft>) => void;
  reset: () => void;
}

export const useDraftStore = create<DraftState>((set) => ({
  draft: EMPTY_DRAFT,
  patch: (changes) => set((s) => ({ draft: { ...s.draft, ...changes } })),
  reset: () => set({ draft: EMPTY_DRAFT }),
}));

// Selectores (uno por valor para no provocar renders de más)
export const useDraft = () => useDraftStore((s) => s.draft);
export const usePatchDraft = () => useDraftStore((s) => s.patch);
