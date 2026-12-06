// ============================================================
// Pruebas de PANTALLA de Hoy y de "Registrar comida" (Jest + Testing Library).
// Los datos se sustituyen en los hooks (useToday, useLogFood, useFoodSearch):
// aquí se prueba lo que VE y HACE el usuario, no la red.
// ============================================================
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { dayNutrition } from "@chuleton/core";
import type { TodayData } from "./use-today";

const mockMutate = jest.fn();
let mockToday: { isPending: boolean; isError: boolean; error: unknown; data?: TodayData; isRefetching: boolean; refetch: jest.Mock };
let mockSearch: { data?: unknown[]; isFetching: boolean; isError: boolean; error: unknown };

jest.mock("./use-today", () => ({ useToday: () => mockToday, todayKey: (u: string) => ["today", u] }));
jest.mock("./use-log-food", () => ({
  useLogFood: () => ({ mutate: mockMutate, isPending: false, isError: false, error: null, variables: undefined }),
}));
jest.mock("./use-food-search", () => ({ MIN_SEARCH_LENGTH: 2, useFoodSearch: () => mockSearch }));
// La tarjeta de tienda se prueba aparte (Tienda.ui.test.tsx); aquí no aparece
jest.mock("../tienda/StoreNudge", () => ({ StoreNudge: () => null }));
jest.mock("expo-router", () => ({ router: { push: jest.fn(), back: jest.fn() } }));

import Hoy from "../../../app/(tabs)/index";
import { FoodSearchScreen } from "./FoodSearchScreen";

const target = { kcal: 2300, proteinG: 170, steps: 8000, waterMl: 2500 };
const bistec = {
  id: "r1", title: "Bistec a la mexicana con nopales", whyItWorks: "El desayuno de rancho de siempre.",
  tags: ["sin_chile"], ingredients: "200 g Bistec de res magro, 150 g Nopal asado", macros: null, servings: 1, logged: false,
};
const baseData = (over: Partial<TodayData> = {}): TodayData => ({
  userId: "u1", timeZone: "America/Mexico_City", today: "2026-12-02", target,
  nutrition: dayNutrition(target, [{ kcal: 1180, proteinG: 96 }]), steps: 5420, waterMl: 2500,
  slot: { meal: "desayuno", atTime: "08:00:00", options: [bistec] }, hasPlan: true,
  rule: "Cocina cerrada después de cenar.", ...over,
});

beforeEach(() => {
  mockMutate.mockClear();
  mockToday = { isPending: false, isError: false, error: null, data: baseData(), isRefetching: false, refetch: jest.fn() };
  mockSearch = { data: undefined, isFetching: false, isError: false, error: null };
});

describe("Hoy", () => {
  it("muestra kcal restantes, barras, la receta del plan y la regla de la semana", async () => {
    await render(<Hoy />);
    expect(screen.getByText("1,120")).toBeTruthy(); // 2,300 − 1,180
    expect(screen.getByText("kcal restantes")).toBeTruthy();
    expect(screen.getByText("96 / 170 g")).toBeTruthy();
    expect(screen.getByText("5,420 / 8,000")).toBeTruthy();
    expect(screen.getByText("Desayuno · 08:00")).toBeTruthy();
    expect(screen.getByText("Elige 1 de 1")).toBeTruthy();
    expect(screen.getByText("Bistec a la mexicana con nopales")).toBeTruthy();
    expect(screen.getByText("Sugerida")).toBeTruthy();
    expect(screen.getByText("Sin chile")).toBeTruthy();
    // La receta del seed no tiene cifras: no se inventan
    expect(screen.getByText("Cifras: [DATO PENDIENTE]")).toBeTruthy();
    expect(screen.getByText(/Cocina cerrada después de cenar/)).toBeTruthy();
  });

  it('"Lo comí" registra la receta del plan en un toque', async () => {
    await render(<Hoy />);
    await fireEvent.press(screen.getByText("Lo comí"));
    expect(mockMutate).toHaveBeenCalledWith({
      userId: "u1", day: "2026-12-02", meal: "desayuno", source: { recipeId: "r1" }, servings: 1, method: "plan", macros: null,
    });
  });

  it("una receta ya registrada no se puede registrar dos veces", async () => {
    mockToday.data = baseData({ slot: { meal: "desayuno", atTime: "08:00:00", options: [{ ...bistec, logged: true }] } });
    await render(<Hoy />);
    await fireEvent.press(screen.getByText("Registrada"));
    expect(mockMutate).not.toHaveBeenCalled();
  });

  it("pasarse de la meta se dice tal cual", async () => {
    mockToday.data = baseData({ nutrition: dayNutrition(target, [{ kcal: 2500, proteinG: 180 }]) });
    await render(<Hoy />);
    expect(screen.getByText("200")).toBeTruthy();
    expect(screen.getByText("kcal de más")).toBeTruthy();
  });

  it("estado vacío: sin plan esta semana", async () => {
    mockToday.data = baseData({ slot: null, hasPlan: false, rule: null });
    await render(<Hoy />);
    expect(screen.getByText("Tu menú de esta semana aún no está listo.")).toBeTruthy();
    expect(screen.getByText("Registrar otra comida")).toBeTruthy();
  });

  it("estados: cargando, sin conexión (con reintento) y error", async () => {
    mockToday = { ...mockToday, isPending: true, data: undefined };
    const { rerender } = await render(<Hoy />);
    expect(screen.getByText("Cargando tu día…")).toBeTruthy();

    mockToday = { ...mockToday, isPending: false, isError: true, error: new TypeError("Network request failed") };
    await rerender(<Hoy />);
    expect(screen.getByText("Sin conexión. Revisa tu internet e intenta de nuevo.")).toBeTruthy();
    await fireEvent.press(screen.getByText("Reintentar"));
    expect(mockToday.refetch).toHaveBeenCalled();

    mockToday = { ...mockToday, error: new Error("500") };
    await rerender(<Hoy />);
    expect(screen.getByText("No pudimos cargar tu día. Intenta de nuevo.")).toBeTruthy();
  });
});

describe("Registrar comida (búsqueda)", () => {
  const pechuga = { id: "f1", name: "Pechuga de pollo sin piel", brand: null, portion_desc: "100 g crudo", kcal: 110, protein_g: 23, carbs_g: 0, fat_g: 1.5 };

  it("pide al menos 2 letras y avisa cuando no hay resultados", async () => {
    const { rerender } = await render(<FoodSearchScreen />);
    expect(screen.getByText("Escribe al menos 2 letras. Ej. pollo, tortilla, nopal.")).toBeTruthy();
    mockSearch = { ...mockSearch, data: [] };
    await fireEvent.changeText(screen.getByLabelText("Buscar alimento"), "xyz");
    await rerender(<FoodSearchScreen />);
    expect(screen.getByText(/No encontramos ese alimento/)).toBeTruthy();
  });

  it("elegir un alimento, 2 porciones → registra con cifras de core", async () => {
    mockSearch = { ...mockSearch, data: [pechuga] };
    await render(<FoodSearchScreen />);
    await fireEvent.changeText(screen.getByLabelText("Buscar alimento"), "pollo");
    await fireEvent.press(screen.getByText("Pechuga de pollo sin piel"));
    await fireEvent.changeText(screen.getByLabelText("Porciones"), "2");
    // La comida en curso de Hoy viene preseleccionada (desayuno)
    expect(screen.getByText("Sumará 220 kcal y 46 g de proteína.")).toBeTruthy();
    await fireEvent.press(screen.getByText("Registrar"));
    expect(mockMutate).toHaveBeenCalledWith(
      { userId: "u1", day: "2026-12-02", meal: "desayuno", source: { foodId: "f1" }, servings: 2, method: "busqueda",
        macros: { kcal: 220, proteinG: 46, carbsG: 0, fatG: 3 } },
      expect.anything(),
    );
  });

  it("porciones inválidas no dejan registrar", async () => {
    mockSearch = { ...mockSearch, data: [pechuga] };
    await render(<FoodSearchScreen />);
    await fireEvent.changeText(screen.getByLabelText("Buscar alimento"), "pollo");
    await fireEvent.press(screen.getByText("Pechuga de pollo sin piel"));
    await fireEvent.changeText(screen.getByLabelText("Porciones"), "0");
    expect(screen.getByText("Escribe cuántas porciones (ej. 1 o 1.5).")).toBeTruthy();
    await fireEvent.press(screen.getByText("Registrar"));
    expect(mockMutate).not.toHaveBeenCalled();
  });
});
