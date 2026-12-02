// Pruebas de la lógica pura de Hoy (horarios, semana, textos).
import { describe, expect, it } from "vitest";
import {
  addDays, ingredientSummary, mondayOf, nowMinutes, pickCurrentSlot, ruleOfTheDay, servingsFor, tagLabel, timeToMinutes,
  weekdayIndex,
} from "./plan-helpers";

const slots = [
  { id: "c", meal: "cena" as const, at_time: "20:00:00" },
  { id: "d", meal: "desayuno" as const, at_time: "08:00:00" },
  { id: "m", meal: "comida" as const, at_time: "13:30:00" },
];

describe("comida en curso según la hora", () => {
  it("toma el último horario que ya empezó", () => {
    expect(pickCurrentSlot(slots, timeToMinutes("14:10"))?.id).toBe("m");
    expect(pickCurrentSlot(slots, timeToMinutes("13:30"))?.id).toBe("m");
    expect(pickCurrentSlot(slots, timeToMinutes("22:00"))?.id).toBe("c");
  });
  it("antes del primer horario muestra el desayuno; sin horarios, nada", () => {
    expect(pickCurrentSlot(slots, timeToMinutes("06:00"))?.id).toBe("d");
    expect(pickCurrentSlot([], 600)).toBeNull();
  });
  it("con un solo horario (seed de desarrollo) siempre muestra ese", () => {
    expect(pickCurrentSlot([slots[1]], timeToMinutes("21:00"))?.id).toBe("d");
  });
  it("la hora es la de México, no la del servidor", () => {
    // 2026-12-02 01:00 UTC = 19:00 del 1 de diciembre en CDMX
    expect(nowMinutes("America/Mexico_City", new Date("2026-12-02T01:00:00Z"))).toBe(19 * 60);
  });
});

describe("semana del plan", () => {
  it("lunes = 0 y el lunes de la semana", () => {
    expect(weekdayIndex("2026-11-30")).toBe(0); // lunes
    expect(weekdayIndex("2026-12-06")).toBe(6); // domingo
    expect(mondayOf("2026-12-02")).toBe("2026-11-30");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });
  it("regla del día: una por día, se repiten si hay menos de 7", () => {
    expect(ruleOfTheDay(["a", "b", "c", "d", "e", "f", "g"], "2026-12-02")).toBe("c"); // miércoles
    expect(ruleOfTheDay(["única"], "2026-12-06")).toBe("única");
    expect(ruleOfTheDay([], "2026-12-02")).toBeNull();
  });
});

describe("textos de la tarjeta de receta", () => {
  it("etiquetas legibles", () => {
    expect(tagLabel("sin_chile")).toBe("Sin chile");
    expect(tagLabel("para_llevar")).toBe("Para llevar");
  });
  it("resumen de ingredientes con gramos en crudo", () => {
    expect(ingredientSummary([{ grams: 200, name: "Bistec de res magro" }, { grams: 150, name: "Nopal asado" }]))
      .toBe("200 g Bistec de res magro, 150 g Nopal asado");
  });
  it("porciones del usuario en un plan de hogar", () => {
    expect(servingsFor({ u1: 1.25 }, "u1")).toBe(1.25);
    expect(servingsFor({ u1: 1.25 }, "u2")).toBe(1);
    expect(servingsFor(null, "u1")).toBe(1);
    expect(servingsFor({ u1: -2 }, "u1")).toBe(1);
  });
});
