// ============================================================
// use-coach.ts — Datos del chat con el coach IA (Etapa 6)
// ------------------------------------------------------------
// - La app llama SOLO a la Edge Function coach-ai (nunca a la API de
//   Claude directo; la llave vive en el servidor, CLAUDE.md §5.3).
// - Conversación: la más reciente del usuario (ai_conversations, RLS).
// - Propuesta pendiente (proposed_changes): el usuario decide
//     Aplicar  → apply_coach_proposal (SQL; solo receta/ejercicio)
//     Rechazar → se borra la propuesta (proposed_changes = null)
// CONTRATO de la propuesta: igual a `Proposal` en
// supabase/functions/coach-ai/logic.ts.
// ============================================================
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FunctionsFetchError, FunctionsHttpError } from "@supabase/supabase-js";
import { supabase } from "../../lib/supabase";
import { isNetworkError } from "../../lib/network";
import { useSessionValue } from "../auth/use-session";
import { todayKey } from "../hoy/use-today";

export type ProposalType = "receta_alternativa" | "ejercicio_alternativo" | "calorias" | "otro";
export interface Proposal {
  type: ProposalType;
  description: string;
  replace: string;
  with: string;
  meal: string | null;
}
export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  at?: string;
}
export interface Conversation {
  id: string | null;
  messages: ChatMessage[];
  proposal: Proposal | null;
}

/** Solo estos tipos se pueden aplicar en la Etapa 6. */
export const APPLICABLE: ProposalType[] = ["receta_alternativa", "ejercicio_alternativo"];

export const coachKey = (userId: string | undefined) => ["coach", userId] as const;

/** Lee una propuesta guardada en la base (jsonb) de forma defensiva. */
export function asProposal(x: unknown): Proposal | null {
  if (!x || typeof x !== "object") return null;
  const p = x as Record<string, unknown>;
  if (!["receta_alternativa", "ejercicio_alternativo", "calorias", "otro"].includes(p.type as string)) return null;
  if (typeof p.description !== "string") return null;
  return {
    type: p.type as ProposalType, description: p.description,
    replace: typeof p.replace === "string" ? p.replace : "", with: typeof p.with === "string" ? p.with : "",
    meal: typeof p.meal === "string" ? p.meal : null,
  };
}

export function useConversation() {
  const userId = useSessionValue()?.user.id;
  return useQuery({
    queryKey: coachKey(userId),
    enabled: !!userId,
    queryFn: async (): Promise<Conversation> => {
      const { data, error } = await supabase.from("ai_conversations").select("id, messages, proposed_changes")
        .eq("user_id", userId!).order("updated_at", { ascending: false }).limit(1).maybeSingle();
      if (error) throw error;
      if (!data) return { id: null, messages: [], proposal: null };
      const messages = Array.isArray(data.messages) ? (data.messages as unknown as ChatMessage[]) : [];
      return { id: data.id, messages, proposal: asProposal(data.proposed_changes) };
    },
  });
}

/** Error con el texto listo para mostrar. */
export class CoachError extends Error {
  constructor(public kind: "offline" | "limit" | "premium" | "error", message: string) {
    super(message);
  }
}

async function toCoachError(error: unknown): Promise<CoachError> {
  if (error instanceof FunctionsFetchError || isNetworkError(error)) {
    return new CoachError("offline", "Sin conexión: tu mensaje no se envió. Intenta de nuevo.");
  }
  if (error instanceof FunctionsHttpError) {
    const res = error.context as Response;
    const body = await res.json().catch(() => null);
    const msg = body && typeof body.error === "string" ? body.error : "El coach no está disponible. Intenta más tarde.";
    return new CoachError(res.status === 429 ? "limit" : res.status === 402 ? "premium" : "error", msg);
  }
  return new CoachError("error", "El coach no está disponible. Intenta más tarde.");
}

export function useSendMessage() {
  const queryClient = useQueryClient();
  const userId = useSessionValue()?.user.id;
  return useMutation({
    mutationFn: async ({ message, conversationId }: { message: string; conversationId: string | null }) => {
      const { data, error } = await supabase.functions.invoke<{ conversationId: string; reply: string; proposed_changes: unknown }>(
        "coach-ai", { body: { message, conversationId } });
      if (error) throw await toCoachError(error);
      if (!data?.reply) throw new CoachError("error", "El coach no respondió. Intenta de nuevo.");
      return data;
    },
    // Se vuelve a leer la conversación guardada por el servidor (fuente de verdad)
    onSuccess: () => queryClient.invalidateQueries({ queryKey: coachKey(userId) }),
  });
}

/** Aplicar o rechazar la propuesta pendiente. */
export function useDecideProposal() {
  const queryClient = useQueryClient();
  const userId = useSessionValue()?.user.id;
  return useMutation({
    mutationFn: async ({ conversationId, apply }: { conversationId: string; apply: boolean }) => {
      if (apply) {
        const { error } = await supabase.rpc("apply_coach_proposal", { p_conversation: conversationId });
        // El mensaje de la base ya viene en español (ej. "no está en el catálogo")
        if (error) throw new CoachError(isNetworkError(error) ? "offline" : "error", isNetworkError(error) ? "Sin conexión. Intenta de nuevo." : error.message);
      } else {
        const { error } = await supabase.from("ai_conversations").update({ proposed_changes: null }).eq("id", conversationId);
        if (error) throw new CoachError(isNetworkError(error) ? "offline" : "error", "No pudimos guardar tu decisión. Intenta de nuevo.");
      }
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: coachKey(userId) });
      await queryClient.invalidateQueries({ queryKey: todayKey(userId) }); // un cambio de receta se ve en Hoy
      await queryClient.invalidateQueries({ queryKey: ["week", userId] }); // un cambio de ejercicio, en Entrenar
    },
  });
}
