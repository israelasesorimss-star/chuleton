// ============================================================
// logic.ts — Lógica del coach IA, sin red (se prueba con `deno test`)
// ------------------------------------------------------------
// index.ts inyecta las dependencias reales (Supabase y el SDK de
// Anthropic); las pruebas inyectan falsas para simular respuestas del
// modelo: JSON válido, JSON inválido, error 5xx, rechazo, límite diario.
//
// Reglas (CLAUDE.md §5.3):
//  - SYSTEM_RULES no se quita ni se suaviza (se copia tal cual de la
//    versión original; las pruebas verifican que siga en el prompt).
//  - La IA solo PROPONE cambios (proposed_changes); el usuario decide.
//  - Contexto mínimo: perfil (objetivo, nivel), meta y último check-in.
//  - Nada de salud en logs.
// ============================================================

export const SYSTEM_RULES = `Eres el coach de CHULETÓN: entrenamiento funcional, nutrición mexicana y hábitos.
Reglas que nunca rompes:
- No diagnosticas enfermedades ni interpretas estudios como médico; recomiendas ver a su médico.
- No recomiendas, ajustas ni das dosis de medicamentos (incluidos GLP-1 como Ozempic o Mounjaro).
- No propones calorías por debajo de su metabolismo basal ni pérdidas mayores a 1% del peso por semana.
- Si menciona dolor de pecho, falta de aire inusual o mareo: indica parar y buscar atención médica.
- No prometes efectos de suplementos sobre hormonas o enfermedades.
- Cualquier cambio al plan va en el campo "proposed_changes" para que el usuario lo apruebe.
Responde en español de México, breve y directo, tuteando.`;

/** Tipos de propuesta. Solo receta/ejercicio alternativo se aplican en la Etapa 6. */
export const PROPOSAL_TYPES = ["receta_alternativa", "ejercicio_alternativo", "calorias", "otro"] as const;
export const MEALS = ["desayuno", "comida", "cena", "colacion"] as const;

export interface Proposal {
  type: (typeof PROPOSAL_TYPES)[number];
  description: string;
  replace: string;
  with: string;
  meal: (typeof MEALS)[number] | null;
}

export interface CoachOutput {
  reply: string;
  proposed_changes: Proposal | null;
}

/** Esquema de salida estructurada (output_config.format): el modelo DEBE responder así. */
export const COACH_OUTPUT_SCHEMA = {
  type: "object",
  properties: {
    reply: { type: "string" },
    proposed_changes: {
      anyOf: [
        { type: "null" },
        {
          type: "object",
          properties: {
            type: { type: "string", enum: [...PROPOSAL_TYPES] },
            description: { type: "string" },
            replace: { type: "string" },
            with: { type: "string" },
            meal: { anyOf: [{ type: "string", enum: [...MEALS] }, { type: "null" }] },
          },
          required: ["type", "description", "replace", "with", "meal"],
          additionalProperties: false,
        },
      ],
    },
  },
  required: ["reply", "proposed_changes"],
  additionalProperties: false,
} as const;

/** Instrucciones de formato (van DESPUÉS de SYSTEM_RULES; no las modifican). */
export const FORMAT_RULES = `Formato de "proposed_changes" (null si no propones un cambio):
- "receta_alternativa": cambiar una receta de su menú por otra; "replace" y "with" son nombres de receta; "meal" la comida.
- "ejercicio_alternativo": cambiar un ejercicio de su programa por otro; "replace" y "with" son nombres de ejercicio; "meal" en null.
- "calorias": cualquier cambio de calorías o macros. La app no lo aplica: se ajusta con el check-in semanal.
- "otro": cualquier otro cambio. "description" explica el cambio en una frase para el usuario.`;

export interface StoredMessage {
  role: "user" | "assistant";
  content: string;
  at: string; // ISO
}

/** Mensajes previos que se mandan al modelo (los más recientes). */
export const HISTORY_LIMIT = 20;
export const MAX_MESSAGE_CHARS = 2000;

export type ModelResult =
  | { kind: "ok"; text: string }
  | { kind: "refusal" }
  | { kind: "error"; status: number };

export interface CoachDeps {
  getUserId(): Promise<string | null>;
  /** Coach IA es premium (D-41): suscripción vigente según is_premium() (migración 0012). */
  isPremium(): Promise<boolean>;
  /** true = puede enviar; false = llegó al límite del día. */
  consumeQuota(limit: number): Promise<boolean>;
  /** Devuelve el mensaje contado si el modelo falló (decisión del dueño; solo el servidor puede). */
  refundQuota(userId: string): Promise<void>;
  dailyLimit: number;
  loadContext(userId: string): Promise<unknown>;
  loadConversation(conversationId: string): Promise<StoredMessage[] | null>;
  saveConversation(p: { conversationId: string | null; userId: string; messages: StoredMessage[]; proposed: Proposal | null }): Promise<string>;
  callModel(p: { system: string; messages: { role: "user" | "assistant"; content: string }[] }): Promise<ModelResult>;
  now(): Date;
}

export interface HttpResult {
  status: number;
  body: Record<string, unknown>;
}

const fail = (status: number, error: string): HttpResult => ({ status, body: { error } });

/** Valida una propuesta; cualquier cosa fuera del esquema → null (no se muestra nada raro al usuario). */
export function validateProposal(x: unknown): Proposal | null {
  if (!x || typeof x !== "object") return null;
  const p = x as Record<string, unknown>;
  if (!PROPOSAL_TYPES.includes(p.type as Proposal["type"])) return null;
  if (typeof p.description !== "string" || p.description.trim() === "") return null;
  const meal = p.meal === null || p.meal === undefined ? null : MEALS.includes(p.meal as Proposal["meal"] & string) ? (p.meal as Proposal["meal"]) : null;
  return {
    type: p.type as Proposal["type"],
    description: p.description.trim(),
    replace: typeof p.replace === "string" ? p.replace.trim() : "",
    with: typeof p.with === "string" ? p.with.trim() : "",
    meal,
  };
}

/**
 * Convierte el texto del modelo en {reply, proposed_changes}. Con salidas estructuradas
 * casi siempre es JSON válido, pero se defiende: quita bloques ```json, y si no es JSON
 * usa el texto como respuesta SIN propuesta (nunca se inventa un cambio).
 */
export function parseModelText(text: string): CoachOutput {
  const cleaned = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  try {
    const obj = JSON.parse(cleaned) as Record<string, unknown>;
    if (typeof obj.reply === "string" && obj.reply.trim() !== "") {
      return { reply: obj.reply.trim(), proposed_changes: validateProposal(obj.proposed_changes) };
    }
  } catch { /* no era JSON: se usa el texto tal cual */ }
  return { reply: text.trim() || "No pude responder bien esta vez. ¿Me lo preguntas de otra forma?", proposed_changes: null };
}

export async function handleCoach(rawBody: unknown, deps: CoachDeps): Promise<HttpResult> {
  const userId = await deps.getUserId();
  if (!userId) return fail(401, "Tu sesión expiró. Vuelve a entrar.");
  // 0) Premium ANTES de contar el mensaje o gastar en el modelo (D-41)
  if (!(await deps.isPremium())) return fail(402, "El coach es parte de CHULETÓN Premium.");

  const body = (rawBody ?? {}) as { message?: unknown; conversationId?: unknown };
  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (!message) return fail(400, "Escribe un mensaje.");
  if (message.length > MAX_MESSAGE_CHARS) return fail(400, `Tu mensaje es muy largo (máximo ${MAX_MESSAGE_CHARS} caracteres).`);
  const conversationId = typeof body.conversationId === "string" ? body.conversationId : null;

  // 1) Límite diario ANTES de gastar en el modelo
  if (!(await deps.consumeQuota(deps.dailyLimit))) {
    return fail(429, `Llegaste al límite de ${deps.dailyLimit} mensajes de hoy. Vuelve mañana.`);
  }

  // 2) Historial de ESTA conversación (si no es del usuario, RLS no la devuelve → nueva)
  const history = conversationId ? await deps.loadConversation(conversationId) : null;
  const previous = (history ?? []).slice(-HISTORY_LIMIT);

  // 3) Prompt: reglas intactas + contexto mínimo + formato
  const context = await deps.loadContext(userId);
  const system = `${SYSTEM_RULES}\n\nContexto del usuario (JSON): ${JSON.stringify(context)}\n\n${FORMAT_RULES}`;
  const result = await deps.callModel({
    system,
    messages: [...previous.map(({ role, content }) => ({ role, content })), { role: "user", content: message }],
  });

  // 4) Respuestas del modelo
  if (result.kind === "error") {
    await deps.refundQuota(userId); // un error nuestro o de Anthropic no cuenta para tu límite
    return fail(result.status === 429 ? 503 : 502, "El coach no está disponible en este momento. Intenta en unos minutos.");
  }
  const out: CoachOutput = result.kind === "refusal"
    ? { reply: "No puedo ayudarte con eso. Si es un tema de salud, consulta a tu médico.", proposed_changes: null }
    : parseModelText(result.text);

  // 5) Guardar la conversación (con la propuesta pendiente, si hay)
  const at = deps.now().toISOString();
  const messages: StoredMessage[] = [...(history ?? []), { role: "user", content: message, at }, { role: "assistant", content: out.reply, at }];
  const savedId = await deps.saveConversation({ conversationId: history ? conversationId : null, userId, messages, proposed: out.proposed_changes });

  return { status: 200, body: { conversationId: savedId, reply: out.reply, proposed_changes: out.proposed_changes } };
}
