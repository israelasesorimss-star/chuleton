// Pruebas de la lógica pura de la Tienda.
import { describe, expect, it } from "vitest";
import { categoryLabel, foodSuggestionStillShown, isSponsored, priceLabel, safeExternalUrl, toKits } from "./store-helpers";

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

describe("toKits (kits de la Tienda)", () => {
  const offer = (id: string, active = true) => ({ id, kind: "afiliado", url: `https://example.com/${id}`, price_mxn: null, sponsored: false, active });
  const product = (id: string, active = true, offers = [offer(`o-${id}`)]) =>
    ({ id, name: id, category: "accesorios", description: null, sanitary_legends: ["Este producto no es un medicamento"], active, product_offers: offers });

  it("ordena por posición y deja fuera productos inactivos o sin oferta activa", () => {
    const [kit] = toKits([{
      id: "k1", slug: "inicio", name: "Kit", description: null,
      kit_items: [
        { position: 2, note: null, products: product("b") },
        { position: 1, note: "nota", products: product("a") },
        { position: 3, note: null, products: product("inactivo", false) },
        { position: 4, note: null, products: product("sin-oferta", true, [offer("x", false)]) },
        { position: 5, note: null, products: null },
      ],
    }]);
    expect(kit.items.map((i) => i.product.id)).toEqual(["a", "b"]);
    expect(kit.items[0].note).toBe("nota");
    expect("active" in kit.items[0].product).toBe(false);
  });

  it("un kit sin productos comprables no se muestra", () => {
    expect(toKits([{ id: "k2", slug: "vacio", name: "Vacío", description: null, kit_items: [{ position: 1, note: null, products: product("z", false) }] }])).toEqual([]);
  });
});
