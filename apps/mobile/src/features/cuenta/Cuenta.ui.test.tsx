// ============================================================
// Pruebas de PANTALLA de la Etapa 10 (Jest): exportar y borrar cuenta.
// Supabase, archivos y hoja de compartir SIMULADOS (sin red).
// El borrado real en todas las tablas lo prueba 99_zz_cuenta_test.sql.
// ============================================================
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { FunctionsFetchError, FunctionsHttpError } from "@supabase/supabase-js";

// --- Supabase falso ---
let mockRpcResult: { data: unknown; error: unknown } = { data: { user_id: "u1" }, error: null };
let mockInvokeError: unknown = null;
const mockInvoke = jest.fn(async (_name: string, _opts: unknown) => ({ data: mockInvokeError ? null : { ok: true }, error: mockInvokeError }));
const mockSignOut = jest.fn(async (_opts?: unknown) => ({ error: null }));
jest.mock("../../lib/supabase", () => ({
  supabase: {
    rpc: async () => mockRpcResult,
    functions: { invoke: (name: string, opts: unknown) => mockInvoke(name, opts) },
    auth: { signOut: (opts?: unknown) => mockSignOut(opts) },
  },
}));

// --- Archivo y hoja de compartir falsos ---
const mockWrite = jest.fn(async (_c: string) => undefined);
const mockShare = jest.fn(async (_uri: string, _o?: unknown) => undefined);
jest.mock("expo-file-system", () => ({
  Paths: { cache: "cache" },
  File: class { exists = false; uri = "file:///cache/chuleton-mis-datos.json"; create() {} delete() {} write(c: string) { return mockWrite(c); } },
}));
jest.mock("expo-sharing", () => ({ shareAsync: (uri: string, o?: unknown) => mockShare(uri, o) }));

const mockLogOutPurchases = jest.fn(async () => undefined);
jest.mock("../suscripcion/purchases", () => ({ logOutPurchases: () => mockLogOutPurchases() }));
jest.mock("expo-router", () => ({ router: { back: jest.fn(), push: jest.fn() } }));

import BorrarCuenta from "../../../app/borrar-cuenta";
import { exportMyData } from "./account";

beforeEach(() => {
  jest.clearAllMocks();
  mockRpcResult = { data: { user_id: "u1", "profiles.id": [{ id: "u1" }] }, error: null };
  mockInvokeError = null;
});

describe("Exportar mis datos", () => {
  it("escribe el JSON de export_my_data y abre la hoja de compartir", async () => {
    expect(await exportMyData()).toEqual({ ok: true });
    expect(JSON.parse(mockWrite.mock.calls[0][0])).toEqual(mockRpcResult.data);
    expect(mockShare).toHaveBeenCalledWith("file:///cache/chuleton-mis-datos.json", expect.objectContaining({ mimeType: "application/json" }));
  });

  it("sin conexión lo dice y no crea archivo", async () => {
    mockRpcResult = { data: null, error: { message: "TypeError: Network request failed" } };
    expect(await exportMyData()).toMatchObject({ ok: false, kind: "offline" });
    expect(mockWrite).not.toHaveBeenCalled();
  });
});

describe("Borrar mi cuenta", () => {
  it("el botón queda bloqueado hasta escribir BORRAR", async () => {
    await render(<BorrarCuenta />);
    const button = screen.getByRole("button", { name: "Borrar mi cuenta para siempre" });
    expect(button.props.accessibilityState).toMatchObject({ disabled: true });
    await fireEvent.press(button);
    expect(mockInvoke).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByLabelText("Escribe BORRAR para confirmar"), "borrar");
    expect(screen.getByRole("button", { name: "Borrar mi cuenta para siempre" }).props.accessibilityState).toMatchObject({ disabled: true });
  });

  it("con BORRAR llama a delete-account y limpia la sesión local", async () => {
    await render(<BorrarCuenta />);
    await fireEvent.changeText(screen.getByLabelText("Escribe BORRAR para confirmar"), "BORRAR");
    await fireEvent.press(screen.getByRole("button", { name: "Borrar mi cuenta para siempre" }));
    expect(mockInvoke).toHaveBeenCalledWith("delete-account", { body: { confirm: "BORRAR" } });
    expect(mockLogOutPurchases).toHaveBeenCalled();
    expect(mockSignOut).toHaveBeenCalledWith({ scope: "local" });
  });

  it("avisa que la suscripción de la tienda no se cancela sola", async () => {
    await render(<BorrarCuenta />);
    expect(screen.getByText(/borrar la cuenta no cancela el cobro/)).toBeTruthy();
  });

  it("si el servidor falla muestra su mensaje y NO cierra la sesión", async () => {
    mockInvokeError = new FunctionsHttpError(new Response(JSON.stringify({ error: "No pudimos borrar tu cuenta. Intenta en unos minutos." }), { status: 500 }));
    await render(<BorrarCuenta />);
    await fireEvent.changeText(screen.getByLabelText("Escribe BORRAR para confirmar"), "BORRAR");
    await fireEvent.press(screen.getByRole("button", { name: "Borrar mi cuenta para siempre" }));
    expect(await screen.findByText("No pudimos borrar tu cuenta. Intenta en unos minutos.")).toBeTruthy();
    expect(mockSignOut).not.toHaveBeenCalled();
  });

  it("sin conexión lo dice y NO cierra la sesión", async () => {
    mockInvokeError = new FunctionsFetchError(new Error("Network request failed"));
    await render(<BorrarCuenta />);
    await fireEvent.changeText(screen.getByLabelText("Escribe BORRAR para confirmar"), "BORRAR");
    await fireEvent.press(screen.getByRole("button", { name: "Borrar mi cuenta para siempre" }));
    expect(await screen.findByText(/Sin conexión/)).toBeTruthy();
    expect(mockSignOut).not.toHaveBeenCalled();
  });
});
