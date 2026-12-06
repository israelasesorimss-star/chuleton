// ============================================================
// Edge Function: onboarding-complete
// ------------------------------------------------------------
// Recibe las respuestas del onboarding, valida el PAR-Q+,
// guarda consentimientos, salud y medida inicial, crea las metas
// iniciales, el estilo de vida y, AL FINAL, el perfil.
// Se llama con el token del usuario (no con service role), así
// las reglas RLS aplican igual que en la app.
//
// Por qué el perfil va al final: la app considera "terminado el
// onboarding" cuando profiles tiene sex, birthdate y height_cm.
// Si algo falla antes, el perfil sigue incompleto y el usuario
// puede reintentar, en vez de quedar con perfil pero sin metas.
//
// Nunca se registran datos de salud en logs (CLAUDE.md §5.1):
// solo el código de error de Postgres y el paso donde falló.
// ============================================================
import { createClient } from "jsr:@supabase/supabase-js@2";
import {
  ACTIVITY_FACTORS, PARQ_GENERAL, ageFromBirthdate, bmrKatch, bmrMifflin, initialTargets, localDateIso, parqEvaluate,
  tdeeEstimate, type ActivityLevel, type Goal, type ParqAnswers, type Sex,
} from "../../../packages/core/src/index.ts";

// CONTRATO con apps/mobile/src/features/onboarding/build-request.ts (OnboardingRequest)
interface OnboardingBody {
  consents: { privacidad: boolean; datos_salud: boolean; terminos: boolean; marketing?: boolean; version: string };
  profile: {
    display_name: string | null;
    sex: Sex;
    birthdate: string;
    height_cm: number;
    goal: Goal;
    level: "principiante" | "intermedio" | "avanzado";
  };
  body: { weight_kg: number; waist_cm?: number; body_fat_pct?: number };
  parq: ParqAnswers;
  activity: ActivityLevel;
  conditions?: { condition?: string; medication?: string; uses_glp1?: boolean }[];
  /** Bloques 4–7 sin columna propia → lifestyle_profiles (migración 0003). */
  lifestyle?: Partial<Record<(typeof LIFESTYLE_COLUMNS)[number], unknown>>;
}

// Solo estas columnas se copian del cuerpo (lista blanca: nunca user_id ni otras llaves)
const LIFESTYLE_COLUMNS = [
  "family_history", "sports", "usual_daily_steps", "work_type", "meal_times", "who_cooks",
  "food_restrictions", "food_budget_note", "sleep_hours", "stress_1_10", "devices",
] as const;

const GOALS: Goal[] = ["perder_grasa", "recomposicion", "ganar_musculo", "mantener"];
const LEVELS = ["principiante", "intermedio", "avanzado"];

/** Respuesta de error con mensaje en español para mostrar en la app. */
const fail = (status: number, error: string) => Response.json({ error }, { status });

Deno.serve(async (req) => {
  const auth = req.headers.get("Authorization") ?? "";
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: auth } },
  });
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return fail(401, "Tu sesión expiró. Vuelve a entrar.");

  const b = (await req.json().catch(() => null)) as OnboardingBody | null;
  const invalid = validateShape(b);
  if (invalid) return fail(400, invalid);
  const body = b!;

  // 1) Consentimientos obligatorios (ANTES de cualquier dato de salud: lo exige un trigger)
  if (!body.consents.privacidad || !body.consents.terminos || !body.consents.datos_salud) {
    return fail(400, "Se requieren aviso de privacidad, términos y consentimiento de datos de salud.");
  }
  const kinds = ["privacidad", "terminos", "datos_salud", ...(body.consents.marketing ? ["marketing"] : [])];
  const consents = await supabase.from("consents").insert(kinds.map((kind) => ({ user_id: user.id, kind, version: body.consents.version })));
  if (consents.error) return dbFail("consentimientos", consents.error);

  // 2) Cálculos con el motor compartido (pueden lanzar error si un dato está fuera de rango)
  let parq, targets;
  try {
    parq = parqEvaluate(body.parq);
    const age = ageFromBirthdate(body.profile.birthdate);
    const bmr = body.body.body_fat_pct
      ? bmrKatch(body.body.weight_kg, body.body.body_fat_pct) // Katch si hay % grasa (D-05)
      : bmrMifflin(body.profile.sex, body.body.weight_kg, body.profile.height_cm, age);
    // Con "referir" el plan arranca en baja intensidad: actividad ligera
    const activity: ActivityLevel = parq.result === "referir" ? "ligero" : body.activity;
    targets = initialTargets({ tdee: tdeeEstimate(bmr, activity), bmr, weightKg: body.body.weight_kg, goal: body.profile.goal });
  } catch {
    return fail(400, "Revisa tus datos: alguno está fuera de rango.");
  }

  // 3) Tamizaje PAR-Q+ y condiciones de salud
  const screening = await supabase.from("health_screenings").insert({ user_id: user.id, answers: body.parq, result: parq.result });
  if (screening.error) return dbFail("tamizaje", screening.error);
  if (body.conditions?.length) {
    const conds = await supabase.from("health_conditions").insert(body.conditions.map((c) => ({
      user_id: user.id, condition: c.condition ?? null, medication: c.medication ?? null, uses_glp1: c.uses_glp1 === true,
    })));
    if (conds.error) return dbFail("condiciones", conds.error);
  }

  // 4) Medida inicial — fecha de HOY en México, no en UTC
  const today = localDateIso("America/Mexico_City");
  const measurement = await supabase.from("body_measurements").insert({
    user_id: user.id, measured_on: today, weight_kg: body.body.weight_kg,
    waist_cm: body.body.waist_cm ?? null, body_fat_pct: body.body.body_fat_pct ?? null,
  });
  if (measurement.error) return dbFail("medida", measurement.error);

  // 5) Metas iniciales
  const target = await supabase.from("targets").insert({
    user_id: user.id, effective_from: today, kcal: targets.kcal, protein_g: targets.proteinG, carbs_g: targets.carbsG,
    fat_g: targets.fatG, reason_kind: "inicial", reason_text: targets.reason,
  });
  if (target.error) return dbFail("metas", target.error);

  // 6) Estilo de vida (una fila por usuario; reintentar el onboarding la actualiza)
  if (body.lifestyle) {
    const row: Record<string, unknown> = { user_id: user.id };
    for (const col of LIFESTYLE_COLUMNS) if (col in body.lifestyle) row[col] = body.lifestyle[col];
    const lifestyle = await supabase.from("lifestyle_profiles").upsert(row);
    if (lifestyle.error) return dbFail("estilo de vida", lifestyle.error);
  }

  // 7) Perfil AL FINAL: marca el onboarding como terminado
  const p = body.profile;
  const profile = await supabase.from("profiles").upsert({
    id: user.id, display_name: p.display_name, sex: p.sex, birthdate: p.birthdate, height_cm: p.height_cm, goal: p.goal, level: p.level,
  });
  if (profile.error) return dbFail("perfil", profile.error);

  return Response.json({ parq, targets });
});

/** Valida la forma del cuerpo (tipos y valores permitidos). Los rangos numéricos los cuida la base (CHECK). */
function validateShape(b: OnboardingBody | null): string | null {
  if (!b || typeof b !== "object" || !b.consents || !b.profile || !b.body || !b.parq) return "Faltan datos del onboarding.";
  const p = b.profile;
  if (p.sex !== "male" && p.sex !== "female") return "Elige tu sexo.";
  if (!GOALS.includes(p.goal)) return "Elige tu objetivo.";
  if (!LEVELS.includes(p.level)) return "Elige tu experiencia entrenando.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(p.birthdate ?? "")) return "Fecha de nacimiento inválida.";
  if (typeof p.height_cm !== "number" || typeof b.body.weight_kg !== "number") return "Estatura y peso deben ser números.";
  if (!(b.activity in ACTIVITY_FACTORS)) return "Elige tu nivel de actividad.";
  if (PARQ_GENERAL.some((k) => typeof b.parq[k] !== "boolean")) return "Contesta las 7 preguntas de seguridad.";
  if (typeof b.consents.version !== "string" || b.consents.version === "") return "Falta la versión de los consentimientos.";
  return null;
}

/**
 * Error de base de datos → respuesta en español. En el log solo va el paso y el
 * código de Postgres (nunca `details`, que puede incluir los valores de la fila).
 */
function dbFail(step: string, error: { code?: string }) {
  console.error(`onboarding-complete: falló el paso "${step}" (código ${error.code ?? "?"})`);
  // 23514 = violación de CHECK (dato fuera de rango)
  if (error.code === "23514") return fail(400, "Revisa tus datos: alguno está fuera de rango.");
  return fail(500, "No pudimos guardar tu plan. Intenta de nuevo.");
}
