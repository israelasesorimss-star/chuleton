// Pruebas de la geometría de las gráficas de Progreso.
import { describe, expect, it } from "vitest";
import { bestE1rmByDay, makeScale, nearestIndex, niceTicks, shortDate } from "./chart-math";

describe("marcas del eje Y", () => {
  it("redondas y cubren el rango", () => {
    expect(niceTicks(94.2, 96.8)).toEqual([94, 95, 96, 97]);
    expect(niceTicks(100, 104)).toEqual([100, 102, 104]);
    const t = niceTicks(31.5, 37.2);
    expect(t[0]).toBeLessThanOrEqual(31.5);
    expect(t[t.length - 1]).toBeGreaterThanOrEqual(37.2);
  });
  it("una sola medida no rompe la escala", () => {
    expect(niceTicks(95, 95).length).toBeGreaterThan(1);
  });
});

describe("escala", () => {
  const plot = { width: 300, height: 160, pad: { top: 10, right: 40, bottom: 20, left: 30 } };
  const s = makeScale([[{ date: "2026-11-01", value: 95 }, { date: "2026-11-11", value: 97 }]], plot);

  it("primer y último día en los bordes del área de dibujo", () => {
    expect(s.x("2026-11-01")).toBe(30);
    expect(s.x("2026-11-11")).toBe(260);
    expect(s.x("2026-11-06")).toBe(145);
  });
  it("el valor más alto queda arriba", () => {
    expect(s.y(97)).toBeLessThan(s.y(95));
  });
  it("un solo día va al centro", () => {
    const one = makeScale([[{ date: "2026-11-01", value: 95 }]], plot);
    expect(one.x("2026-11-01")).toBe(145);
  });
  it("valores extra (ej. cintura meta) amplían el eje para que la línea de referencia se vea", () => {
    const withGoal = makeScale([[{ date: "2026-11-01", value: 104 }, { date: "2026-11-08", value: 102 }]], plot, [89]);
    expect(withGoal.yTicks[0]).toBeLessThanOrEqual(89);
  });
});

describe("interacción y textos", () => {
  it("punto más cercano al dedo", () => {
    expect(nearestIndex([30, 100, 200, 260], 140)).toBe(1);
    expect(nearestIndex([30, 100, 200, 260], 251)).toBe(3);
  });
  it("fecha corta en español", () => {
    expect(shortDate("2026-11-30")).toMatch(/^30 nov/);
  });
});

describe("mejor 1RM por día", () => {
  it("toma el máximo de cada día y ordena por fecha", () => {
    const m = bestE1rmByDay([
      { exerciseId: "p", exerciseName: "Press", date: "2026-11-24", e1rmKg: 34.7 },
      { exerciseId: "p", exerciseName: "Press", date: "2026-11-24", e1rmKg: 36.4 },
      { exerciseId: "p", exerciseName: "Press", date: "2026-11-17", e1rmKg: 33 },
      { exerciseId: "s", exerciseName: "Sentadilla", date: "2026-11-20", e1rmKg: 60 },
    ]);
    expect(m.get("p")).toEqual({ name: "Press", points: [{ date: "2026-11-17", value: 33 }, { date: "2026-11-24", value: 36.4 }] });
    expect(m.get("s")?.points).toHaveLength(1);
  });
});
