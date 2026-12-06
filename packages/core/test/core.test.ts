// Pruebas del motor de cálculo. Correr con: npm test (desde packages/core)
import { describe, expect, it } from "vitest";
import {
  bmrMifflin, bmrKatch, tdeeEstimate, ageFromBirthdate, localDateIso,
  initialTargets, MIN_KCAL, kcalFloor,
  trendWeight, adaptiveTdee, weeklyAdjustment,
  waistToHeight, healthyWaistMaxCm, parqEvaluate, preMatchCheck, PARQ_GENERAL,
  e1rm, proteinGap, shouldSuggestProduct,
  scaleMacros, dayNutrition, progressFraction, suggestLoad, heavyLegsWarning,
} from "../src/index.ts";

const noParq = Object.fromEntries(PARQ_GENERAL.map((k) => [k, false])) as Record<(typeof PARQ_GENERAL)[number], boolean>;

describe("energía", () => {
  it("Mifflin hombre: 95.5 kg, 175 cm (ejemplo), 44 años", () => {
    // 10·95.5 + 6.25·175 − 5·44 + 5 = 955 + 1093.75 − 220 + 5 = 1833.75
    expect(bmrMifflin("male", 95.5, 175, 44)).toBe(1834);
  });
  it("Mifflin mujer resta 161", () => {
    expect(bmrMifflin("female", 70, 165, 40)).toBe(Math.round(700 + 1031.25 - 200 - 161));
  });
  it("Katch-McArdle usa masa libre de grasa", () => {
    expect(bmrKatch(100, 30)).toBe(Math.round(370 + 21.6 * 70));
  });
  it("rechaza datos inválidos", () => {
    expect(() => bmrMifflin("male", 0, 175, 44)).toThrow();
    expect(() => bmrKatch(90, 80)).toThrow();
  });
  it("TDEE multiplica por factor de actividad", () => {
    expect(tdeeEstimate(1834, "moderado")).toBe(Math.round(1834 * 1.55));
  });
  it("fecha local de México, no UTC: a las 19:00 CDMX sigue siendo el mismo día", () => {
    // 2026-12-02 01:00 UTC = 2026-12-01 19:00 en CDMX (UTC−6)
    const noche = new Date("2026-12-02T01:00:00Z");
    expect(noche.toISOString().slice(0, 10)).toBe("2026-12-02"); // lo que hacía el código antes
    expect(localDateIso("America/Mexico_City", noche)).toBe("2026-12-01");
    expect(localDateIso("America/Tijuana", noche)).toBe("2026-12-01");
  });
  it("edad cumplida respeta el cumpleaños", () => {
    expect(ageFromBirthdate("1982-12-01", new Date("2026-11-24T12:00:00Z"))).toBe(43);
    expect(ageFromBirthdate("1982-11-01", new Date("2026-11-24T12:00:00Z"))).toBe(44);
  });
});

describe("metas iniciales", () => {
  it("pérdida de grasa: déficit 20%, proteína 1.8 g/kg, macros cuadran", () => {
    const t = initialTargets({ tdee: 2843, bmr: 1834, weightKg: 95.5, goal: "perder_grasa" });
    expect(t.kcal).toBe(Math.round(2843 * 0.8));
    expect(t.proteinG).toBe(Math.round(95.5 * 1.8));
    const kcalFromMacros = t.proteinG * 4 + t.fatG * 9 + t.carbsG * 4;
    expect(Math.abs(kcalFromMacros - t.kcal)).toBeLessThanOrEqual(10);
  });
  it("nunca baja de la TMB", () => {
    const t = initialTargets({ tdee: 1500, bmr: 1400, weightKg: 60, goal: "perder_grasa" });
    expect(t.kcal).toBe(1400);
    expect(t.reason).toMatch(/mínimo seguro/);
  });
  // D-21: caso real que rompía el CHECK de la base (kcal >= 1000)
  it("piso de 1000 kcal aunque la TMB sea menor (mujer 150 cm, 45 kg, 55 años, sedentaria)", () => {
    const bmr = bmrMifflin("female", 45, 150, 55); // 952 kcal: menor que 1000
    expect(bmr).toBeLessThan(MIN_KCAL);
    const t = initialTargets({ tdee: tdeeEstimate(bmr, "sedentario"), bmr, weightKg: 45, goal: "perder_grasa" });
    expect(t.kcal).toBe(1000);
    expect(t.reason).toMatch(/mínimo seguro de 1000 kcal/);
    expect(t.carbsG).toBeGreaterThanOrEqual(0); // los macros siguen cuadrando sin negativos
  });
  it("kcalFloor es el mayor entre TMB y 1000", () => {
    expect(kcalFloor(952)).toBe(1000);
    expect(kcalFloor(1834)).toBe(1834);
  });
  it("usa peso de referencia para proteína si se da", () => {
    const t = initialTargets({ tdee: 2800, bmr: 1800, weightKg: 120, goal: "recomposicion", referenceWeightKg: 90 });
    expect(t.proteinG).toBe(Math.round(90 * 1.7));
  });
});

describe("ajuste adaptativo", () => {
  it("peso tendencial suaviza picos", () => {
    const tw = trendWeight([
      { date: "2026-11-01", kg: 95.5 },
      { date: "2026-11-02", kg: 97.0 }, // pico por sal
      { date: "2026-11-03", kg: 95.4 },
    ]);
    expect(tw[1].kg).toBeLessThan(96);
  });
  it("si bajó 1 kg en 14 días comiendo 2200, gastó más", () => {
    const real = adaptiveTdee({ avgIntakeKcal: 2200, trendStartKg: 95.5, trendEndKg: 94.5, days: 14 });
    expect(real).toBe(2750);
  });
  it("exige al menos 14 días", () => {
    expect(() => adaptiveTdee({ avgIntakeKcal: 2200, trendStartKg: 95, trendEndKg: 94, days: 7 })).toThrow();
  });

  const current = { kcal: 2270, proteinG: 165, fatG: 68, carbsG: 263, reason: "" };
  const base = { current, bmr: 1834, weightKg: 95.5, goal: "perder_grasa" as const };

  it("no ajusta con adherencia baja", () => {
    const r = weeklyAdjustment({ ...base, weeklyTrendChangeKg: 0.2, adherencePct: 50 });
    expect(r.changeKcal).toBe(0);
  });
  it("estancado: baja calorías con tope de 150", () => {
    const r = weeklyAdjustment({ ...base, weeklyTrendChangeKg: 0.1, adherencePct: 90 });
    expect(r.changeKcal).toBe(-150);
    expect(r.next.proteinG).toBe(165); // la proteína no se toca
  });
  it("cintura bajando: mantiene aunque la báscula no se mueva", () => {
    const r = weeklyAdjustment({ ...base, weeklyTrendChangeKg: 0, weeklyWaistChangeCm: -0.8, adherencePct: 90 });
    expect(r.changeKcal).toBe(0);
  });
  it("al ritmo esperado: mantiene", () => {
    const r = weeklyAdjustment({ ...base, weeklyTrendChangeKg: -0.7, adherencePct: 90 });
    expect(r.changeKcal).toBe(0);
  });
  it("bajando demasiado rápido: sube calorías", () => {
    const r = weeklyAdjustment({ ...base, weeklyTrendChangeKg: -1.6, adherencePct: 90 });
    expect(r.changeKcal).toBeGreaterThan(0);
  });
  it("respeta el piso de 1000 kcal cuando la TMB es menor (D-21)", () => {
    const small = { kcal: 1080, proteinG: 81, fatG: 32, carbsG: 117, reason: "" };
    const r = weeklyAdjustment({ current: small, bmr: 952, weightKg: 45, goal: "perder_grasa", weeklyTrendChangeKg: 0.3, adherencePct: 95 });
    expect(r.next.kcal).toBe(1000);
    expect(r.changeKcal).toBe(-80);
    expect(r.next.proteinG).toBe(81); // la proteína no se toca
  });
  it("respeta el piso de TMB", () => {
    const r = weeklyAdjustment({ ...base, current: { ...current, kcal: 1900 }, weeklyTrendChangeKg: 0.3, adherencePct: 95 });
    expect(r.next.kcal).toBeGreaterThanOrEqual(1834);
  });
});

describe("salud", () => {
  it("índice cintura/estatura y categorías", () => {
    expect(waistToHeight(98, 175)).toEqual({ ratio: 0.56, category: "riesgo_aumentado" });
    expect(waistToHeight(85, 175).category).toBe("saludable");
    expect(waistToHeight(110, 175).category).toBe("riesgo_alto");
  });
  it("cintura meta = estatura × 0.5 (prototipo: 178 cm → 89 cm)", () => {
    expect(healthyWaistMaxCm(178)).toBe(89);
    expect(healthyWaistMaxCm(175)).toBe(87.5);
    // Coherente con waistToHeight: justo debajo de la meta es "saludable"
    expect(waistToHeight(healthyWaistMaxCm(178) - 1, 178).category).toBe("saludable");
    expect(() => healthyWaistMaxCm(0)).toThrow();
  });
  it("PAR-Q+ sin síes = apto", () => {
    expect(parqEvaluate(noParq).result).toBe("apto");
  });
  it("PAR-Q+ dolor de pecho = referir", () => {
    expect(parqEvaluate({ ...noParq, chest_pain: true }).result).toBe("referir");
  });
  it("PAR-Q+ articulación = precaución con seguimiento", () => {
    const r = parqEvaluate({ ...noParq, bone_joint_problem: true });
    expect(r.result).toBe("precaucion");
    expect(r.followUps).toEqual(["bone_joint_problem"]);
  });
  it("chequeo previo a squash bloquea con síntomas", () => {
    expect(preMatchCheck(44, { chestPain: true, unusualBreathlessness: false, dizziness: false }).ok).toBe(false);
    expect(preMatchCheck(44, { chestPain: false, unusualBreathlessness: false, dizziness: false }).ok).toBe(true);
  });
});

describe("fuerza y tienda", () => {
  it("Epley: 100 kg × 5 = 116.7", () => {
    expect(e1rm(100, 5)).toBe(116.7);
    expect(e1rm(100, 1)).toBe(100);
  });
  it("faltante de proteína promedio", () => {
    expect(proteinGap(165, [130, 140, 135])).toBe(30);
    expect(proteinGap(165, [170, 180])).toBe(0);
  });
  it("primero sugiere comida, luego producto", () => {
    expect(shouldSuggestProduct(165, [130, 135, 138], false)).toBe("comida");
    expect(shouldSuggestProduct(165, [130, 135, 138], true)).toBe("producto");
    expect(shouldSuggestProduct(165, [130, 160, 138], true)).toBe("nada");
  });
});

describe("nutrición del día (Hoy)", () => {
  // Valores del seed: Pechuga de pollo sin piel, 100 g crudo
  const pechuga = { kcal: 110, proteinG: 23, carbsG: 0, fatG: 1.5 };

  it("porciones × valores por porción, redondeado a entero", () => {
    expect(scaleMacros(pechuga, 1)).toEqual({ kcal: 110, proteinG: 23, carbsG: 0, fatG: 2 });
    expect(scaleMacros(pechuga, 2.2)).toEqual({ kcal: 242, proteinG: 51, carbsG: 0, fatG: 3 });
  });
  it("receta sin macros → null (DATO PENDIENTE), nunca inventa", () => {
    expect(scaleMacros({ kcal: null, proteinG: null, carbsG: null, fatG: null }, 1)).toBeNull();
    expect(scaleMacros({ ...pechuga, fatG: null }, 1)).toBeNull();
  });
  it("porciones inválidas lanzan error", () => {
    expect(() => scaleMacros(pechuga, 0)).toThrow();
    expect(() => scaleMacros(pechuga, Number.NaN)).toThrow();
  });
  it("totales del día: suma lo que tiene cifras y cuenta lo pendiente", () => {
    const d = dayNutrition({ kcal: 2300, proteinG: 170 }, [
      { kcal: 640, proteinG: 58 },
      { kcal: null, proteinG: null }, // receta sin macros
      { kcal: 540, proteinG: 38 },
    ]);
    expect(d.kcal).toEqual({ consumed: 1180, target: 2300, remaining: 1120, fraction: 1180 / 2300 });
    expect(d.protein.consumed).toBe(96);
    expect(d.pendingLogs).toBe(1);
  });
  it("pasarse de la meta: restante negativo, avance tope 1", () => {
    const d = dayNutrition({ kcal: 2000, proteinG: 150 }, [{ kcal: 2200, proteinG: 160 }]);
    expect(d.kcal.remaining).toBe(-200);
    expect(d.kcal.fraction).toBe(1);
  });
  it("avance con meta 0 o sin consumo = 0", () => {
    expect(progressFraction(500, 0)).toBe(0);
    expect(progressFraction(0, 8000)).toBe(0);
    expect(progressFraction(5420, 8000)).toBeCloseTo(0.6775);
  });
});

describe("sesión en vivo y squash (Etapa 4)", () => {
  it("carga sugerida = mayor peso logrado (reps ≥ mínimo) en la última sesión", () => {
    // Prototipo: 26 × 10, 28 × 9, 28 × 9, 28 × 8 con rango 8–10 → 28 kg
    expect(suggestLoad([{ weightKg: 26, reps: 10 }, { weightKg: 28, reps: 9 }, { weightKg: 28, reps: 8 }], 8)).toBe(28);
    // 30 kg solo dio 6 reps (no logrado) → se queda en 28
    expect(suggestLoad([{ weightKg: 28, reps: 8 }, { weightKg: 30, reps: 6 }], 8)).toBe(28);
  });
  it("sin historial o con peso corporal → sin sugerencia", () => {
    expect(suggestLoad([], 8)).toBeNull();
    expect(suggestLoad([{ weightKg: null, reps: 12 }], 8)).toBeNull();
    expect(suggestLoad([{ weightKg: 20, reps: 5 }], 8)).toBeNull();
  });
  it("pierna pesada el día después de squash: aviso (no reprograma)", () => {
    expect(heavyLegsWarning(true, ["empuje", "sentadilla"])).toMatch(/Ayer jugaste squash/);
    expect(heavyLegsWarning(true, ["empuje", "jalon"])).toBeNull();
    expect(heavyLegsWarning(false, ["sentadilla", "bisagra"])).toBeNull();
  });
  it("el 1RM que se guarda es el de core (Epley)", () => {
    expect(e1rm(28, 9)).toBe(36.4);
  });
});

describe("ajuste semanal: casos borde (Etapa 5)", () => {
  const current = { kcal: 2270, proteinG: 165, fatG: 68, carbsG: 263, reason: "" };
  const base = { current, bmr: 1834, weightKg: 95.5, goal: "perder_grasa" as const };

  it("adherencia exactamente 70% SÍ ajusta (la regla es < 70)", () => {
    expect(weeklyAdjustment({ ...base, weeklyTrendChangeKg: 0.1, adherencePct: 70 }).changeKcal).toBe(-150);
    expect(weeklyAdjustment({ ...base, weeklyTrendChangeKg: 0.1, adherencePct: 69 }).changeKcal).toBe(0);
  });

  it("ganar músculo: la cintura que baja NO congela el plan (regla 2 no aplica)", () => {
    const r = weeklyAdjustment({ ...base, goal: "ganar_musculo", weeklyTrendChangeKg: -0.3, weeklyWaistChangeCm: -1, adherencePct: 90 });
    expect(r.changeKcal).toBeGreaterThan(0);
  });

  it("subir calorías también respeta el tope de +150", () => {
    const r = weeklyAdjustment({ ...base, weeklyTrendChangeKg: -3, adherencePct: 90 });
    expect(r.changeKcal).toBe(150);
  });

  it("CASO BORDE: si la meta actual quedó bajo el piso, la corrección puede pasar de +150", () => {
    // Pasa si la TMB del check-in es mayor que la usada al crear la meta (ej. Katch vs Mifflin).
    // Hoy gana el piso de seguridad (D-21) sobre el tope semanal: se documenta, no se cambia.
    const r = weeklyAdjustment({ ...base, current: { ...current, kcal: 1500 }, weeklyTrendChangeKg: 0.5, adherencePct: 90 });
    expect(r.next.kcal).toBe(1834);
    expect(r.changeKcal).toBe(334);
  });

  it("CASO BORDE: con pocas calorías y mucha proteína los macros pueden superar las kcal (carbohidrato en 0)", () => {
    const tiny = { kcal: 1150, proteinG: 200, fatG: 35, carbsG: 0, reason: "" };
    const r = weeklyAdjustment({ ...base, current: tiny, bmr: 1000, weightKg: 110, weeklyTrendChangeKg: 0.5, adherencePct: 90 });
    expect(r.next.carbsG).toBe(0);
    expect(r.next.proteinG * 4 + r.next.fatG * 9).toBeGreaterThan(r.next.kcal); // [VALIDAR NUTRIÓLOGO]
  });

  it("peso tendencial: entrada desordenada y un solo pesaje", () => {
    expect(trendWeight([{ date: "2026-11-03", kg: 95 }, { date: "2026-11-01", kg: 96 }]).map((p) => p.date)).toEqual(["2026-11-01", "2026-11-03"]);
    expect(trendWeight([{ date: "2026-11-01", kg: 95.5 }])).toEqual([{ date: "2026-11-01", kg: 95.5 }]);
    expect(trendWeight([])).toEqual([]);
  });
});
