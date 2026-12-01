// Pruebas de las partes puras de sign-in.ts (validación y mensajes de error).
// Los módulos nativos (Apple, Google, Supabase) se sustituyen: aquí no hay teléfono.
import { describe, expect, it, vi } from "vitest";

vi.mock("react-native", () => ({ Platform: { OS: "ios" } }));
vi.mock("expo-apple-authentication", () => ({}));
vi.mock("@react-native-google-signin/google-signin", () => ({}));
vi.mock("../../lib/supabase", () => ({ supabase: {} }));

const { authErrorMessage, validateEmailForm } = await import("./sign-in");

describe("validateEmailForm", () => {
  it("rechaza correos mal escritos", () => {
    expect(validateEmailForm("isra", "secreta123")).toBe("Escribe un correo válido.");
    expect(validateEmailForm("isra@correo", "secreta123")).toBe("Escribe un correo válido.");
  });
  it("pide la contraseña", () => {
    expect(validateEmailForm("isra@correo.mx", "")).toBe("Escribe tu contraseña.");
  });
  it("acepta correo válido con espacios alrededor", () => {
    expect(validateEmailForm("  isra@correo.mx ", "secreta123")).toBeNull();
  });
});

describe("authErrorMessage", () => {
  const err = (code: string | undefined, message = "x") => ({ code, message, name: "AuthApiError" });
  it("traduce los códigos conocidos de Supabase", () => {
    expect(authErrorMessage(err("invalid_credentials"))).toBe("Correo o contraseña incorrectos.");
    expect(authErrorMessage(err("user_already_exists"))).toBe("Ya existe una cuenta con ese correo. Inicia sesión.");
  });
  it("reconoce la falta de conexión", () => {
    expect(authErrorMessage({ code: undefined, message: "Network request failed", name: "AuthRetryableFetchError" }))
      .toBe("Sin conexión. Revisa tu internet e intenta de nuevo.");
  });
  it("código desconocido → mensaje genérico, sin filtrar detalles técnicos", () => {
    expect(authErrorMessage(err("algo_raro", "stack interno"))).toBe("No pudimos iniciar sesión. Intenta de nuevo.");
  });
});
