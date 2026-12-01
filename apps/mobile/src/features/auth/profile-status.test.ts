// Pruebas de la regla "perfil completo" que decide si el usuario va a /onboarding.
import { describe, expect, it } from "vitest";
import { isProfileComplete } from "./profile-status";

describe("isProfileComplete", () => {
  const completo = { sex: "male" as const, birthdate: "1980-05-10", height_cm: 175 };

  it("sin fila en profiles (usuario recién registrado) → incompleto", () => {
    expect(isProfileComplete(null)).toBe(false);
    expect(isProfileComplete(undefined)).toBe(false);
  });

  it("con sexo, fecha de nacimiento y estatura → completo", () => {
    expect(isProfileComplete(completo)).toBe(true);
  });

  it("si falta cualquiera de los tres campos → incompleto", () => {
    expect(isProfileComplete({ ...completo, sex: null })).toBe(false);
    expect(isProfileComplete({ ...completo, birthdate: null })).toBe(false);
    expect(isProfileComplete({ ...completo, height_cm: null })).toBe(false);
  });

  it("estatura 0 no es 'falta de dato': la regla solo mira nulos (el rango lo valida la base)", () => {
    // La migración tiene CHECK height_cm between 100 and 250; aquí solo se decide la navegación.
    expect(isProfileComplete({ ...completo, height_cm: 0 })).toBe(true);
  });
});
