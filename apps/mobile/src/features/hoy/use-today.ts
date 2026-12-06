// ============================================================
// use-today.ts — Todo lo que necesita la pantalla Hoy, en una consulta
// ------------------------------------------------------------
//  1) zona horaria del perfil → "hoy" en México (nunca UTC)
//  2) meta vigente, registros de comida y métricas de hoy
//  3) plan de la semana + la comida en curso con sus recetas
// SIEMPRE se filtra por user_id de la sesión: un coach puede LEER datos
// de sus clientes (RLS), y sin el filtro vería metas ajenas aquí.
// Las cifras (totales, restante, avance) salen de packages/core.
// ============================================================
import { useQuery } from "@tanstack/react-query";
import { dayNutrition, localDateIso, scaleMacros, type DayNutrition, type Macros } from "@chuleton/core";
import { supabase } from "../../lib/supabase";
import { useSessionValue } from "../auth/use-session";
import {
  addDays, ingredientSummary, nowMinutes, pickCurrentSlot, ruleOfTheDay, servingsFor, type Meal,
} from "./plan-helpers";

export const todayKey = (userId: string | undefined) => ["today", userId] as const;

export interface RecipeOption {
  id: string;
  title: string;
  whyItWorks: string | null;
  tags: string[];
  ingredients: string; // "200 g Bistec de res magro, …"
  /** Macros de la porción del usuario; null = la receta no tiene cifras ([DATO PENDIENTE]). */
  macros: Macros | null;
  servings: number;
  /** Ya registrada hoy en esta comida (evita doble registro). */
  logged: boolean;
}

export interface TodayData {
  userId: string;
  timeZone: string;
  today: string; // AAAA-MM-DD en la zona del usuario
  target: { kcal: number; proteinG: number; steps: number; waterMl: number } | null;
  nutrition: DayNutrition | null;
  steps: number;
  waterMl: number;
  slot: { meal: Meal; atTime: string | null; options: RecipeOption[] } | null;
  hasPlan: boolean;
  rule: string | null;
}

/** Lanza el error de Supabase para que React Query muestre el estado correcto. */
function must<T>(res: { data: T; error: unknown }): T {
  if (res.error) throw res.error;
  return res.data;
}

export async function fetchToday(userId: string, now: Date = new Date()): Promise<TodayData> {
  // 1) Zona horaria del usuario (profiles.timezone, por defecto America/Mexico_City)
  const profile = must(await supabase.from("profiles").select("timezone").eq("id", userId).maybeSingle());
  const timeZone = profile?.timezone ?? "America/Mexico_City";
  const today = localDateIso(timeZone, now);

  // 2) Meta vigente, registros, métricas y plan de la semana, en paralelo
  const [targetRes, logsRes, metricsRes, planRes] = await Promise.all([
    supabase.from("targets").select("kcal, protein_g, steps, water_ml")
      .eq("user_id", userId).lte("effective_from", today)
      .order("effective_from", { ascending: false }).order("created_at", { ascending: false })
      .limit(1).maybeSingle(),
    supabase.from("food_logs").select("kcal, protein_g, meal, recipe_id").eq("user_id", userId).eq("logged_on", today),
    supabase.from("daily_metrics").select("steps, water_ml").eq("user_id", userId).eq("day", today).maybeSingle(),
    // Plan personal o de hogar (RLS solo deja ver hogares donde eres miembro) de esta semana
    supabase.from("meal_plans").select("id, rules, week_start, meal_plan_slots(id, meal, at_time, recipe_ids, scale_by_user)")
      .or(`user_id.eq.${userId},household_id.not.is.null`)
      .lte("week_start", today).gt("week_start", addDays(today, -7))
      .order("week_start", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const t = must(targetRes);
  const logs = must(logsRes) ?? [];
  const metrics = must(metricsRes);
  const plan = must(planRes);

  const target = t ? { kcal: t.kcal, proteinG: t.protein_g, steps: t.steps, waterMl: t.water_ml } : null;
  const nutrition = target ? dayNutrition(target, logs.map((l) => ({ kcal: l.kcal, proteinG: l.protein_g }))) : null;

  // 3) Comida en curso y sus recetas (en el orden del plan)
  let slot: TodayData["slot"] = null;
  const current = plan ? pickCurrentSlot(plan.meal_plan_slots, nowMinutes(timeZone, now)) : null;
  if (current) {
    const servings = servingsFor(current.scale_by_user, userId);
    const recipes = current.recipe_ids.length
      ? must(await supabase.from("recipes")
          .select("id, title, why_it_works, tags, kcal, protein_g, carbs_g, fat_g, recipe_ingredients(grams, foods(name))")
          .in("id", current.recipe_ids)) ?? []
      : [];
    const byId = new Map(recipes.map((r) => [r.id, r]));
    const options: RecipeOption[] = current.recipe_ids.flatMap((id) => {
      const r = byId.get(id);
      if (!r) return []; // receta borrada o sin permiso: no se muestra
      return [{
        id: r.id,
        title: r.title,
        whyItWorks: r.why_it_works,
        tags: r.tags,
        ingredients: ingredientSummary(r.recipe_ingredients.map((i) => ({ grams: Number(i.grams), name: i.foods?.name ?? "[DATO PENDIENTE]" }))),
        macros: scaleMacros({ kcal: r.kcal, proteinG: r.protein_g, carbsG: r.carbs_g, fatG: r.fat_g }, servings),
        servings,
        logged: logs.some((l) => l.recipe_id === r.id && l.meal === current.meal),
      }];
    });
    slot = { meal: current.meal, atTime: current.at_time, options };
  }

  return {
    userId, timeZone, today, target, nutrition,
    steps: metrics?.steps ?? 0,
    waterMl: metrics?.water_ml ?? 0,
    slot,
    hasPlan: !!plan,
    rule: plan ? ruleOfTheDay(plan.rules, today) : null,
  };
}

export function useToday() {
  const userId = useSessionValue()?.user.id;
  return useQuery({
    queryKey: todayKey(userId),
    enabled: !!userId,
    queryFn: () => fetchToday(userId!),
  });
}
