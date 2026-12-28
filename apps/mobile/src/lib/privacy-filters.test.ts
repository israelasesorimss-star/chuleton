// Pruebas de los filtros de privacidad de Sentry y PostHog (CLAUDE.md §5.1, D-42).
import { describe, expect, it } from "vitest";
import { cleanAnalyticsProps, keepBreadcrumb, screenName, scrubSentryEvent } from "./privacy-filters";

describe("PostHog", () => {
  it("solo pasan propiedades de la lista blanca con valores permitidos", () => {
    expect(cleanAnalyticsProps({ plan: "ANNUAL", peso_kg: 82.5, cintura: "95", plataforma: "ios", mensaje: "hola" }))
      .toEqual({ plan: "ANNUAL", plataforma: "ios" });
    expect(cleanAnalyticsProps({ plan: "GRATIS_PARA_SIEMPRE" })).toEqual({});
    expect(cleanAnalyticsProps(undefined)).toEqual({});
  });

  it("las pantallas se mandan sin ids", () => {
    expect(screenName("/producto/3f2a9c1e-1111-4222-8333-444455556666")).toBe("/producto/:id");
    expect(screenName("/sesion/42")).toBe("/sesion/:id");
    expect(screenName("/")).toBe("/");
    expect(screenName("/registrar-comida")).toBe("/registrar-comida");
  });
});

describe("Sentry", () => {
  it("quita usuario, petición, extras, contextos no técnicos y migas que no son navegación", () => {
    const event = scrubSentryEvent({
      message: "Falló algo",
      user: { id: "u1", email: "x@y.z" },
      request: { data: '{"weight_kg":82.5}' },
      extra: { cintura: 95 },
      contexts: { os: { name: "iOS" }, salud: { peso: 82 }, app: { version: "1" } },
      breadcrumbs: [{ category: "navigation" }, { category: "console" }, { category: "fetch" }, { category: "touch" }],
    });
    expect(event.user).toBeUndefined();
    expect(event.request).toBeUndefined();
    expect(event.extra).toBeUndefined();
    expect(Object.keys(event.contexts ?? {})).toEqual(["os", "app"]);
    expect(event.breadcrumbs).toEqual([{ category: "navigation" }]);
    expect(event.message).toBe("Falló algo");
    expect(keepBreadcrumb({ category: "xhr" })).toBe(false);
  });
});
