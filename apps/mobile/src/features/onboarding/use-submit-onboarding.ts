// ============================================================
// use-submit-onboarding.ts — Envía el borrador a onboarding-complete.
// El servidor guarda todo y calcula metas con packages/core; la app
// solo MUESTRA lo que regresa (nunca recalcula). CLAUDE.md §5.2.
// ============================================================
import { useMutation } from "@tanstack/react-query";
import { FunctionsFetchError, FunctionsHttpError } from "@supabase/supabase-js";
import type { ParqOutcome, Targets } from "@chuleton/core";
import { supabase } from "../../lib/supabase";
import type { OnboardingRequest } from "./build-request";

/** Respuesta de la función (contrato con supabase/functions/onboarding-complete). */
export interface OnboardingResponse {
  parq: ParqOutcome;
  targets: Targets;
}

/** Error con el estado de pantalla que corresponde. */
export class SubmitError extends Error {
  constructor(public kind: "offline" | "error", message: string) {
    super(message);
  }
}

export function useSubmitOnboarding() {
  return useMutation({
    mutationFn: async (body: OnboardingRequest): Promise<OnboardingResponse> => {
      const { data, error } = await supabase.functions.invoke<OnboardingResponse>("onboarding-complete", { body });
      if (error) throw await toSubmitError(error);
      if (!data?.targets || !data?.parq) throw new SubmitError("error", "El servidor no devolvió tu plan. Intenta de nuevo.");
      return data;
    },
  });
}

async function toSubmitError(error: unknown): Promise<SubmitError> {
  if (error instanceof FunctionsFetchError) {
    return new SubmitError("offline", "Sin conexión. Tus respuestas siguen aquí: revisa tu internet e intenta de nuevo.");
  }
  if (error instanceof FunctionsHttpError) {
    // La función responde { error: "mensaje en español" } en los 4xx/5xx que controla
    const body = await (error.context as Response).json().catch(() => null);
    if (body && typeof body.error === "string") return new SubmitError("error", body.error);
  }
  return new SubmitError("error", "No pudimos guardar tu plan. Intenta de nuevo.");
}
