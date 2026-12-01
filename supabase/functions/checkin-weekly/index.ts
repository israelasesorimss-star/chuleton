// ============================================================
// Edge Function: checkin-weekly
// ------------------------------------------------------------
// Corre cada lunes 6:00 (cron) o cuando el usuario cierra su
// check-in. Por cada usuario activo:
//   1) junta pesos y cintura de los últimos 14 días
//   2) calcula peso tendencial y cambio semanal
//   3) aplica weeklyAdjustment (motor compartido)
//   4) guarda el check-in y, si cambia, una nueva meta
// ANTES DE DESPLEGAR: definir SUPABASE_URL y
// SUPABASE_SERVICE_ROLE_KEY como secretos del proyecto.
// ============================================================
import { createClient } from "jsr:@supabase/supabase-js@2";
import { trendWeight, weeklyAdjustment, bmrMifflin, ageFromBirthdate } from "../../../packages/core/src/index.ts";

const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

Deno.serve(async (req) => {
  // Opcional: procesar solo un usuario si viene en el cuerpo
  const { userId } = await req.json().catch(() => ({}));
  const users = userId ? [userId] : await activeUserIds();
  const results = [];
  for (const id of users) results.push(await processUser(id));
  return Response.json({ processed: results.length, results });
});

async function activeUserIds(): Promise<string[]> {
  const { data } = await supabase.from("subscriptions").select("user_id").in("status", ["trial", "active", "grace"]);
  return (data ?? []).map((r) => r.user_id);
}

async function processUser(userId: string) {
  const since = new Date(Date.now() - 14 * 864e5).toISOString().slice(0, 10);
  const weekStart = mondayOf(new Date());

  const [{ data: profile }, { data: meas }, { data: target }, { data: logs }] = await Promise.all([
    supabase.from("profiles").select("sex, birthdate, height_cm, goal").eq("id", userId).single(),
    supabase.from("body_measurements").select("measured_on, weight_kg, waist_cm").eq("user_id", userId).gte("measured_on", since).order("measured_on"),
    supabase.from("targets").select("*").eq("user_id", userId).order("effective_from", { ascending: false }).limit(1).single(),
    supabase.from("food_logs").select("logged_on").eq("user_id", userId).gte("logged_on", weekStartMinus(weekStart, 7)),
  ]);
  if (!profile || !target || !meas || meas.length < 4) return { userId, skipped: "datos insuficientes" };

  // Peso tendencial y cambio de la última semana
  const trend = trendWeight(meas.filter((m) => m.weight_kg).map((m) => ({ date: m.measured_on, kg: Number(m.weight_kg) })));
  const last = trend.at(-1)!;
  const weekAgo = trend.find((t) => t.date >= weekStartMinus(weekStart, 7)) ?? trend[0];
  const waists = meas.filter((m) => m.waist_cm).map((m) => Number(m.waist_cm));
  const waistChange = waists.length >= 2 ? waists.at(-1)! - waists[0] : undefined;

  // Adherencia = días con registro de comida / 7
  const loggedDays = new Set((logs ?? []).map((l) => l.logged_on)).size;
  const adherencePct = Math.round((loggedDays / 7) * 100);

  const age = ageFromBirthdate(profile.birthdate);
  const bmr = bmrMifflin(profile.sex, last.kg, Number(profile.height_cm), age);

  const result = weeklyAdjustment({
    current: { kcal: target.kcal, proteinG: target.protein_g, fatG: target.fat_g, carbsG: target.carbs_g, reason: "" },
    bmr,
    weeklyTrendChangeKg: last.kg - weekAgo.kg,
    weeklyWaistChangeCm: waistChange,
    adherencePct,
    weightKg: last.kg,
    goal: profile.goal,
  });

  await supabase.from("weekly_checkins").upsert({
    user_id: userId, week_start: weekStart, trend_weight_kg: last.kg,
    waist_cm: waists.at(-1) ?? null, adherence_pct: adherencePct, kcal_change: result.changeKcal,
  }, { onConflict: "user_id,week_start" });

  if (result.changeKcal !== 0) {
    await supabase.from("targets").insert({
      user_id: userId, effective_from: weekStart, kcal: result.next.kcal, protein_g: result.next.proteinG,
      carbs_g: result.next.carbsG, fat_g: result.next.fatG, steps: target.steps, water_ml: target.water_ml,
      reason_kind: "ajuste_semanal", reason_text: result.reason,
    });
  }
  return { userId, change: result.changeKcal, reason: result.reason };
}

function mondayOf(d: Date): string {
  const day = (d.getUTCDay() + 6) % 7; // 0 = lunes
  return new Date(d.getTime() - day * 864e5).toISOString().slice(0, 10);
}
function weekStartMinus(iso: string, days: number): string {
  return new Date(Date.parse(iso) - days * 864e5).toISOString().slice(0, 10);
}
