// ============================================================
// Edge Function: coach-ai
// ------------------------------------------------------------
// Chat del coach IA. La llave de Claude vive SOLO aquí (secreto
// ANTHROPIC_API_KEY); la app nunca llama a la API directo.
// Toda la lógica está en logic.ts (probada sin red); aquí solo se
// conectan las piezas reales:
//   - Supabase con el token del usuario (RLS aplica)
//   - SDK oficial de Anthropic (no fetch a mano)
//   - Salidas estructuradas: el modelo responde {reply, proposed_changes}
//   - Respaldo ante rechazos del modelo (fallbacks "default") donde aplica
// ANTES DE DESPLEGAR (secretos, nunca en el repositorio):
//   supabase secrets set ANTHROPIC_API_KEY=... CLAUDE_MODEL=claude-opus-5-5 COACH_DAILY_LIMIT=20
// ============================================================
import { createClient } from "jsr:@supabase/supabase-js@2";
import Anthropic from "npm:@anthropic-ai/sdk@1.11.0";
import { COACH_OUTPUT_SCHEMA, handleCoach, type ModelResult, type Proposal, type StoredMessage } from "./logic.ts";

// Modelo en secreto (CLAUDE.md §4). Si no está definido, el vigente recomendado.
const MODEL = Deno.env.get("CLAUDE_MODEL") || "claude-opus-5-5";
// Límite diario de mensajes por usuario (D-31, provisional hasta que el dueño lo fije)
const DAILY_LIMIT = Number(Deno.env.get("COACH_DAILY_LIMIT") ?? "20");
// Modelos que aceptan el respaldo del lado del servidor ante un rechazo (fallbacks: "default")
const SERVER_FALLBACK_MODELS = new Set(["claude-fable-5-2", "claude-fable-5-1", "claude-opus-5-5", "claude-opus-5", "claude-sonnet-5-5"]);

const anthropic = new Anthropic({ apiKey: Deno.env.get("ANTHROPIC_API_KEY") });

async function callModel(p: { system: string; messages: { role: "user" | "assistant"; content: string }[] }): Promise<ModelResult> {
  try {
    const res = await anthropic.beta.messages.create({
      model: MODEL,
      max_tokens: 16000, // incluye el razonamiento del modelo; un límite bajo cortaría la respuesta
      system: p.system,
      messages: p.messages,
      output_config: {
        effort: "medium", // chat breve: no necesita esfuerzo alto
        format: { type: "json_schema", schema: COACH_OUTPUT_SCHEMA as unknown as Record<string, unknown> },
      },
      ...(SERVER_FALLBACK_MODELS.has(MODEL) ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
    });
    if (res.stop_reason === "refusal") return { kind: "refusal" };
    const text = res.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
    return { kind: "ok", text };
  } catch (e) {
    // Solo el código HTTP va al log: nunca el mensaje del usuario ni su contexto (CLAUDE.md §5.1)
    const status = e instanceof Anthropic.APIError ? e.status ?? 0 : 0;
    console.error(`coach-ai: error del modelo (HTTP ${status})`);
    return { kind: "error", status };
  }
}

Deno.serve(async (req) => {
  const auth = req.headers.get("Authorization") ?? "";
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: auth } },
  });
  const body = await req.json().catch(() => null);

  const result = await handleCoach(body, {
    dailyLimit: DAILY_LIMIT,
    now: () => new Date(),
    getUserId: async () => (await supabase.auth.getUser()).data.user?.id ?? null,
    // Con el token del usuario: is_premium() solo mira SU fila (RLS)
    isPremium: async () => {
      const { data, error } = await supabase.rpc("is_premium");
      return !error && data === true;
    },
    // Reembolso con la llave de servicio: la app no puede llamarlo (migración 0007)
    refundQuota: async (userId) => {
      const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
      const { error } = await admin.rpc("coach_refund_quota", { p_user: userId });
      if (error) console.error(`coach-ai: no se pudo devolver el mensaje (código ${error.code ?? "?"})`);
    },
    consumeQuota: async (limit) => {
      const { data, error } = await supabase.rpc("coach_consume_quota", { p_limit: limit });
      return !error && data === true;
    },
    // Contexto mínimo necesario (no mandamos todo el historial de salud)
    loadContext: async (userId) => {
      const [{ data: profile }, { data: target }, { data: lastCheckin }] = await Promise.all([
        supabase.from("profiles").select("goal, level").eq("id", userId).maybeSingle(),
        supabase.from("targets").select("kcal, protein_g, steps").eq("user_id", userId)
          .order("effective_from", { ascending: false }).order("created_at", { ascending: false }).limit(1).maybeSingle(),
        supabase.from("weekly_checkins").select("trend_weight_kg, waist_cm, adherence_pct").eq("user_id", userId)
          .order("week_start", { ascending: false }).limit(1).maybeSingle(),
      ]);
      return { profile, target, lastCheckin };
    },
    loadConversation: async (id) => {
      const { data } = await supabase.from("ai_conversations").select("messages").eq("id", id).maybeSingle();
      return data ? ((data.messages ?? []) as StoredMessage[]) : null;
    },
    saveConversation: async ({ conversationId, userId, messages, proposed }) => {
      const row = { messages, proposed_changes: proposed as Proposal | null };
      if (conversationId) {
        await supabase.from("ai_conversations").update(row).eq("id", conversationId);
        return conversationId;
      }
      const { data } = await supabase.from("ai_conversations").insert({ user_id: userId, ...row }).select("id").single();
      return data?.id as string;
    },
    callModel,
  });

  return Response.json(result.body, { status: result.status });
});
