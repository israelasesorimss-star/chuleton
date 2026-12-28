// ============================================================
// Pruebas del coach IA con respuestas SIMULADAS del modelo (sin red).
// Aceptación de la Etapa 6: JSON válido, JSON inválido, error 5xx.
// Correr: cd supabase/functions && deno test --no-lock
// ============================================================
import { type CoachDeps, handleCoach, type ModelResult, parseModelText, type StoredMessage, SYSTEM_RULES } from "./logic.ts";

function assertEquals(actual: unknown, expected: unknown, msg = "") {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(`${msg}\n  esperado: ${JSON.stringify(expected)}\n  obtenido: ${JSON.stringify(actual)}`);
  }
}
const assert = (cond: boolean, msg: string) => { if (!cond) throw new Error(msg); };

/** Dependencias falsas: guardan lo que pasa para revisarlo en cada prueba. */
function fakeDeps(model: ModelResult, over: Partial<CoachDeps> = {}) {
  const calls = { model: [] as { system: string; messages: { role: string; content: string }[] }[], saved: [] as unknown[], quota: 0, refunds: [] as string[] };
  const deps: CoachDeps = {
    dailyLimit: 20,
    now: () => new Date("2026-12-06T18:00:00Z"),
    getUserId: async () => "u1",
    isPremium: async () => true,
    consumeQuota: async () => { calls.quota++; return true; },
    refundQuota: async (u) => { calls.refunds.push(u); },
    loadContext: async () => ({ profile: { goal: "perder_grasa", level: "intermedio" }, target: { kcal: 2272 } }),
    loadConversation: async () => null,
    saveConversation: async (p) => { calls.saved.push(p); return p.conversationId ?? "conv-nueva"; },
    callModel: async (p) => { calls.model.push(p); return model; },
    ...over,
  };
  return { deps, calls };
}

const valid = JSON.stringify({
  reply: "Cambia la zancada por sentadilla goblet esta semana.",
  proposed_changes: { type: "ejercicio_alternativo", description: "Zancada → sentadilla goblet", replace: "Zancada caminando", with: "Sentadilla goblet", meal: null },
});

Deno.test("JSON VÁLIDO con propuesta → respuesta + propuesta guardada como pendiente", async () => {
  const { deps, calls } = fakeDeps({ kind: "ok", text: valid });
  const r = await handleCoach({ message: "Me duele la rodilla con las zancadas" }, deps);
  assertEquals(r.status, 200);
  assertEquals(r.body.reply, "Cambia la zancada por sentadilla goblet esta semana.");
  assertEquals((r.body.proposed_changes as { type: string }).type, "ejercicio_alternativo");
  assertEquals(r.body.conversationId, "conv-nueva");
  const saved = calls.saved[0] as { proposed: unknown; messages: StoredMessage[] };
  assertEquals(saved.messages.map((m) => m.role), ["user", "assistant"]);
  assert(saved.proposed !== null, "la propuesta debe quedar pendiente");
});

Deno.test("JSON VÁLIDO sin propuesta", async () => {
  const { deps } = fakeDeps({ kind: "ok", text: JSON.stringify({ reply: "Toma agua antes de entrenar.", proposed_changes: null }) });
  const r = await handleCoach({ message: "¿Qué tomo antes de entrenar?" }, deps);
  assertEquals(r.body.proposed_changes, null);
});

Deno.test("JSON INVÁLIDO → se usa el texto como respuesta, SIN propuesta inventada", async () => {
  const { deps, calls } = fakeDeps({ kind: "ok", text: "Claro, aquí va mi consejo { esto no es JSON" });
  const r = await handleCoach({ message: "hola" }, deps);
  assertEquals(r.status, 200);
  assertEquals(r.body.reply, "Claro, aquí va mi consejo { esto no es JSON");
  assertEquals(r.body.proposed_changes, null);
  assertEquals((calls.saved[0] as { proposed: unknown }).proposed, null);
});

Deno.test("JSON con tipo de propuesta desconocido → la propuesta se descarta", async () => {
  const text = JSON.stringify({ reply: "Ok", proposed_changes: { type: "dosis_medicamento", description: "x", replace: "", with: "", meal: null } });
  const { deps } = fakeDeps({ kind: "ok", text });
  const r = await handleCoach({ message: "hola" }, deps);
  assertEquals(r.body.proposed_changes, null);
});

Deno.test("ERROR 5xx del modelo → 502 con mensaje en español y NO se guarda nada", async () => {
  const { deps, calls } = fakeDeps({ kind: "error", status: 529 });
  const r = await handleCoach({ message: "hola" }, deps);
  assertEquals(r.status, 502);
  assertEquals(r.body.error, "El coach no está disponible en este momento. Intenta en unos minutos.");
  assertEquals(calls.saved.length, 0);
  assertEquals(calls.refunds, ["u1"], "el mensaje fallido se devuelve al límite del día");
});

Deno.test("respuesta exitosa NO devuelve el mensaje (sí cuenta para el límite)", async () => {
  const { deps, calls } = fakeDeps({ kind: "ok", text: valid });
  await handleCoach({ message: "hola" }, deps);
  assertEquals(calls.quota, 1);
  assertEquals(calls.refunds.length, 0);
});

Deno.test("límite de Anthropic (429) → 503 (servicio ocupado), distinto del límite diario", async () => {
  const { deps } = fakeDeps({ kind: "error", status: 429 });
  assertEquals((await handleCoach({ message: "hola" }, deps)).status, 503);
});

Deno.test("rechazo del modelo → respuesta segura, sin propuesta", async () => {
  const { deps } = fakeDeps({ kind: "refusal" });
  const r = await handleCoach({ message: "..." }, deps);
  assertEquals(r.status, 200);
  assertEquals(r.body.proposed_changes, null);
});

Deno.test("límite diario alcanzado → 429 y NO se llama al modelo (no se gasta)", async () => {
  const { deps, calls } = fakeDeps({ kind: "ok", text: valid }, { consumeQuota: async () => false });
  const r = await handleCoach({ message: "hola" }, deps);
  assertEquals(r.status, 429);
  assertEquals(r.body.error, "Llegaste al límite de 20 mensajes de hoy. Vuelve mañana.");
  assertEquals(calls.model.length, 0);
});

Deno.test("sin sesión → 401; mensaje vacío o enorme → 400 (sin gastar cuota)", async () => {
  const noUser = fakeDeps({ kind: "ok", text: valid }, { getUserId: async () => null });
  assertEquals((await handleCoach({ message: "hola" }, noUser.deps)).status, 401);
  const { deps, calls } = fakeDeps({ kind: "ok", text: valid });
  assertEquals((await handleCoach({ message: "   " }, deps)).status, 400);
  assertEquals((await handleCoach({ message: "x".repeat(2001) }, deps)).status, 400);
  assertEquals(calls.quota, 0);
});

Deno.test("SYSTEM_RULES va completo e intacto en el prompt, con el contexto mínimo", async () => {
  const { deps, calls } = fakeDeps({ kind: "ok", text: valid });
  await handleCoach({ message: "hola" }, deps);
  const system = calls.model[0].system;
  assert(system.startsWith(SYSTEM_RULES), "SYSTEM_RULES debe ir primero y completo");
  assert(system.includes("No recomiendas, ajustas ni das dosis de medicamentos"), "regla GLP-1 presente");
  assert(system.includes('"goal":"perder_grasa"'), "contexto mínimo presente");
});

Deno.test("continúa la conversación: manda el historial y conserva el id", async () => {
  const history: StoredMessage[] = [
    { role: "user", content: "Hola", at: "2026-12-06T17:00:00Z" },
    { role: "assistant", content: "¡Hola! ¿En qué te ayudo?", at: "2026-12-06T17:00:00Z" },
  ];
  const { deps, calls } = fakeDeps({ kind: "ok", text: valid }, { loadConversation: async () => history });
  const r = await handleCoach({ message: "¿Y la cena?", conversationId: "conv-1" }, deps);
  assertEquals(r.body.conversationId, "conv-1");
  assertEquals(calls.model[0].messages.map((m) => m.content), ["Hola", "¡Hola! ¿En qué te ayudo?", "¿Y la cena?"]);
  assertEquals((calls.saved[0] as { messages: unknown[] }).messages.length, 4);
});

Deno.test("conversación ajena (RLS no la devuelve) → se crea una nueva", async () => {
  const { deps } = fakeDeps({ kind: "ok", text: valid }, { loadConversation: async () => null });
  const r = await handleCoach({ message: "hola", conversationId: "de-otra-persona" }, deps);
  assertEquals(r.body.conversationId, "conv-nueva");
});

Deno.test("parseModelText tolera bloques ```json", () => {
  assertEquals(parseModelText("```json\n" + valid + "\n```").reply, "Cambia la zancada por sentadilla goblet esta semana.");
});

Deno.test("sin premium → 402, sin contar el mensaje ni llamar al modelo (D-41)", async () => {
  const { deps, calls } = fakeDeps({ kind: "ok", text: '{"reply":"hola","proposed_changes":null}' }, { isPremium: async () => false });
  const r = await handleCoach({ message: "hola" }, deps);
  assertEquals(r.status, 402);
  assertEquals([calls.quota, calls.model.length, calls.saved.length], [0, 0, 0]);
});
