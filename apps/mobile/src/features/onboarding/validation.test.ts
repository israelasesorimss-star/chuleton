// Pruebas de las validaciones del onboarding y del cuerpo que se envía al servidor.
import { describe, expect, it } from "vitest";
import { EMPTY_DRAFT, type OnboardingDraft } from "./draft";
import { birthdateIso, draftAge, parseDecimal, RANGES, STEPS, validateStep } from "./validation";
import { buildRequest } from "./build-request";

const HOY = new Date("2026-12-01T12:00:00Z");

// Un borrador completo y válido (datos del prototipo: 178 cm, 95.5 kg, 104 cm)
const valido: OnboardingDraft = {
  ...EMPTY_DRAFT,
  goal: "perder_grasa",
  displayName: " Isra ",
  consents: { privacidad: true, terminos: true, datos_salud: true, marketing: false },
  sex: "male",
  birthDay: "15",
  birthMonth: "6",
  birthYear: "1982",
  heightCm: "178",
  weightKg: "95,5",
  waistCm: "104",
  parq: {
    heart_condition_or_high_bp: false, chest_pain: false, dizziness_or_fainting: false, other_chronic_condition: false,
    chronic_medication: false, bone_joint_problem: false, supervised_activity_advised: false,
  },
  usesGlp1: false,
  activity: "moderado",
  level: "intermedio",
};

describe("parseDecimal y fecha", () => {
  it("acepta coma o punto decimal y rechaza texto", () => {
    expect(parseDecimal("95,5")).toBe(95.5);
    expect(parseDecimal(" 178 ")).toBe(178);
    expect(parseDecimal("")).toBeNull();
    expect(parseDecimal("1e3")).toBeNull();
    expect(parseDecimal("-5")).toBeNull();
  });
  it("rechaza fechas que no existen", () => {
    expect(birthdateIso({ birthDay: "31", birthMonth: "2", birthYear: "1980" })).toBeNull();
    expect(birthdateIso({ birthDay: "29", birthMonth: "2", birthYear: "1984" })).toBe("1984-02-29");
    expect(birthdateIso({ birthDay: "", birthMonth: "1", birthYear: "1980" })).toBeNull();
  });
});

describe("validateStep", () => {
  it("un borrador completo pasa todos los pasos", () => {
    for (const step of ["objetivo", "consentimientos", "datos_corporales", "parq", "historial_salud", "actividad", "alimentacion", "estilo_vida"] as const) {
      expect(validateStep(step, valido, HOY)).toEqual({});
    }
  });

  it("sin consentimiento de datos de salud NO avanza", () => {
    const d = { ...valido, consents: { ...valido.consents, datos_salud: false } };
    expect(validateStep("consentimientos", d, HOY).consents).toMatch(/datos de salud/);
  });
  it("marketing es opcional", () => {
    expect(validateStep("consentimientos", { ...valido, consents: { ...valido.consents, marketing: false } }, HOY)).toEqual({});
  });

  it("rangos de los CHECK de la base: estatura 100–250, peso 30–350, cintura 40–250", () => {
    expect(validateStep("datos_corporales", { ...valido, heightCm: "99" }, HOY).heightCm).toBeDefined();
    expect(validateStep("datos_corporales", { ...valido, heightCm: "250" }, HOY).heightCm).toBeUndefined();
    expect(validateStep("datos_corporales", { ...valido, weightKg: "29.9" }, HOY).weightKg).toBeDefined();
    expect(validateStep("datos_corporales", { ...valido, waistCm: "251" }, HOY).waistCm).toBeDefined();
  });
  it("% de grasa opcional, pero < 70 porque Katch-McArdle no acepta 70", () => {
    expect(validateStep("datos_corporales", { ...valido, bodyFatPct: "" }, HOY).bodyFatPct).toBeUndefined();
    expect(validateStep("datos_corporales", { ...valido, bodyFatPct: "25" }, HOY).bodyFatPct).toBeUndefined();
    expect(validateStep("datos_corporales", { ...valido, bodyFatPct: "70" }, HOY).bodyFatPct).toBeDefined();
    expect(RANGES.bodyFatPct[1]).toBeLessThan(70);
  });
  it("los consentimientos son el PRIMER paso (D-22)", () => {
    expect(STEPS[0]).toBe("consentimientos");
  });
  it("edad permitida 16–100 (D-23): 15 años no, 16 sí", () => {
    // HOY = 2026-12-01 → nacido 2010-12-01 tiene 16; 2010-12-02 aún tiene 15
    expect(validateStep("datos_corporales", { ...valido, birthDay: "2", birthMonth: "12", birthYear: "2010" }, HOY).birthdate).toMatch(/entre 16 y 100/);
    expect(validateStep("datos_corporales", { ...valido, birthDay: "1", birthMonth: "12", birthYear: "2010" }, HOY).birthdate).toBeUndefined();
    expect(draftAge({ birthDay: "1", birthMonth: "12", birthYear: "2010" }, HOY)).toBe(16);
  });
  it("edad fuera de rango o fecha inválida", () => {
    expect(validateStep("datos_corporales", { ...valido, birthYear: "1900" }, HOY).birthdate).toMatch(/entre 16 y 100/);
    expect(validateStep("datos_corporales", { ...valido, birthDay: "31", birthMonth: "4" }, HOY).birthdate).toMatch(/válida/);
  });

  it("PAR-Q+ exige las 7 respuestas (un 'no' cuenta como respuesta)", () => {
    const { chest_pain: _omitida, ...seis } = valido.parq;
    expect(validateStep("parq", { ...valido, parq: seis }, HOY).parq).toBeDefined();
  });
  it("GLP-1 se tiene que contestar; condiciones y medicamentos son opcionales", () => {
    expect(validateStep("historial_salud", { ...valido, usesGlp1: null }, HOY).usesGlp1).toBeDefined();
  });
  it("estilo de vida: estrés entero 1–10, sueño 0–24", () => {
    expect(validateStep("estilo_vida", { ...valido, stress1to10: "11" }, HOY).stress1to10).toBeDefined();
    expect(validateStep("estilo_vida", { ...valido, stress1to10: "7.5" }, HOY).stress1to10).toBeDefined();
    expect(validateStep("estilo_vida", { ...valido, sleepHours: "7,5" }, HOY)).toEqual({});
  });
});

describe("buildRequest (contrato con onboarding-complete)", () => {
  it("arma el cuerpo con tipos correctos", () => {
    const body = buildRequest(valido, HOY)!;
    expect(body.profile).toEqual({
      display_name: "Isra", sex: "male", birthdate: "1982-06-15", height_cm: 178, goal: "perder_grasa", level: "intermedio",
    });
    expect(body.body).toEqual({ weight_kg: 95.5, waist_cm: 104 }); // sin body_fat_pct si no lo dio
    expect(Object.keys(body.parq)).toHaveLength(7);
    expect(body.consents.version).toBeTruthy();
    expect(body.conditions).toEqual([]);
    // Las llaves internas del borrador (camelCase) nunca viajan: solo columnas de la base
    expect(JSON.stringify(body)).not.toMatch(/whoCooks|familyHistory|sleepHours|stress1to10|dailySteps/);
  });
  it("bloques 4–7 → lifestyle_profiles: vacío = null, números convertidos", () => {
    const body = buildRequest({ ...valido, sleepHours: "6,5", stress1to10: "7", dailySteps: "8000", sports: " squash ", devices: ["Báscula inteligente"] }, HOY)!;
    expect(body.lifestyle).toEqual({
      family_history: null, sports: "squash", usual_daily_steps: 8000, work_type: null, meal_times: null, who_cooks: null,
      food_restrictions: null, food_budget_note: null, sleep_hours: 6.5, stress_1_10: 7, devices: ["Báscula inteligente"],
    });
  });
  it("con GLP-1 crea una fila de condiciones", () => {
    const body = buildRequest({ ...valido, usesGlp1: true, medication: " semaglutida " }, HOY)!;
    expect(body.conditions).toEqual([{ condition: undefined, medication: "semaglutida", uses_glp1: true }]);
  });
  it("borrador inválido → null (no se envía nada)", () => {
    expect(buildRequest({ ...valido, consents: { ...valido.consents, datos_salud: false } }, HOY)).toBeNull();
  });
});
