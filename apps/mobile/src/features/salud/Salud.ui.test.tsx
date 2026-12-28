// ============================================================
// Pruebas de PANTALLA y sincronización de la Etapa 8 (Jest).
// El teléfono se simula con un HealthSource falso: así se prueba
// qué ve el usuario y qué se manda a sync_health, sin módulos nativos.
// Criterio clave: negar permisos NO rompe la app.
// ============================================================
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactElement } from "react";
import type { Availability, HealthSource } from "./health-source";
import type { RawHealth } from "./health-map";

// --- SecureStore en memoria ---
const mockStore = new Map<string, string>();
jest.mock("expo-secure-store", () => ({
  getItemAsync: async (k: string) => mockStore.get(k) ?? null,
  setItemAsync: async (k: string, v: string) => { mockStore.set(k, v); },
  deleteItemAsync: async (k: string) => { mockStore.delete(k); },
}));

// --- Supabase: solo el RPC ---
const mockRpc = jest.fn(async (_fn: string, _args: unknown): Promise<{ error: unknown }> => ({ error: null }));
jest.mock("../../lib/supabase", () => ({ supabase: { rpc: (fn: string, args: unknown) => mockRpc(fn, args) } }));
jest.mock("../auth/use-session", () => ({ useSessionValue: () => ({ user: { id: "u1" } }) }));
jest.mock("expo-router", () => ({ router: { push: jest.fn(), back: jest.fn() } }));

// --- Teléfono falso ---
const mockNowRaw: RawHealth = {
  stepsByDay: {}, sleep: [], restingHr: [], hrv: [], vo2max: [],
  weightKg: [{ at: new Date(), value: 82.4 }],
};
let mockAvailability: Availability;
const mockRequest = jest.fn(async () => true);
const mockRead = jest.fn(async (_s: Date, _e: Date, days: string[]): Promise<RawHealth> => ({ ...mockNowRaw, stepsByDay: { [days[days.length - 1]]: 5321 } }));
const mockSource: HealthSource = {
  source: "health_kit", label: "Salud (Apple)",
  availability: async () => mockAvailability,
  requestAccess: () => mockRequest(),
  read: (s, e, d) => mockRead(s, e, d),
};
let mockHasSource = true;
jest.mock("./health-source", () => ({ getHealthSource: () => (mockHasSource ? mockSource : null) }));

import Salud from "../../../app/salud";
import { HEALTH_ENABLED_KEY, HEALTH_LAST_SYNC_KEY, MIN_INTERVAL_MS, syncHealth } from "./health-sync";

const withQuery = (ui: ReactElement) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } })}>{ui}</QueryClientProvider>
);

beforeEach(() => {
  mockStore.clear();
  mockRpc.mockClear(); mockRpc.mockImplementation(async () => ({ error: null }));
  mockRequest.mockClear(); mockRequest.mockImplementation(async () => true);
  mockRead.mockClear();
  mockAvailability = "available";
  mockHasSource = true;
});

describe("Pantalla Datos del reloj", () => {
  it("explica qué se lee y para qué ANTES de pedir permiso", async () => {
    await render(withQuery(<Salud />));
    expect(await screen.findByText("Datos del reloj")).toBeTruthy();
    expect(screen.getByText("Pasos")).toBeTruthy();
    expect(screen.getByText("VO2máx")).toBeTruthy();
    expect(screen.getByText(/nunca escribimos/)).toBeTruthy();
    expect(screen.getByText(/\[TEXTO LEGAL PENDIENTE\]/)).toBeTruthy();
    expect(mockRequest).not.toHaveBeenCalled(); // no se pide nada solo por abrir
  });

  it("conectar → permiso → sincroniza con sync_health (solo días con dato)", async () => {
    await render(withQuery(<Salud />));
    await fireEvent.press(await screen.findByText("Conectar con Salud de Apple"));
    expect(mockRequest).toHaveBeenCalledTimes(1);
    expect(mockRpc).toHaveBeenCalledTimes(1);
    const [fn, args] = mockRpc.mock.calls[0] as [string, { p_source: string; p_days: { day: string; steps?: number; weight_kg?: number }[] }];
    expect(fn).toBe("sync_health");
    expect(args.p_source).toBe("health_kit");
    expect(args.p_days).toHaveLength(1);
    expect(args.p_days[0]).toMatchObject({ steps: 5321, weight_kg: 82.4 });
    expect(await screen.findByText("Listo: 1 día con datos.")).toBeTruthy();
    expect(mockStore.get(HEALTH_ENABLED_KEY)).toBe("1");
    expect(screen.getByText("Sincronizar ahora")).toBeTruthy();
  });

  it("negar permisos no rompe nada: aviso, sin sincronizar y sin activar", async () => {
    mockRequest.mockImplementation(async () => false);
    await render(withQuery(<Salud />));
    await fireEvent.press(await screen.findByText("Conectar con Salud de Apple"));
    expect(await screen.findByText(/No diste permiso/)).toBeTruthy();
    expect(mockRpc).not.toHaveBeenCalled();
    expect(mockStore.has(HEALTH_ENABLED_KEY)).toBe(false);
  });

  it("dispositivo sin datos de salud → aviso y sin botón de conectar", async () => {
    mockAvailability = "unsupported";
    await render(withQuery(<Salud />));
    expect(await screen.findByText(/no tiene datos de salud disponibles/)).toBeTruthy();
    expect(screen.queryByText(/Conectar con/)).toBeNull();
  });

  it("sin consentimiento de salud → mensaje claro", async () => {
    mockRpc.mockImplementation(async () => ({ error: { message: "Se requiere consentimiento de datos de salud (LFPDPPP)" } }));
    await render(withQuery(<Salud />));
    await fireEvent.press(await screen.findByText("Conectar con Salud de Apple"));
    expect(await screen.findByText(/Falta tu consentimiento/)).toBeTruthy();
  });

  it("dejar de leer → se desactiva y lo guardado se conserva", async () => {
    mockStore.set(HEALTH_ENABLED_KEY, "1");
    await render(withQuery(<Salud />));
    await fireEvent.press(await screen.findByText("Dejar de leer"));
    expect(await screen.findByText(/Dejamos de leer/)).toBeTruthy();
    expect(mockStore.has(HEALTH_ENABLED_KEY)).toBe(false);
  });
});

describe("syncHealth", () => {
  it("desactivado → no lee nada del teléfono", async () => {
    expect(await syncHealth()).toEqual({ status: "skipped" });
    expect(mockRead).not.toHaveBeenCalled();
  });

  it("máximo una vez cada 15 min, salvo 'Sincronizar ahora'", async () => {
    mockStore.set(HEALTH_ENABLED_KEY, "1");
    const t0 = new Date("2026-12-02T18:00:00Z");
    expect((await syncHealth({ now: t0 })).status).toBe("ok");
    expect(mockStore.get(HEALTH_LAST_SYNC_KEY)).toBe(t0.toISOString());
    expect(await syncHealth({ now: new Date(t0.getTime() + MIN_INTERVAL_MS - 1000) })).toEqual({ status: "skipped" });
    expect((await syncHealth({ now: new Date(t0.getTime() + 60000), force: true })).status).toBe("ok");
    expect(mockRead).toHaveBeenCalledTimes(2);
  });

  it("sin conexión → offline (sin marcar como sincronizado)", async () => {
    mockStore.set(HEALTH_ENABLED_KEY, "1");
    mockRpc.mockImplementation(async () => ({ error: new TypeError("Network request failed") }));
    expect(await syncHealth({ force: true })).toEqual({ status: "offline" });
    expect(mockStore.has(HEALTH_LAST_SYNC_KEY)).toBe(false);
  });

  it("sin datos en el teléfono → no llama a la base", async () => {
    mockStore.set(HEALTH_ENABLED_KEY, "1");
    mockRead.mockImplementationOnce(async () => ({ stepsByDay: {}, sleep: [], restingHr: [], hrv: [], vo2max: [], weightKg: [] }));
    expect(await syncHealth({ force: true })).toEqual({ status: "ok", days: 0 });
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it("plataforma sin salud (web) → unsupported", async () => {
    mockHasSource = false;
    expect(await syncHealth({ force: true })).toEqual({ status: "unsupported" });
  });
});
