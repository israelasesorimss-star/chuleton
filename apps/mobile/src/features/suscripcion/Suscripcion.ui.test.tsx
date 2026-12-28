// ============================================================
// Pruebas de PANTALLA de la Etapa 9 (Jest), con RevenueCat SIMULADO.
// Aceptación: precios de la tienda (nunca en código), compra activa
// Premium, restaurar compras, plan gratis real, pantallas bloqueadas.
// ============================================================
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { QueryClientProvider } from "@tanstack/react-query";
import { Linking, Text } from "react-native";
import type { ReactElement } from "react";

// --- RevenueCat falso ---
type Pkg = { identifier: string; packageType: string; product: { priceString: string; introPrice: unknown } };
const MONTHLY: Pkg = { identifier: "$rc_monthly", packageType: "MONTHLY",
  product: { priceString: "MX$ 11.11", introPrice: { price: 0, priceString: "MX$ 0", periodUnit: "DAY", periodNumberOfUnits: 7, cycles: 1 } } };
const ANNUAL: Pkg = { identifier: "$rc_annual", packageType: "ANNUAL", product: { priceString: "MX$ 99.99", introPrice: null } };
const info = (active: string[], managementURL: string | null = null) =>
  ({ entitlements: { active: Object.fromEntries(active.map((k) => [k, {}])) }, managementURL });

let mockPackages: Pkg[] = [];
let mockOfferingsError: unknown = null;
const mockP = {
  getOfferings: jest.fn(async () => { if (mockOfferingsError) throw mockOfferingsError; return { current: { availablePackages: mockPackages } }; }),
  getCustomerInfo: jest.fn(async () => info([])),
  purchasePackage: jest.fn(async (_p: Pkg): Promise<unknown> => ({ customerInfo: info(["premium"]) })),
  restorePurchases: jest.fn(async (): Promise<unknown> => info([])),
  addCustomerInfoUpdateListener: jest.fn(),
  removeCustomerInfoUpdateListener: jest.fn(),
};
jest.mock("./purchases", () => ({
  isDevUnlocked: () => false,
  purchasesFor: async () => mockP,
  logOutPurchases: async () => undefined,
}));

// --- Base: is_premium (espejo del webhook) ---
let mockDbPremium = false;
jest.mock("../../lib/supabase", () => ({ supabase: { rpc: async () => ({ data: mockDbPremium, error: null }) } }));
jest.mock("../auth/use-session", () => ({ useSessionValue: () => ({ user: { id: "u1" } }) }));
const mockPush = jest.fn();
const mockBack = jest.fn();
jest.mock("expo-router", () => ({ router: { push: (...a: unknown[]) => mockPush(...a), back: () => mockBack() } }));

import Paywall from "../../../app/paywall";
import Suscripcion from "../../../app/suscripcion";
import { PremiumGate } from "./PremiumGate";
import { queryClient } from "../../lib/query-client";
import { profileStatusKey } from "../auth/use-profile-status";

const withQuery = (ui: ReactElement) => <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>;

beforeEach(() => {
  queryClient.clear();
  queryClient.setDefaultOptions({ queries: { retry: false, gcTime: Infinity } });
  mockPackages = [ANNUAL, MONTHLY];
  mockOfferingsError = null;
  mockDbPremium = false;
  mockP.getCustomerInfo.mockImplementation(async () => info([]));
  mockP.purchasePackage.mockReset(); mockP.purchasePackage.mockImplementation(async () => ({ customerInfo: info(["premium"]) }));
  mockP.restorePurchases.mockReset(); mockP.restorePurchases.mockImplementation(async () => info([]));
  mockPush.mockClear(); mockBack.mockClear();
});

describe("Paywall del onboarding", () => {
  it("muestra mensual y anual con el precio TAL CUAL lo manda la tienda, y la prueba gratis si existe", async () => {
    await render(withQuery(<Paywall />));
    expect(await screen.findByText("Mensual")).toBeTruthy();
    expect(screen.getByText("MX$ 11.11 al mes")).toBeTruthy();
    expect(screen.getByText("MX$ 99.99 al año")).toBeTruthy();
    expect(screen.getByText("Prueba gratis de 7 días")).toBeTruthy();
    expect(screen.getByText("Empezar prueba gratis")).toBeTruthy();
    expect(screen.getByText("Suscribirme")).toBeTruthy(); // anual sin prueba
    expect(screen.getByText(/\[TEXTO LEGAL PENDIENTE\]/)).toBeTruthy();
    expect(screen.getByText("Continuar con el plan gratis")).toBeTruthy();
  });

  it("comprar → RevenueCat compra ese paquete y, con Premium activo, termina el onboarding", async () => {
    const spy = jest.spyOn(queryClient, "invalidateQueries");
    await render(withQuery(<Paywall />));
    await fireEvent.press(await screen.findByText("Empezar prueba gratis"));
    expect(mockP.purchasePackage).toHaveBeenCalledTimes(1);
    expect((mockP.purchasePackage.mock.calls[0] as [Pkg])[0].identifier).toBe("$rc_monthly");
    expect(spy).toHaveBeenCalledWith({ queryKey: ["premium", "u1"] });
    expect(spy).toHaveBeenCalledWith({ queryKey: profileStatusKey("u1") });
    spy.mockRestore();
  });

  it("cancelar la compra no muestra error ni termina el onboarding", async () => {
    mockP.purchasePackage.mockImplementation(async () => { throw { code: "1" }; });
    const spy = jest.spyOn(queryClient, "invalidateQueries");
    await render(withQuery(<Paywall />));
    await fireEvent.press(await screen.findByText("Suscribirme"));
    expect(screen.queryByText(/No se pudo/)).toBeNull();
    expect(spy).not.toHaveBeenCalledWith({ queryKey: profileStatusKey("u1") });
    spy.mockRestore();
  });

  it("pago pendiente → aviso claro", async () => {
    mockP.purchasePackage.mockImplementation(async () => { throw { code: "20" }; });
    await render(withQuery(<Paywall />));
    await fireEvent.press(await screen.findByText("Suscribirme"));
    expect(await screen.findByText(/pago quedó pendiente/)).toBeTruthy();
  });

  it("restaurar compras sin suscripción → lo dice; con suscripción → activa Premium", async () => {
    await render(withQuery(<Paywall />));
    await fireEvent.press(await screen.findByText("Restaurar compras"));
    expect(await screen.findByText(/No encontramos una suscripción activa/)).toBeTruthy();
    mockP.restorePurchases.mockImplementation(async () => info(["premium"]));
    const spy = jest.spyOn(queryClient, "invalidateQueries");
    await fireEvent.press(screen.getByText("Restaurar compras"));
    expect(spy).toHaveBeenCalledWith({ queryKey: profileStatusKey("u1") });
    spy.mockRestore();
  });

  it("el plan gratis es real: continuar sin comprar termina el onboarding", async () => {
    const spy = jest.spyOn(queryClient, "invalidateQueries");
    await render(withQuery(<Paywall />));
    await fireEvent.press(await screen.findByText("Continuar con el plan gratis"));
    expect(spy).toHaveBeenCalledWith({ queryKey: profileStatusKey("u1") });
    expect(mockP.purchasePackage).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it("sin planes configurados → aviso; sin conexión → estado offline", async () => {
    mockPackages = [];
    const { unmount } = await render(withQuery(<Paywall />));
    expect(await screen.findByText(/planes todavía no están disponibles/)).toBeTruthy();
    await unmount();
    queryClient.clear();
    mockOfferingsError = { code: "10" };
    await render(withQuery(<Paywall />));
    expect(await screen.findByText(/Sin conexión/)).toBeTruthy();
  });
});

describe("Pantallas Premium (Coach IA, Entrenar)", () => {
  it("sin suscripción → explica, NO muestra la pantalla y lleva a los planes", async () => {
    await render(withQuery(<PremiumGate feature="El coach IA"><Text>contenido premium</Text></PremiumGate>));
    expect(await screen.findByText("Parte de CHULETÓN Premium")).toBeTruthy();
    expect(screen.getByText(/El coach IA es parte de Premium/)).toBeTruthy();
    expect(screen.queryByText("contenido premium")).toBeNull();
    await fireEvent.press(screen.getByText("Ver planes"));
    expect(mockPush).toHaveBeenCalledWith("/suscripcion");
  });

  it("premium por RevenueCat → se muestra la pantalla", async () => {
    mockP.getCustomerInfo.mockImplementation(async () => info(["premium_coach"]));
    await render(withQuery(<PremiumGate feature="Entrenar"><Text>contenido premium</Text></PremiumGate>));
    expect(await screen.findByText("contenido premium")).toBeTruthy();
  });

  it("premium por la base (compra en otro teléfono) → se muestra la pantalla", async () => {
    mockDbPremium = true;
    await render(withQuery(<PremiumGate feature="Entrenar"><Text>contenido premium</Text></PremiumGate>));
    expect(await screen.findByText("contenido premium")).toBeTruthy();
  });
});

describe("Perfil › Suscripción", () => {
  it("con Premium: estado y administrar abre la tienda", async () => {
    mockP.getCustomerInfo.mockImplementation(async () => info(["premium"], "https://tienda.example/administrar"));
    const open = jest.spyOn(Linking, "openURL").mockImplementation(async () => undefined);
    await render(withQuery(<Suscripcion />));
    expect(await screen.findByText("Tu Premium está activo.")).toBeTruthy();
    await fireEvent.press(screen.getByText("Administrar suscripción"));
    expect(open).toHaveBeenCalledWith("https://tienda.example/administrar");
    open.mockRestore();
  });

  it("sin Premium: planes y, al comprar, regresa", async () => {
    await render(withQuery(<Suscripcion />));
    await fireEvent.press(await screen.findByText("Empezar prueba gratis"));
    expect(mockBack).toHaveBeenCalled();
  });
});
