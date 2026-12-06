// ============================================================
// Pruebas de PANTALLA de Progreso (Etapa 5): check-in aceptar/rechazar,
// pedir el check-in, gráficas (vacías, tocar un punto, ver datos),
// registrar medida y estados de pantalla.
// Los hooks de datos se sustituyen: aquí se prueba lo que ve y hace el usuario.
// ============================================================
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactElement } from "react";
import type { ProgressData } from "./use-progress";

const mockDecide = jest.fn();
const mockRequest = jest.fn();
let mockRequestData: unknown = undefined;
let mockProgress: { isPending: boolean; isError: boolean; error: unknown; data?: ProgressData; isRefetching: boolean; refetch: jest.Mock };
jest.mock("./use-progress", () => ({
  progressKey: (u: string) => ["progress", u],
  useProgress: () => mockProgress,
  useDecideCheckin: () => ({ mutate: mockDecide, isPending: false, isError: false, error: null }),
  useRequestCheckin: () => ({ mutate: mockRequest, isPending: false, isError: false, error: null, data: mockRequestData }),
}));
const mockInsert = jest.fn(async (_row: unknown) => ({ error: null }));
jest.mock("../../lib/supabase", () => ({ supabase: { from: () => ({ insert: mockInsert }) } }));
jest.mock("../auth/use-session", () => ({ useSessionValue: () => ({ user: { id: "u1" } }) }));
jest.mock("expo-router", () => ({ router: { push: jest.fn(), back: jest.fn() } }));

import Progreso from "../../../app/(tabs)/progreso";
import { MeasurementScreen } from "./MeasurementScreen";

const data = (over: Partial<ProgressData> = {}): ProgressData => ({
  userId: "u1", timeZone: "America/Mexico_City", today: "2026-12-06",
  weightRaw: [{ date: "2026-11-30", value: 95.8 }, { date: "2026-12-06", value: 95.0 }],
  weightTrend: [{ date: "2026-11-30", value: 95.8 }, { date: "2026-12-06", value: 95.7 }],
  waist: [{ date: "2026-11-30", value: 104 }, { date: "2026-12-06", value: 103 }],
  waistIndex: { ratio: 0.58, category: "riesgo_aumentado" },
  waistGoalCm: 89,
  strength: new Map([["ex-press", { name: "Press de banca mancuernas", points: [{ date: "2026-12-01", value: 34.7 }, { date: "2026-12-03", value: 36.4 }] }]]),
  pendingCheckin: { id: "c1", weekStart: "2026-11-30", changeKcal: -150, reason: "Bajamos 150 kcal/día según tu tendencia de la semana.", proposedKcal: 2122, currentKcal: 2272 },
  ...over,
});
const testClient = () => new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { gcTime: Infinity } } });
const withQuery = (ui: ReactElement) => <QueryClientProvider client={testClient()}>{ui}</QueryClientProvider>;

beforeEach(() => {
  mockDecide.mockClear(); mockRequest.mockClear(); mockInsert.mockClear(); mockRequestData = undefined;
  mockProgress = { isPending: false, isError: false, error: null, data: data(), isRefetching: false, refetch: jest.fn() };
});

describe("Check-in semanal", () => {
  it("muestra la propuesta tal cual (razón y cambio) y ACEPTAR la confirma", async () => {
    await render(<Progreso />);
    expect(screen.getByText("−150 kcal/día")).toBeTruthy();
    expect(screen.getByText("Bajamos 150 kcal/día según tu tendencia de la semana.")).toBeTruthy();
    expect(screen.getByText("Tu meta pasaría de 2,272 a 2,122 kcal. La proteína no cambia.")).toBeTruthy();
    await fireEvent.press(screen.getByText("Aceptar ajuste"));
    expect(mockDecide).toHaveBeenCalledWith({ checkinId: "c1", accept: true });
  });

  it("RECHAZAR conserva la meta actual", async () => {
    await render(<Progreso />);
    await fireEvent.press(screen.getByText("Mantener mi meta actual"));
    expect(mockDecide).toHaveBeenCalledWith({ checkinId: "c1", accept: false });
  });

  it("sin cambio de calorías: solo informa", async () => {
    mockProgress.data = data({ pendingCheckin: { id: "c2", weekStart: "2026-11-30", changeKcal: 0, reason: "Vas al ritmo esperado; mantenemos calorías.", proposedKcal: null, currentKcal: 2272 } });
    await render(<Progreso />);
    expect(screen.getByText("Vas al ritmo esperado; mantenemos calorías.")).toBeTruthy();
    expect(screen.queryByText("Aceptar ajuste")).toBeNull();
    await fireEvent.press(screen.getByText("Entendido"));
    expect(mockDecide).toHaveBeenCalledWith({ checkinId: "c2", accept: true });
  });

  it("sin check-in pendiente: se puede pedir y explica si faltan datos", async () => {
    mockProgress.data = data({ pendingCheckin: null });
    mockRequestData = { status: "omitido", reason: "datos insuficientes" };
    await render(<Progreso />);
    await fireEvent.press(screen.getByText("Revisar mi semana ahora"));
    expect(mockRequest).toHaveBeenCalled();
    expect(screen.getByText("Necesitas al menos 4 pesajes en las últimas 2 semanas.")).toBeTruthy();
  });
});

describe("Gráficas", () => {
  it("peso (tendencia), cintura con índice y meta, y fuerza", async () => {
    await render(<Progreso />);
    expect(screen.getByText("Tendencia: 95.7 kg (6 dic)")).toBeTruthy();
    expect(screen.getByText("Índice cintura/estatura: 0.58 · Riesgo aumentado")).toBeTruthy();
    expect(screen.getByText("Fuerza · Press de banca mancuernas")).toBeTruthy();
    expect(screen.getByText("Último: 36.4 kg (3 dic)")).toBeTruthy();
  });

  it("tocar la gráfica muestra el valor del punto más cercano", async () => {
    await render(<Progreso />);
    const weightChart = screen.getByLabelText(/^Peso: de 95.8 a 95.7 kg/);
    await fireEvent(weightChart, "responderGrant", { nativeEvent: { locationX: 0 } });
    expect(screen.getByText("30 nov · 95.8 kg")).toBeTruthy();
  });

  it("'Ver datos' muestra la tabla con los valores (accesibilidad)", async () => {
    mockProgress.data = data({ strength: new Map(), waist: [] });
    await render(<Progreso />);
    await fireEvent.press(screen.getByText("Ver datos"));
    expect(screen.getByText("95.7 kg")).toBeTruthy();
    expect(screen.getByText("Ocultar datos")).toBeTruthy();
  });

  it("sin datos: estados vacíos con instrucciones (no gráficas falsas)", async () => {
    mockProgress.data = data({ weightRaw: [], weightTrend: [], waist: [], waistIndex: null, strength: new Map(), pendingCheckin: null });
    await render(<Progreso />);
    expect(screen.getByText("Registra tu primer pesaje para ver tu tendencia.")).toBeTruthy();
    expect(screen.getByText("Registra tu cintura para ver cómo baja.")).toBeTruthy();
    expect(screen.getByText("Registra series con peso en Entrenar para ver tu fuerza.")).toBeTruthy();
  });

  it("estados de pantalla: cargando y sin conexión", async () => {
    mockProgress = { ...mockProgress, isPending: true, data: undefined };
    const { rerender } = await render(<Progreso />);
    expect(screen.getByText("Cargando tu progreso…")).toBeTruthy();
    mockProgress = { ...mockProgress, isPending: false, isError: true, error: new TypeError("Network request failed") };
    await rerender(<Progreso />);
    expect(screen.getByText("Sin conexión. Revisa tu internet e intenta de nuevo.")).toBeTruthy();
  });
});

describe("Registrar medida", () => {
  it("pide al menos peso o cintura y respeta los rangos de la base", async () => {
    await render(withQuery(<MeasurementScreen timeZone="America/Mexico_City" />));
    await fireEvent.press(screen.getByText("Guardar"));
    expect(screen.getByText("Escribe al menos tu peso o tu cintura.")).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText("Peso (kg)"), "20");
    await fireEvent.press(screen.getByText("Guardar"));
    expect(screen.getByText("El peso (kg) debe estar entre 30 y 350.")).toBeTruthy();
    expect(mockInsert).not.toHaveBeenCalled();
  });

  it("guarda la medida de hoy (zona del usuario)", async () => {
    await render(withQuery(<MeasurementScreen timeZone="America/Mexico_City" />));
    await fireEvent.changeText(screen.getByLabelText("Peso (kg)"), "95,2");
    await fireEvent.changeText(screen.getByLabelText("Cintura (cm)"), "102");
    await fireEvent.press(screen.getByText("Guardar"));
    expect(mockInsert).toHaveBeenCalledWith(expect.objectContaining({ user_id: "u1", weight_kg: 95.2, waist_cm: 102, body_fat_pct: null, source: "manual" }));
  });
});
