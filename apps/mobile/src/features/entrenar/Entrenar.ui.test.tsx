// ============================================================
// Pruebas de PANTALLA de la Etapa 4 (Jest + Testing Library):
//  - Sesión en vivo: carga sugerida, serie a la cola del teléfono con el
//    1RM de core, descanso y terminar sesión.
//  - Squash: con síntomas NO se registra y se muestra el mensaje;
//    sin síntomas se guarda con precheck_ok = true.
//  - Semana: hoy resaltado y aviso de pierna pesada tras squash.
// La cola usa almacenamiento en memoria (sin SecureStore ni red).
// ============================================================
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactElement } from "react";
import { e1rm } from "@chuleton/core";
import type { PlannedSession, WeekData } from "./use-week";

jest.mock("./sync", () => {
  const { createWorkoutQueue } = jest.requireActual<typeof import("./workout-queue")>("./workout-queue");
  const data = new Map<string, string>();
  return {
    mockData: data,
    workoutQueue: createWorkoutQueue({
      getItem: async (k: string) => data.get(k) ?? null,
      setItem: async (k: string, v: string) => { data.set(k, v); },
      removeItem: async (k: string) => { data.delete(k); },
    }),
    refreshPending: async () => undefined,
    syncNow: async () => ({ synced: 0, pendingSets: 0, status: "offline" }),
    usePendingSets: () => 0,
    useSyncStatus: () => "idle",
    useAutoSync: () => undefined,
  };
});
const mockInsert = jest.fn(async (_row: unknown) => ({ error: null }));
jest.mock("../../lib/supabase", () => ({ supabase: { from: () => ({ insert: mockInsert }) } }));
jest.mock("expo-router", () => ({ router: { push: jest.fn(), back: jest.fn() }, useLocalSearchParams: () => ({}) }));
let mockWeek: { isPending: boolean; isError: boolean; error: unknown; data?: WeekData; isRefetching: boolean; refetch: jest.Mock };
jest.mock("./use-week", () => ({ ...jest.requireActual<object>("./use-week"), useWeek: () => mockWeek }));

import { workoutQueue } from "./sync";
import { useLiveSession } from "./live-session";
import { LiveSessionScreen } from "./LiveSessionScreen";
import { SquashScreen } from "./SquashScreen";
import Entrenar from "../../../app/(tabs)/entrenar";

const USER = "00000000-0000-0000-0000-00000000000a";
const upper: PlannedSession = {
  id: "ses-upper", weekday: 2, focus: "Fuerza tren superior", isHighIntensity: false,
  exercises: [
    { id: "se1", exerciseId: "ex-press", name: "Press de banca mancuernas", pattern: "empuje", cues: "Escápulas juntas", videoUrl: null, model3d: null, sets: 2, repsMin: 8, repsMax: 10, targetRpe: 8, restSec: 90 },
    { id: "se2", exerciseId: "ex-remo", name: "Remo con mancuerna", pattern: "jalon", cues: null, videoUrl: null, model3d: null, sets: 1, repsMin: 8, repsMax: 10, targetRpe: null, restSec: 90 },
  ],
};
const legs: PlannedSession = {
  id: "ses-legs", weekday: 3, focus: "Pierna", isHighIntensity: false,
  exercises: [{ id: "se3", exerciseId: "ex-goblet", name: "Sentadilla goblet", pattern: "sentadilla", cues: null, videoUrl: null, model3d: null, sets: 4, repsMin: 8, repsMax: 10, targetRpe: 8, restSec: 120 }],
};
// 2026-12-01 es martes (weekday 2); 2026-12-02 miércoles (weekday 3)
const week = (over: Partial<WeekData> = {}): WeekData => ({
  userId: USER, timeZone: "America/Mexico_City", today: "2026-12-01", age: 44, programName: "Programa de ejemplo",
  sessions: [upper, legs], squashYesterday: false, ...over,
});
// gcTime infinito: React Query no deja temporizadores de limpieza que impidan a Jest terminar
const testClient = () => new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { gcTime: Infinity } } });
const withQuery = (ui: ReactElement) => <QueryClientProvider client={testClient()}>{ui}</QueryClientProvider>;

beforeEach(() => {
  mockInsert.mockClear();
  useLiveSession.setState({ workoutId: null, sessionId: null, userId: null, startedAt: null, exerciseIndex: 0, done: {}, restEndsAt: null });
  mockWeek = { isPending: false, isError: false, error: null, data: week(), isRefetching: false, refetch: jest.fn() };
});

describe("Sesión en vivo", () => {
  const history = new Map([["ex-press", [{ weightKg: 26, reps: 10 }, { weightKg: 28, reps: 9 }]]]);

  it("precarga la carga sugerida (core) y muestra 'Última vez'", async () => {
    await render(<LiveSessionScreen session={upper} userId={USER} history={history} />);
    expect(screen.getByText("Press de banca mancuernas")).toBeTruthy();
    expect(screen.getByText("Última vez: 28 kg × 9")).toBeTruthy();
    expect(screen.getByText("Carga sugerida: 28 kg (lo que lograste la última vez).")).toBeTruthy();
    expect(screen.getByText("Video: [DATO PENDIENTE]")).toBeTruthy();
  });

  it("con animación 3D muestra 'Ver cómo se hace (3D)' y abre el visor", async () => {
    const with3d: PlannedSession = { ...upper, exercises: [{ ...upper.exercises[0], model3d: "dumbbell-bench-press" }, upper.exercises[1]] };
    await render(<LiveSessionScreen session={with3d} userId={USER} history={history} />);
    expect(screen.queryByText("Video: [DATO PENDIENTE]")).toBeNull();
    await fireEvent.press(screen.getByText("Ver cómo se hace (3D)"));
    const { router } = jest.requireMock<{ router: { push: jest.Mock } }>("expo-router");
    expect(router.push).toHaveBeenCalledWith({ pathname: "/ejercicio-3d/[modelo]", params: { modelo: "dumbbell-bench-press", nombre: "Press de banca mancuernas" } });
  });

  it("registrar serie → se guarda en el teléfono con el 1RM de core y arranca el descanso", async () => {
    await render(<LiveSessionScreen session={upper} userId={USER} history={history} />);
    await fireEvent.changeText(screen.getByLabelText("Reps"), "9");
    await fireEvent.press(screen.getByText("Registrar serie 1"));

    const pending = await workoutQueue.pending();
    const entry = pending[useLiveSession.getState().workoutId!];
    expect(entry.workout.session_id).toBe("ses-upper");
    expect(entry.sets).toHaveLength(1);
    expect(entry.sets[0]).toMatchObject({ exercise_id: "ex-press", weight_kg: 28, reps: 9, rpe: 8, e1rm_kg: e1rm(28, 9) });
    expect(screen.getByText(/^Descanso 1:(30|29)$/)).toBeTruthy();
    expect(screen.getByText("Registrar serie 2")).toBeTruthy();
  });

  it("serie inválida no se guarda", async () => {
    await render(<LiveSessionScreen session={upper} userId={USER} history={history} />);
    await fireEvent.press(screen.getByText("Registrar serie 1"));
    expect(screen.getByText("Escribe las repeticiones (número entero).")).toBeTruthy();
  });

  it("completar ejercicios y terminar: la sesión queda con ended_at en la cola", async () => {
    await render(<LiveSessionScreen session={upper} userId={USER} history={new Map()} />);
    for (const label of ["Registrar serie 1", "Registrar serie 2"]) {
      await fireEvent.changeText(screen.getByLabelText("Reps"), "10");
      await fireEvent.press(screen.getByText(label));
    }
    await fireEvent.press(screen.getByText("Siguiente ejercicio"));
    expect(screen.getByText("Remo con mancuerna")).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText("kg"), ""); // peso corporal / sin carga
    await fireEvent.changeText(screen.getByLabelText("Reps"), "10");
    const workoutId = useLiveSession.getState().workoutId!;
    await fireEvent.press(screen.getByText("Registrar serie 1"));
    await fireEvent.press(screen.getByText("Ir a terminar"));
    await fireEvent.changeText(screen.getByLabelText("¿Qué tan dura fue la sesión? RPE 1–10 (opcional)"), "8");
    await fireEvent.press(screen.getByText("Terminar sesión"));

    const entry = (await workoutQueue.pending())[workoutId];
    expect(entry.workout.ended_at).toBeTruthy();
    expect(entry.workout.session_rpe).toBe(8);
    expect(entry.sets).toHaveLength(3);
    expect(entry.sets.find((s) => s.exercise_id === "ex-remo")?.e1rm_kg).toBeNull(); // sin peso no hay 1RM
  });
});

describe("Squash", () => {
  const answer = async (chest: string, air: string, dizzy: string) => {
    await fireEvent.press(screen.getByLabelText(`${chest}: Dolor de pecho`));
    await fireEvent.press(screen.getByLabelText(`${air}: Falta de aire fuera de lo normal`));
    await fireEvent.press(screen.getByLabelText(`${dizzy}: Mareo`));
  };

  it("con síntomas NO se registra el partido y se muestra el mensaje", async () => {
    await render(withQuery(<SquashScreen week={week()} />));
    await answer("Sí", "No", "No");
    await fireEvent.changeText(screen.getByLabelText("Duración (minutos)"), "45");
    await fireEvent.press(screen.getByText("Registrar partido"));
    expect(screen.getByText("No registramos el partido")).toBeTruthy();
    expect(screen.getByText("Hoy no juegues. Estos síntomas deben revisarse con un médico.")).toBeTruthy();
    expect(mockInsert).not.toHaveBeenCalled();
  });

  it("sin síntomas se guarda con precheck_ok y avisa de la pierna de mañana", async () => {
    await render(withQuery(<SquashScreen week={week()} />)); // hoy martes; mañana (miércoles) toca Pierna
    await answer("No", "No", "No");
    await fireEvent.changeText(screen.getByLabelText("Duración (minutos)"), "45");
    await fireEvent.press(screen.getByText("Registrar partido"));
    expect(mockInsert).toHaveBeenCalledWith(expect.objectContaining({
      user_id: USER, sport: "squash", played_on: "2026-12-01", duration_min: 45, precheck_ok: true,
    }));
    expect(screen.getByText("Partido registrado")).toBeTruthy();
    // 44 años: mensaje de calentamiento de core
    expect(screen.getByText("Calienta 10 minutos y para si sientes dolor de pecho o falta de aire.")).toBeTruthy();
    expect(screen.getByText(/Mañana: Ayer jugaste squash/)).toBeTruthy();
  });

  it("faltan respuestas de síntomas → no deja registrar", async () => {
    await render(withQuery(<SquashScreen week={week()} />));
    await fireEvent.press(screen.getByText("Registrar partido"));
    expect(screen.getByText("Contesta las 3 preguntas de síntomas.")).toBeTruthy();
    expect(mockInsert).not.toHaveBeenCalled();
  });
});

describe("Semana (pestaña Entrenar)", () => {
  it("muestra la semana con hoy resaltado y el botón de squash", async () => {
    await render(<Entrenar />);
    expect(screen.getByText("Martes · hoy")).toBeTruthy();
    expect(screen.getByText("Empezar sesión")).toBeTruthy();
    expect(screen.getAllByText("Descanso").length).toBe(5);
    expect(screen.getByText("Registrar partido de squash")).toBeTruthy();
  });

  it("pierna pesada el día después de squash → aviso", async () => {
    mockWeek.data = week({ today: "2026-12-02", squashYesterday: true }); // miércoles: Pierna
    await render(<Entrenar />);
    expect(screen.getByText(/Ayer jugaste squash/)).toBeTruthy();
  });

  it("sin programa → estado vacío; sin conexión → reintento", async () => {
    mockWeek.data = week({ sessions: [], programName: null });
    const { rerender } = await render(<Entrenar />);
    expect(screen.getByText("Aún no tienes programa")).toBeTruthy();
    mockWeek = { ...mockWeek, isError: true, error: new TypeError("Network request failed") };
    await rerender(<Entrenar />);
    expect(screen.getByText("Sin conexión. Revisa tu internet e intenta de nuevo.")).toBeTruthy();
  });
});
