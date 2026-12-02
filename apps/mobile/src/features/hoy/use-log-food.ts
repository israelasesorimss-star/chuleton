// ============================================================
// use-log-food.ts — Guarda un registro en food_logs y refresca Hoy.
// Las cifras del registro se calculan con scaleMacros (core):
//  - del plan: la receta (puede no tener macros → se guarda NULL)
//  - por búsqueda: el alimento de `foods` × porciones
// Nunca se inventan cifras: NULL = [DATO PENDIENTE] en pantalla.
// ============================================================
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { Macros } from "@chuleton/core";
import { supabase } from "../../lib/supabase";
import type { Enums } from "../../lib/database.types";
import { todayKey } from "./use-today";
import type { Meal } from "./plan-helpers";

export interface LogFoodInput {
  userId: string;
  day: string; // "hoy" en la zona del usuario (de useToday)
  meal: Meal;
  source: { recipeId: string } | { foodId: string };
  servings: number;
  method: Enums<"log_method_t">;
  macros: Macros | null;
}

export function useLogFood() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: LogFoodInput) => {
      const { error } = await supabase.from("food_logs").insert({
        user_id: input.userId,
        logged_on: input.day,
        meal: input.meal,
        recipe_id: "recipeId" in input.source ? input.source.recipeId : null,
        food_id: "foodId" in input.source ? input.source.foodId : null,
        servings: input.servings,
        method: input.method,
        kcal: input.macros?.kcal ?? null,
        protein_g: input.macros?.proteinG ?? null,
        carbs_g: input.macros?.carbsG ?? null,
        fat_g: input.macros?.fatG ?? null,
      });
      if (error) throw error;
    },
    // Al registrar, Hoy se vuelve a consultar: el anillo y las barras suman solos
    onSuccess: (_data, input) => queryClient.invalidateQueries({ queryKey: todayKey(input.userId) }),
  });
}
