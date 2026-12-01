// ============================================================
// profile-status.ts — ¿El perfil está completo?
// Regla de la Etapa 1 (docs/PROMPTS.md): perfil "completo" =
// sex, birthdate y height_cm NO nulos. Si no, va a /onboarding.
// Lógica pura (sin React ni red) para poder probarla con Vitest.
// ============================================================
import type { Tables } from "../../lib/database.types";

/** Solo las columnas que decide la regla (tomadas del tipo generado de `profiles`). */
export type ProfileCompletenessFields = Pick<Tables<"profiles">, "sex" | "birthdate" | "height_cm">;

/**
 * `null` = el usuario aún no tiene fila en `profiles` (recién registrado):
 * eso también cuenta como incompleto.
 */
export function isProfileComplete(profile: ProfileCompletenessFields | null | undefined): boolean {
  if (!profile) return false;
  return profile.sex !== null && profile.birthdate !== null && profile.height_cm !== null;
}
