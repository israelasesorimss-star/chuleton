// ============================================================
// Pruebas del armado de datos de Hoy (fetchToday) con un Supabase FALSO
// que devuelve datos como los del seed. Cubren la aceptación de la Etapa 3:
//  - con el seed, Hoy muestra la receta de ejemplo (sin cifras → [DATO PENDIENTE])
//  - registrar suma a las barras (proteína y kcal del día)
//  - la comida en curso depende de la hora de México
//  - siempre se filtra por el usuario de la sesión
// ============================================================
import { beforeEach, describe, expect, it, vi } from "vitest";

const USER = "00000000-0000-0000-0000-00000000000a";
type Call = { table: string; filters: [string, ...unknown[]][] };
const calls: Call[] = [];
let fixtures: Record<string, unknown>;

// Constructor de consultas falso: encadena filtros y al final devuelve fixtures[tabla]
function builder(table: string) {
  const call: Call = { table, filters: [] };
  calls.push(call);
  const result = () => Promise.resolve({ data: fixtures[table] ?? null, error: null });
  const b: Record<string, unknown> = {
    then: (ok: (v: unknown) => unknown, ko: (e: unknown) => unknown) => result().then(ok, ko),
    maybeSingle: () => result(),
  };
  for (const m of ["select", "eq", "lte", "gt", "order", "limit", "or", "in", "ilike"]) {
    b[m] = (...args: unknown[]) => { call.filters.push([m, ...args]); return b; };
  }
  return b;
}
vi.mock("../../lib/supabase", () => ({ supabase: { from: (t: string) => builder(t) } }));
vi.mock("../auth/use-session", () => ({ useSessionValue: () => null }));

const { fetchToday } = await import("./use-today");

const BISTEC = "11111111-1111-1111-1111-111111111111";
// 2026-12-02 15:00 UTC = 09:00 en CDMX (después del desayuno de las 08:00)
const NOW = new Date("2026-12-02T15:00:00Z");

beforeEach(() => {
  calls.length = 0;
  fixtures = {
    profiles: { timezone: "America/Mexico_City" },
    targets: { kcal: 2300, protein_g: 170, steps: 8000, water_ml: 2500 },
    food_logs: [],
    daily_metrics: null,
    meal_plans: {
      id: "plan", week_start: "2026-11-30", rules: ["[VALIDAR NUTRIÓLOGO] Cocina cerrada después de cenar."],
      meal_plan_slots: [{ id: "s1", meal: "desayuno", at_time: "08:00:00", recipe_ids: [BISTEC], scale_by_user: null }],
    },
    recipes: [{
      id: BISTEC, title: "Bistec a la mexicana con nopales", why_it_works: "El desayuno de rancho de siempre.",
      tags: ["sin_chile", "sin_huevo"], kcal: null, protein_g: null, carbs_g: null, fat_g: null,
      recipe_ingredients: [{ grams: 200, foods: { name: "Bistec de res magro" } }, { grams: 150, foods: { name: "Nopal asado" } }],
    }],
  };
});

describe("fetchToday", () => {
  it("con el seed: muestra la receta de ejemplo, sin cifras inventadas", async () => {
    const d = await fetchToday(USER, NOW);
    expect(d.today).toBe("2026-12-02");
    expect(d.slot?.meal).toBe("desayuno");
    expect(d.slot?.options).toHaveLength(1);
    const o = d.slot!.options[0];
    expect(o.title).toBe("Bistec a la mexicana con nopales");
    expect(o.ingredients).toBe("200 g Bistec de res magro, 150 g Nopal asado");
    expect(o.macros).toBeNull(); // → [DATO PENDIENTE] en pantalla
    expect(o.logged).toBe(false);
    expect(d.rule).toContain("Cocina cerrada");
  });

  it("registrar suma a las barras: proteína y kcal del día salen de los registros", async () => {
    fixtures.food_logs = [
      { kcal: 220, protein_g: 46, meal: "comida", recipe_id: null },
      { kcal: null, protein_g: null, meal: "desayuno", recipe_id: BISTEC }, // receta sin cifras
    ];
    const d = await fetchToday(USER, NOW);
    expect(d.nutrition?.protein.consumed).toBe(46);
    expect(d.nutrition?.kcal.remaining).toBe(2300 - 220);
    expect(d.nutrition?.pendingLogs).toBe(1);
    expect(d.slot?.options[0].logged).toBe(true); // el bistec ya se registró en el desayuno
  });

  it("cifras de la receta × porciones del usuario en un plan de hogar", async () => {
    (fixtures.recipes as { kcal: number | null; protein_g: number | null; carbs_g: number | null; fat_g: number | null }[])[0] =
      { ...(fixtures.recipes as object[])[0] as object, kcal: 500, protein_g: 40, carbs_g: 30, fat_g: 20 } as never;
    (fixtures.meal_plans as { meal_plan_slots: { scale_by_user: unknown }[] }).meal_plan_slots[0].scale_by_user = { [USER]: 1.5 };
    const o = (await fetchToday(USER, NOW)).slot!.options[0];
    expect(o.servings).toBe(1.5);
    expect(o.macros).toEqual({ kcal: 750, proteinG: 60, carbsG: 45, fatG: 30 });
  });

  it("sin plan esta semana: sin comida en curso, pero con metas", async () => {
    fixtures.meal_plans = null;
    const d = await fetchToday(USER, NOW);
    expect(d.hasPlan).toBe(false);
    expect(d.slot).toBeNull();
    expect(d.target?.kcal).toBe(2300);
  });

  it("filtra SIEMPRE por el usuario de la sesión y por el día local", async () => {
    await fetchToday(USER, NOW);
    for (const table of ["targets", "food_logs", "daily_metrics"]) {
      const c = calls.find((x) => x.table === table)!;
      expect(c.filters).toContainEqual(["eq", "user_id", USER]);
    }
    expect(calls.find((x) => x.table === "food_logs")!.filters).toContainEqual(["eq", "logged_on", "2026-12-02"]);
  });
});

describe("búsqueda", () => {
  it("escapa los comodines tecleados", async () => {
    const { likePattern } = await import("./use-food-search");
    expect(likePattern(" pollo ")).toBe("%pollo%");
    expect(likePattern("50%_x")).toBe("%50\\%\\_x%");
  });
  it("porciones válidas: más de 0 y menos de 1,000", async () => {
    const { validServings } = await import("./plan-helpers");
    expect(validServings("1,5")).toBe(1.5);
    expect(validServings("0")).toBeNull();
    expect(validServings("1000")).toBeNull();
    expect(validServings("")).toBeNull();
  });
});
