// Pruebas del cálculo del check-in (sin red). Correr: cd supabase/functions && deno test --no-lock
import { addDays, computeCheckin, mondayOf, type CheckinInput } from "./compute.ts";
import { bmrKatch, bmrMifflin } from "../../../packages/core/src/index.ts";

function assertEquals(actual: unknown, expected: unknown, msg = "") {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(`${msg}\n  esperado: ${JSON.stringify(expected)}\n  obtenido: ${JSON.stringify(actual)}`);
  }
}

// Lunes 30 nov 2026 → la semana evaluada es del 23 al 29 de noviembre
const TODAY = "2026-11-30";
const days = (n: number, from = "2026-11-16") => Array.from({ length: n }, (_, i) => addDays(from, i));

const base = (): CheckinInput => ({
  today: TODAY,
  profile: { sex: "male", birthdate: "1982-06-15", height_cm: 175, goal: "perder_grasa" },
  // 14 días casi sin cambio de peso (estancado) → debe proponer bajar
  measurements: days(14).map((d, i) => ({ measured_on: d, weight_kg: 95.5 + (i % 2 ? 0.1 : 0), waist_cm: null, body_fat_pct: null })),
  target: { kcal: 2270, protein_g: 165, carbs_g: 263, fat_g: 68 },
  loggedDays: days(7, "2026-11-23"), // 7 de 7 días registrados la semana anterior
});

Deno.test("fechas: lunes de la semana", () => {
  assertEquals(mondayOf("2026-12-06"), "2026-11-30");
  assertEquals(mondayOf("2026-11-30"), "2026-11-30");
});

Deno.test("estancado con buena adherencia → propone bajar 150 (sin tocar proteína)", () => {
  const out = computeCheckin(base());
  if ("skipped" in out) throw new Error("no debió omitirse");
  assertEquals(out.weekStart, "2026-11-30");
  assertEquals(out.adherencePct, 100);
  assertEquals(out.result.changeKcal, -150);
  assertEquals(out.proposed?.kcal, 2120);
  assertEquals(out.proposed?.proteinG, 165, "la proteína no cambia");
});

Deno.test("adherencia: solo cuenta los 7 días anteriores al lunes (antes contaba 8)", () => {
  const input = { ...base(), loggedDays: [...days(4, "2026-11-23"), "2026-11-30", "2026-11-22"] };
  const out = computeCheckin(input);
  if ("skipped" in out) throw new Error("no debió omitirse");
  assertEquals(out.adherencePct, 57); // 4 de 7; el lunes actual y el domingo previo no cuentan
});

Deno.test("adherencia < 70% → sin cambio y sin propuesta", () => {
  const out = computeCheckin({ ...base(), loggedDays: days(3, "2026-11-23") });
  if ("skipped" in out) throw new Error("no debió omitirse");
  assertEquals(out.result.changeKcal, 0);
  assertEquals(out.proposed, null);
});

Deno.test("con % de grasa el piso usa Katch, igual que el onboarding (D-05)", () => {
  // Meta en 1,820 y peso estancado: el ajuste pediría bajar 150, pero el piso (TMB) lo frena.
  // Con 30 % de grasa, Katch da ≈1,815 (baja 5); Mifflin daría ≈1,835 (SUBIRÍA 15). Debe ganar Katch.
  const input = base();
  input.measurements[13] = { ...input.measurements[13], body_fat_pct: 30 };
  input.target.kcal = 1820;
  const out = computeCheckin(input);
  if ("skipped" in out) throw new Error("no debió omitirse");
  const katch = bmrKatch(out.trendWeightKg, 30);
  const mifflin = bmrMifflin("male", out.trendWeightKg, 175, 44);
  assertEquals(katch < 1820 && mifflin > 1820, true, "el caso debe distinguir las dos fórmulas");
  assertEquals(out.result.next.kcal, katch);
});

Deno.test("pocos pesajes o perfil incompleto → se omite", () => {
  assertEquals(computeCheckin({ ...base(), measurements: base().measurements.slice(0, 3) }), { skipped: "datos insuficientes" });
  assertEquals(computeCheckin({ ...base(), profile: { ...base().profile, sex: null } }), { skipped: "perfil incompleto" });
});
