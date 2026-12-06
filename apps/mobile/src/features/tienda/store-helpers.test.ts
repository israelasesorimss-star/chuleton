// Pruebas de la lógica pura de la Tienda.
import { describe, expect, it } from "vitest";
import { categoryLabel, foodSuggestionStillShown, isSponsored, priceLabel, safeExternalUrl } from "./store-helpers";

describe("Tienda", () => {
  it("patrocinado: oferta patrocinada o de vendedor externo", () => {
    expect(isSponsored({ sponsored: true, kind: "afiliado" })).toBe(true);
    expect(isSponsored({ sponsored: false, kind: "vendedor" })).toBe(true);
    expect(isSponsored({ sponsored: false, kind: "afiliado" })).toBe(false);
  });
  it("sin precio en la base → no se muestra precio", () => {
    expect(priceLabel(null)).toBeNull();
    expect(priceLabel(undefined)).toBeNull();
    expect(priceLabel(549)).toBe("$549 MXN");
    expect(priceLabel(1299.5)).toBe("$1,299.5 MXN");
  });
  it("solo abre enlaces http/https", () => {
    expect(safeExternalUrl("https://example.com/afiliado/creatina")).toBe("https://example.com/afiliado/creatina");
    expect(safeExternalUrl("javascript:alert(1)")).toBeNull();
    expect(safeExternalUrl("otraapp://comprar")).toBeNull();
    expect(safeExternalUrl("")).toBeNull();
  });
  it("categorías legibles", () => {
    expect(categoryLabel("proteina")).toBe("Proteína");
    expect(categoryLabel("nueva")).toBe("Nueva");
  });
  it("sugerencia de comida vigente 7 días", () => {
    const now = new Date("2026-12-06T12:00:00Z");
    expect(foodSuggestionStillShown(null, now)).toBe(false);
    expect(foodSuggestionStillShown("2026-12-01T12:00:00Z", now)).toBe(true);
    expect(foodSuggestionStillShown("2026-11-28T12:00:00Z", now)).toBe(false);
    expect(foodSuggestionStillShown("basura", now)).toBe(false);
  });
});
