// ============================================================
// Edge Function: coach-ai
// ------------------------------------------------------------
// Chat del coach IA. La llave de Claude vive SOLO aquí (secreto
// ANTHROPIC_API_KEY). La IA recibe un resumen del usuario y reglas
// de seguridad; puede PROPONER cambios, nunca aplicarlos: la app
// muestra una hoja de confirmación y el usuario decide.
// ANTES DE DESPLEGAR: definir ANTHROPIC_API_KEY y elegir el modelo
// en CLAUDE_MODEL (ver docs.claude.com para el nombre vigente).
// ============================================================
import { createClient } from "jsr:@supabase/supabase-js@2";

const SYSTEM_RULES = `Eres el coach de CHULETÓN: entrenamiento funcional, nutrición mexicana y hábitos.
Reglas que nunca rompes:
- No diagnosticas enfermedades ni interpretas estudios como médico; recomiendas ver a su médico.
- No recomiendas, ajustas ni das dosis de medicamentos (incluidos GLP-1 como Ozempic o Mounjaro).
- No propones calorías por debajo de su metabolismo basal ni pérdidas mayores a 1% del peso por semana.
- Si menciona dolor de pecho, falta de aire inusual o mareo: indica parar y buscar atención médica.
- No prometes efectos de suplementos sobre hormonas o enfermedades.
- Cualquier cambio al plan va en el campo "proposed_changes" para que el usuario lo apruebe.
Responde en español de México, breve y directo, tuteando.`;

Deno.serve(async (req) => {
  const auth = req.headers.get("Authorization") ?? "";
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: auth } },
  });
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new Response("No autenticado", { status: 401 });

  const { message, conversationId } = await req.json();

  // Contexto mínimo necesario (no mandamos todo el historial de salud)
  const [{ data: profile }, { data: target }, { data: lastCheckin }] = await Promise.all([
    supabase.from("profiles").select("goal, level").eq("id", user.id).single(),
    supabase.from("targets").select("kcal, protein_g, steps").eq("user_id", user.id).order("effective_from", { ascending: false }).limit(1).single(),
    supabase.from("weekly_checkins").select("trend_weight_kg, waist_cm, adherence_pct").eq("user_id", user.id).order("week_start", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const context = JSON.stringify({ profile, target, lastCheckin });

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": Deno.env.get("ANTHROPIC_API_KEY")!,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: Deno.env.get("CLAUDE_MODEL"),
      max_tokens: 800,
      system: `${SYSTEM_RULES}\n\nContexto del usuario (JSON): ${context}\n\nDevuelve JSON: {"reply": string, "proposed_changes": object|null}`,
      messages: [{ role: "user", content: message }],
    }),
  });
  if (!res.ok) return Response.json({ error: "El coach no está disponible" }, { status: 502 });
  const data = await res.json();
  const text: string = data.content?.[0]?.text ?? "";
  let parsed: { reply: string; proposed_changes: unknown } = { reply: text, proposed_changes: null };
  try { parsed = JSON.parse(text); } catch { /* si no vino JSON, se usa el texto tal cual */ }

  // Guardar conversación
  const entry = [{ role: "user", content: message }, { role: "assistant", content: parsed.reply }];
  if (conversationId) {
    const { data: conv } = await supabase.from("ai_conversations").select("messages").eq("id", conversationId).single();
    await supabase.from("ai_conversations").update({ messages: [...(conv?.messages ?? []), ...entry], proposed_changes: parsed.proposed_changes }).eq("id", conversationId);
  } else {
    await supabase.from("ai_conversations").insert({ user_id: user.id, messages: entry, proposed_changes: parsed.proposed_changes });
  }
  return Response.json(parsed);
});
