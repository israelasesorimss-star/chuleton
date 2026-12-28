// Pruebas de la lógica pura del paywall (D-41): precios y prueba gratis vienen de la tienda.
import { describe, expect, it } from "vitest";
import { hasPremium, planPriceLabel, purchaseErrorMessage, trialLabel, visiblePlans, type PlanPackage } from "./plans";

const pkg = (packageType: string, priceString: string, introPrice: PlanPackage["product"]["introPrice"] = null): PlanPackage =>
  ({ identifier: `$rc_${packageType.toLowerCase()}`, packageType, product: { priceString, introPrice } });

describe("premium", () => {
  it("premium o premium_coach activos dan acceso; otros no", () => {
    expect(hasPremium(["premium"])).toBe(true);
    expect(hasPremium(["premium_coach"])).toBe(true);
    expect(hasPremium(["otra_cosa"])).toBe(false);
    expect(hasPremium([])).toBe(false);
  });
});

describe("planes", () => {
  it("solo mensual y anual, mensual primero", () => {
    const plans = visiblePlans([pkg("ANNUAL", "$A"), pkg("LIFETIME", "$L"), pkg("MONTHLY", "$M")]);
    expect(plans.map((p) => p.packageType)).toEqual(["MONTHLY", "ANNUAL"]);
  });

  it("el precio es el texto que manda la tienda, tal cual", () => {
    expect(planPriceLabel(pkg("MONTHLY", "MX$ 1.23"))).toBe("MX$ 1.23 al mes");
    expect(planPriceLabel(pkg("ANNUAL", "MX$ 4.56"))).toBe("MX$ 4.56 al año");
  });

  it("prueba gratis solo si la tienda la ofrece con precio 0", () => {
    expect(trialLabel(pkg("MONTHLY", "$M", { price: 0, priceString: "$0", periodUnit: "DAY", periodNumberOfUnits: 7, cycles: 1 }))).toBe("Prueba gratis de 7 días");
    expect(trialLabel(pkg("MONTHLY", "$M", { price: 0, priceString: "$0", periodUnit: "WEEK", periodNumberOfUnits: 1, cycles: 1 }))).toBe("Prueba gratis de 1 semana");
    expect(trialLabel(pkg("MONTHLY", "$M", { price: 9, priceString: "$9", periodUnit: "MONTH", periodNumberOfUnits: 1, cycles: 3 }))).toBeNull(); // descuento, no gratis
    expect(trialLabel(pkg("MONTHLY", "$M"))).toBeNull();
  });
});

describe("errores de compra", () => {
  it("cancelar no es error; sin conexión y pago pendiente tienen su mensaje", () => {
    expect(purchaseErrorMessage("1")).toBeNull();
    expect(purchaseErrorMessage("10")).toMatch(/Sin conexión/);
    expect(purchaseErrorMessage("20")).toMatch(/pendiente/);
    expect(purchaseErrorMessage("999")).toMatch(/No se pudo/);
  });
});
