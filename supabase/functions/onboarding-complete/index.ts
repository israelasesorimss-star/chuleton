// ============================================================
// Edge Function: onboarding-complete
// ------------------------------------------------------------
// Recibe las respuestas del onboarding, valida el PAR-Q+,
// guarda consentimientos y perfil, y crea las metas iniciales.
// Se llama con el token del usuario (no con service role), así
// las reglas RLS aplican igual que en la app.
// ============================================================
import { createClient } from "jsr:@supabase/supabase-js@2";
import {
  bmrMifflin, bmrKatch, tdeeEstimate, initialTargets, parqEvaluate, ageFromBirthdate,
  type ActivityLevel, type Goal, type ParqAnswers, type Sex,
} from "../../../packages/core/src/index.ts";

interface OnboardingBody {
  consents: { privacidad: boolean; datos_salud: boolean; terminos: boolean; marketing?: boolean; version: string };
  profile: { display_name: string; sex: Sex; birthdate: string; height_cm: number; goal: Goal };
  body: { weight_kg: number; waist_cm?: number; body_fat_pct?: number };
  parq: ParqAnswers;
  activity: ActivityLevel;
  conditions?: { condition?: string; medication?: string; uses_glp1?: boolean }[];
}

Deno.serve(async (req) => {
  const auth = req.headers.get("Authorization") ?? "";
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: auth } },
  });
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new Response("No autenticado", { status: 401 });

  const b: OnboardingBody = await req.json();

  // 1) Consentimientos obligatorios
  if (!b.consents.privacidad || !b.consents.terminos || !b.consents.datos_salud) {
    return Response.json({ error: "Se requieren aviso de privacidad, términos y consentimiento de datos de salud" }, { status: 400 });
  }
  const kinds = ["privacidad", "terminos", "datos_salud", ...(b.consents.marketing ? ["marketing"] : [])];
  await supabase.from("consents").insert(kinds.map((kind) => ({ user_id: user.id, kind, version: b.consents.version })));

  // 2) Perfil
  await supabase.from("profiles").upsert({ id: user.id, ...b.profile });

  // 3) Tamizaje PAR-Q+
  const parq = parqEvaluate(b.parq);
  await supabase.from("health_screenings").insert({ user_id: user.id, answers: b.parq, result: parq.result });
  if (b.conditions?.length) {
    await supabase.from("health_conditions").insert(b.conditions.map((c) => ({ user_id: user.id, ...c })));
  }

  // 4) Medida inicial
  const today = new Date().toISOString().slice(0, 10);
  await supabase.from("body_measurements").insert({ user_id: user.id, measured_on: today, ...b.body });

  // 5) Metas iniciales (Katch si hay % grasa, si no Mifflin)
  const age = ageFromBirthdate(b.profile.birthdate);
  const bmr = b.body.body_fat_pct
    ? bmrKatch(b.body.weight_kg, b.body.body_fat_pct)
    : bmrMifflin(b.profile.sex, b.body.weight_kg, b.profile.height_cm, age);
  // Con "referir" el plan arranca en baja intensidad: actividad ligera
  const activity: ActivityLevel = parq.result === "referir" ? "ligero" : b.activity;
  const t = initialTargets({ tdee: tdeeEstimate(bmr, activity), bmr, weightKg: b.body.weight_kg, goal: b.profile.goal });

  await supabase.from("targets").insert({
    user_id: user.id, effective_from: today, kcal: t.kcal, protein_g: t.proteinG, carbs_g: t.carbsG, fat_g: t.fatG,
    reason_kind: "inicial", reason_text: t.reason,
  });

  return Response.json({ parq, targets: t });
});
