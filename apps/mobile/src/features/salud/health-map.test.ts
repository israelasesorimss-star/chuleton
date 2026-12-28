// Pruebas de la conversión de datos del teléfono a días (lógica pura, D-40).
import { describe, expect, it } from "vitest";
import { buildDays, lastDays, latestByDay, mergeIntervals, sleepMinutesByDay, type RawHealth } from "./health-map";

const TZ = "America/Mexico_City"; // UTC-6 (sin horario de verano)
const at = (iso: string) => new Date(iso);
const empty: RawHealth = { stepsByDay: {}, sleep: [], restingHr: [], hrv: [], vo2max: [], weightKg: [] };

describe("sueño", () => {
  it("une tramos encimados (teléfono + reloj) para no contar doble", () => {
    const merged = mergeIntervals([
      { start: at("2026-12-02T05:00:00Z"), end: at("2026-12-02T09:00:00Z") },
      { start: at("2026-12-02T06:00:00Z"), end: at("2026-12-02T12:00:00Z") }, // se encima
      { start: at("2026-12-02T15:00:00Z"), end: at("2026-12-02T15:30:00Z") }, // siesta aparte
    ]);
    expect(merged).toHaveLength(2);
    expect(merged[0].end.toISOString()).toBe("2026-12-02T12:00:00.000Z");
  });

  it("la noche cuenta en el día en que despiertas (zona del teléfono)", () => {
    // 23:00 del 1-dic a 06:30 del 2-dic hora de CDMX = 7.5 h → día 2026-12-02
    const r = sleepMinutesByDay([{ start: at("2026-12-02T05:00:00Z"), end: at("2026-12-02T12:30:00Z") }], TZ);
    expect(r).toEqual({ "2026-12-02": 450 });
  });

  it("ignora tramos sin duración o al revés", () => {
    expect(sleepMinutesByDay([{ start: at("2026-12-02T12:00:00Z"), end: at("2026-12-02T11:00:00Z") }], TZ)).toEqual({});
  });
});

describe("valores puntuales", () => {
  it("toma el ÚLTIMO valor de cada día y descarta no numéricos", () => {
    const r = latestByDay([
      { at: at("2026-12-02T13:00:00Z"), value: 60 },
      { at: at("2026-12-02T20:00:00Z"), value: 57 }, // más tarde el mismo día
      { at: at("2026-12-03T05:30:00Z"), value: 55 }, // 23:30 del 2-dic en CDMX → sigue siendo día 2
      { at: at("2026-12-03T14:00:00Z"), value: Number.NaN },
    ], TZ);
    expect(r).toEqual({ "2026-12-02": 55 });
  });
});

describe("armar los días", () => {
  it("solo manda las llaves con dato, redondea y omite días vacíos", () => {
    const rows = buildDays({
      ...empty,
      stepsByDay: { "2026-12-01": 0, "2026-12-02": 8123.6 },
      hrv: [{ at: at("2026-12-02T14:00:00Z"), value: 41.26 }],
      weightKg: [{ at: at("2026-12-02T14:00:00Z"), value: 82.456 }],
    }, ["2026-12-01", "2026-12-02", "2026-12-03"], TZ);
    expect(rows).toEqual([
      { day: "2026-12-01", steps: 0 },                                    // 0 reportado por la plataforma sí cuenta
      { day: "2026-12-02", steps: 8124, hrv_ms: 41.3, weight_kg: 82.46 },
    ]); // el 3-dic no trae nada → no se manda (no se inventan ceros)
  });

  it("los días de fuera del rango pedido no se mandan", () => {
    const rows = buildDays({ ...empty, stepsByDay: { "2026-11-01": 100 } }, ["2026-12-01"], TZ);
    expect(rows).toEqual([]);
  });

  it("últimos 7 días terminan HOY en la zona del teléfono", () => {
    // 2026-12-03 03:00 UTC = 2026-12-02 21:00 en CDMX
    const days = lastDays(7, TZ, at("2026-12-03T03:00:00Z"));
    expect(days).toHaveLength(7);
    expect(days[0]).toBe("2026-11-26");
    expect(days[6]).toBe("2026-12-02");
  });
});
