// Pruebas de la lógica pura de Entrenar.
import { describe, expect, it } from "vitest";
import { suggestLoad } from "@chuleton/core";
import { clock, lastSessionByExercise, lastTimeLabel, repsLabel, validateSet, validateSquash, weekdayOf } from "./training-helpers";

describe("historial por ejercicio", () => {
  // w2 es la sesión más reciente; w1 la anterior
  const sets = [
    { workoutId: "w1", exerciseId: "press", weightKg: 24, reps: 10 },
    { workoutId: "w2", exerciseId: "press", weightKg: 26, reps: 10 },
    { workoutId: "w2", exerciseId: "press", weightKg: 28, reps: 9 },
    { workoutId: "w1", exerciseId: "remo", weightKg: 20, reps: 10 },
    { workoutId: "w9", exerciseId: "press", weightKg: 99, reps: 9 }, // sesión fuera del historial consultado
  ];
  const last = lastSessionByExercise(sets, ["w2", "w1"]);

  it("toma solo la sesión más reciente de cada ejercicio", () => {
    expect(last.get("press")).toEqual([{ weightKg: 26, reps: 10 }, { weightKg: 28, reps: 9 }]);
    expect(last.get("remo")).toEqual([{ weightKg: 20, reps: 10 }]);
  });
  it("conecta con core: carga sugerida = 28 kg (prototipo)", () => {
    expect(suggestLoad(last.get("press")!, 8)).toBe(28);
  });
  it("etiqueta 'Última vez' con la serie más pesada", () => {
    expect(lastTimeLabel(last.get("press"))).toBe("28 kg × 9");
    expect(lastTimeLabel([{ weightKg: null, reps: 12 }])).toBe("12 reps");
    expect(lastTimeLabel(undefined)).toBeNull();
  });
});

describe("textos y fechas", () => {
  it("día de la semana 1 = lunes … 7 = domingo", () => {
    expect(weekdayOf("2026-11-30")).toBe(1);
    expect(weekdayOf("2026-12-01")).toBe(2);
    expect(weekdayOf("2026-12-06")).toBe(7);
  });
  it("rangos y reloj", () => {
    expect(repsLabel(8, 10)).toBe("8–10 reps");
    expect(repsLabel(1, 1)).toBe("1 reps");
    expect(clock(90)).toBe("1:30");
    expect(clock(-3)).toBe("0:00");
  });
});

describe("validar una serie", () => {
  it("válida con kg, reps y RPE (coma decimal)", () => {
    expect(validateSet("27,5", "9", "8")).toEqual({ value: { weightKg: 27.5, reps: 9, rpe: 8 } });
  });
  it("kg vacío = peso corporal", () => {
    expect(validateSet("", "8", "")).toEqual({ value: { weightKg: null, reps: 8, rpe: null } });
  });
  it("rechaza reps vacías o con decimales, RPE fuera de 1–10, peso absurdo", () => {
    expect(validateSet("28", "", "8").error).toBeDefined();
    expect(validateSet("28", "8.5", "8").error).toBeDefined();
    expect(validateSet("28", "8", "11").error).toBeDefined();
    expect(validateSet("10000", "8", "").error).toBeDefined();
  });
});

describe("validar el partido de squash", () => {
  it("duración obligatoria; FC y RPE opcionales con rango", () => {
    expect(validateSquash({ duration: "45", rpe: "8", avgHr: "", maxHr: "172" })).toEqual({ value: { durationMin: 45, rpe: 8, avgHr: null, maxHr: 172 } });
    expect(validateSquash({ duration: "", rpe: "", avgHr: "", maxHr: "" }).error).toMatch(/duración/);
    expect(validateSquash({ duration: "45", rpe: "", avgHr: "300", maxHr: "" }).error).toMatch(/frecuencia/);
  });
});
