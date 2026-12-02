// ============================================================
// Pruebas de PANTALLA del onboarding (Jest + Testing Library).
// Cubren los criterios de aceptación de la Etapa 2 vistos por el usuario:
//  - sin consentimientos no se puede avanzar
//  - con PAR-Q+ "referir" aparece el aviso de valoración médica
// Supabase y la navegación se sustituyen: aquí no hay red ni teléfono.
// ============================================================
import { describe, expect, it, jest, beforeEach } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactElement } from "react";

jest.mock("../../lib/supabase", () => ({ supabase: { functions: { invoke: jest.fn() } } }));
jest.mock("expo-router", () => ({ router: { push: jest.fn(), back: jest.fn() } }));

import Onboarding from "../../../app/onboarding/index";
import { StepResult } from "./StepResult";
import { useDraftStore } from "./draft";

const withQuery = (ui: ReactElement) => (
  <QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>
);

describe("Onboarding · consentimientos (D-22)", () => {
  beforeEach(() => useDraftStore.getState().reset());

  it("el primer paso son los consentimientos y sin aceptarlos no avanza", async () => {
    await render(withQuery(<Onboarding />));
    expect(screen.getByText("Tu privacidad")).toBeTruthy();
    expect(screen.getByText("Paso 1 de 8")).toBeTruthy();

    await fireEvent.press(screen.getByText("Continuar"));
    // Sigue en el mismo paso y muestra por qué
    expect(screen.getByText("Tu privacidad")).toBeTruthy();
    expect(screen.getByText("Necesitas aceptar el aviso de privacidad para continuar.")).toBeTruthy();
  });

  it("aceptando los 3 obligatorios (sin marketing) pasa al objetivo", async () => {
    await render(withQuery(<Onboarding />));
    await fireEvent.press(screen.getByText("Acepto el Aviso de privacidad"));
    await fireEvent.press(screen.getByText("Acepto los Términos y condiciones"));
    // Con solo 2 de 3 todavía no avanza
    await fireEvent.press(screen.getByText("Continuar"));
    expect(screen.getByText("Necesitas autorizar el uso de tus datos de salud para calcular tu plan.")).toBeTruthy();

    await fireEvent.press(screen.getByText("Autorizo el uso de mis datos de salud para calcular y ajustar mi plan"));
    await fireEvent.press(screen.getByText("Continuar"));
    expect(screen.getByText("¿Qué quieres lograr?")).toBeTruthy();
    expect(screen.getByText("Paso 2 de 8")).toBeTruthy();
  });
});

describe("Resultado del plan", () => {
  const targets = { kcal: 2272, proteinG: 172, fatG: 68, carbsG: 241, reason: "Plan inicial para perder grasa." };

  it('PAR-Q+ "referir" → aviso de valoración médica y seguimientos visibles', async () => {
    const result = {
      targets,
      parq: { result: "referir" as const, followUps: ["chest_pain" as const], message: "Antes de entrenar con intensidad, consulta a tu médico." },
    };
    await render(<StepResult result={result} onContinue={() => undefined} />);
    expect(screen.getByText("Antes de entrenar, consulta a tu médico")).toBeTruthy();
    expect(screen.getByText("Daremos seguimiento a:")).toBeTruthy();
    // Las cifras se muestran tal cual llegan del servidor
    expect(screen.getByText("172 g")).toBeTruthy();
  });

  it('PAR-Q+ "apto" → sin aviso médico', async () => {
    const result = { targets, parq: { result: "apto" as const, followUps: [], message: "Puedes empezar el programa." } };
    await render(<StepResult result={result} onContinue={() => undefined} />);
    expect(screen.queryByText("Antes de entrenar, consulta a tu médico")).toBeNull();
    expect(screen.getByText("Puedes empezar el programa.")).toBeTruthy();
  });
});
