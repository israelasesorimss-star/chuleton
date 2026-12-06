// ============================================================
// Edge Function: checkin-weekly
// ------------------------------------------------------------
// Corre cada lunes 6:00 hora de México (cron, migración 0005) o cuando
// el usuario pide su check-in desde Progreso. Por cada usuario:
//   1) junta pesos, cintura y % grasa de los últimos 14 días
//   2) calcula la PROPUESTA con compute.ts (todo desde packages/core)
//   3) la guarda en weekly_checkins SIN tocar `targets`
// El usuario decide en la app: decide_checkin (SQL) crea la meta nueva
// al aceptar; al rechazar, la anterior sigue (nada que revertir).
//
// Quién puede llamarla:
//   - El cron, con la llave de servicio → procesa a todos.
//   - Un usuario con su sesión → SOLO se procesa a sí mismo. (Antes
//     aceptaba cualquier userId en el cuerpo: un usuario podía ver el
//     ajuste de otra persona.)
// No se registran datos de salud en logs (CLAUDE.md §5.1).
// ANTES DE DESPLEGAR: SUPABASE_URL, SUPABASE_ANON_KEY y
// SUPABASE_SERVICE_ROLE_KEY existen por defecto en Supabase.
// ============================================================
import { createClient, type SupabaseClient } from "jsr:@supabase/supabase-js@2";
import { localDateIso } from "../../../packages/core/src/index.ts";
import { addDays, computeCheckin, mondayOf } from "./compute.ts";

const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const URL = Deno.env.get("SUPABASE_URL")!;

Deno.serve(async (req) => {
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const isCron = token !== "" && token === SERVICE_KEY;

  let db: SupabaseClient;
  let users: string[];
  if (isCron) {
    db = createClient(URL, SERVICE_KEY);
    users = await usersToProcess(db);
  } else {
    // Usuario normal: cliente con SU token → RLS aplica y solo se procesa a sí mismo
    db = createClient(URL, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: `Bearer ${token}` } } });
    const { data: { user } } = await db.auth.getUser();
    if (!user) return Response.json({ error: "Tu sesión expiró. Vuelve a entrar." }, { status: 401 });
    users = [user.id];
  }

  const results = [];
  for (const id of users) results.push(await processUser(db, id));
  // Al usuario solo le devolvemos lo suyo; al cron, un resumen sin cifras de salud
  return isCron
    ? Response.json({ processed: results.length, proposed: results.filter((r) => r.status === "propuesto").length })
    : Response.json(results[0]);
});

/**
 * Usuarios con perfil completo y meta vigente. PROVISIONAL (D-28): hasta que exista
 * el paywall (Etapa 9) se procesa a todos; después se limitará según la suscripción.
 */
async function usersToProcess(db: SupabaseClient): Promise<string[]> {
  const { data } = await db.from("profiles").select("id").not("sex", "is", null).not("birthdate", "is", null).not("height_cm", "is", null);
  return (data ?? []).map((r) => r.id as string);
}

type UserResult = { status: "propuesto" | "sin_cambio" | "omitido" | "ya_decidido" | "error"; reason?: string; changeKcal?: number };

async function processUser(db: SupabaseClient, userId: string): Promise<UserResult> {
  const { data: profile } = await db.from("profiles").select("sex, birthdate, height_cm, goal, timezone").eq("id", userId).maybeSingle();
  if (!profile) return { status: "omitido", reason: "sin perfil" };
  const today = localDateIso(profile.timezone ?? "America/Mexico_City");
  const weekStart = mondayOf(today);

  // Si ya decidió el check-in de esta semana, no se sobrescribe su decisión
  const { data: existing } = await db.from("weekly_checkins").select("accepted").eq("user_id", userId).eq("week_start", weekStart).maybeSingle();
  if (existing && existing.accepted !== null) return { status: "ya_decidido" };

  const [{ data: meas }, { data: target }, { data: logs }] = await Promise.all([
    db.from("body_measurements").select("measured_on, weight_kg, waist_cm, body_fat_pct").eq("user_id", userId).gte("measured_on", addDays(today, -14)),
    db.from("targets").select("kcal, protein_g, carbs_g, fat_g").eq("user_id", userId)
      .order("effective_from", { ascending: false }).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    db.from("food_logs").select("logged_on").eq("user_id", userId).gte("logged_on", addDays(weekStart, -7)).lt("logged_on", weekStart),
  ]);
  if (!target) return { status: "omitido", reason: "sin meta" };

  const out = computeCheckin({
    today, profile, target,
    measurements: (meas ?? []).map((m) => ({ ...m, weight_kg: m.weight_kg === null ? null : Number(m.weight_kg),
      waist_cm: m.waist_cm === null ? null : Number(m.waist_cm), body_fat_pct: m.body_fat_pct === null ? null : Number(m.body_fat_pct) })),
    loggedDays: (logs ?? []).map((l) => l.logged_on as string),
  });
  if ("skipped" in out) return { status: "omitido", reason: out.skipped };

  // Guardar la PROPUESTA (accepted queda en null hasta que el usuario decida)
  const { error } = await db.from("weekly_checkins").upsert({
    user_id: userId, week_start: out.weekStart, trend_weight_kg: out.trendWeightKg, waist_cm: out.waistCm,
    adherence_pct: out.adherencePct, kcal_change: out.result.changeKcal, reason_text: out.result.reason,
    proposed_kcal: out.proposed?.kcal ?? null, proposed_protein_g: out.proposed?.proteinG ?? null,
    proposed_carbs_g: out.proposed?.carbsG ?? null, proposed_fat_g: out.proposed?.fatG ?? null,
  }, { onConflict: "user_id,week_start" });
  if (error) {
    console.error(`checkin-weekly: no se pudo guardar (código ${error.code ?? "?"})`); // sin datos de salud
    return { status: "error" };
  }
  return { status: out.proposed ? "propuesto" : "sin_cambio", reason: out.result.reason, changeKcal: out.result.changeKcal };
}
