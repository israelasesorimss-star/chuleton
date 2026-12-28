// ============================================================
// Pruebas de PANTALLA de la Tienda (Etapa 7 — criterios de aceptación):
//  - el link abre FUERA de la app (Linking.openURL) y solo http/https
//  - la leyenda sanitaria está visible
//  - el clic se registra (record_offer_click vía useRecordClick)
//  - "Patrocinado" visible; sin precio si price_mxn es null
//  - en Hoy, la tarjeta aparece SOLO con "producto"
//  - kits: sección en la Tienda y pantalla del kit (clic registrado como del kit)
// Los hooks de datos se sustituyen: aquí se prueba lo que ve y hace el usuario.
// ============================================================
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { Linking } from "react-native";
import type { Kit, Product, StoreRecommendation } from "./use-store";

const mockClick = jest.fn();
const mockMarkFood = jest.fn(() => Promise.resolve());
let mockCatalog: { isPending: boolean; isError: boolean; error: unknown; data?: Product[]; isRefetching: boolean; refetch: jest.Mock };
let mockProduct: { isPending: boolean; isError: boolean; error: unknown; data?: Product | null; refetch: jest.Mock };
let mockRec: { data?: StoreRecommendation; refetch: jest.Mock; markFoodShown: typeof mockMarkFood };
let mockKits: { isPending: boolean; isError: boolean; error: unknown; data?: Kit[]; refetch: jest.Mock };
let mockKit: { isPending: boolean; isError: boolean; error: unknown; data?: Kit | null; refetch: jest.Mock };
let mockParams: { id: string; rec?: string; kit?: string };

jest.mock("./use-store", () => ({
  useCatalog: () => mockCatalog,
  useProduct: () => mockProduct,
  useStoreRecommendation: () => mockRec,
  useKits: () => mockKits,
  useKit: () => mockKit,
  useRecordClick: () => ({ mutate: mockClick }),
}));
jest.mock("expo-router", () => ({ router: { push: jest.fn(), back: jest.fn() }, useLocalSearchParams: () => mockParams }));

import Tienda from "../../../app/(tabs)/tienda";
import ProductDetail from "../../../app/producto/[id]";
import { StoreNudge } from "./StoreNudge";
import KitDetail from "../../../app/kit/[id]";

const LEGEND = "Este producto no es un medicamento";
const creatina: Product = {
  id: "p1", name: "Creatina monohidratada 300 g", category: "creatina", description: null,
  sanitary_legends: [LEGEND],
  product_offers: [{ id: "o1", kind: "afiliado", url: "https://example.com/afiliado/creatina", price_mxn: null, sponsored: false, active: true }],
};
const proteina: Product = {
  id: "p2", name: "Proteína de suero 1 kg", category: "proteina", description: null,
  sanitary_legends: [LEGEND],
  product_offers: [{ id: "o2", kind: "vendedor", url: "https://example.com/vendedor/proteina", price_mxn: 549, sponsored: false, active: true }],
};
const recItem = {
  recommendationId: "rec-1", offerId: "o2", url: "https://example.com/vendedor/proteina", priceMxn: null, sponsored: true,
  product: { id: "p2", name: "Proteína de suero 1 kg", category: "proteina", sanitary_legends: [LEGEND] },
};

const kitInicio: Kit = {
  id: "k1", slug: "inicio", name: "Kit para empezar (ejemplo)", description: "[VALIDAR NUTRIÓLOGO] Kit de ejemplo",
  items: [{ note: "[VALIDAR NUTRIÓLOGO]", product: creatina }, { note: null, product: proteina }],
};

let openURL: jest.SpiedFunction<typeof Linking.openURL>;
beforeEach(() => {
  mockClick.mockClear();
  mockMarkFood.mockClear();
  // jest-expo ya trae openURL como mock: se limpia su historial en cada prueba
  openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
  openURL.mockClear();
  mockCatalog = { isPending: false, isError: false, error: null, data: [creatina, proteina], isRefetching: false, refetch: jest.fn() };
  mockProduct = { isPending: false, isError: false, error: null, data: creatina, refetch: jest.fn() };
  mockRec = { data: { action: "nada", items: [] }, refetch: jest.fn(), markFoodShown: mockMarkFood };
  mockKits = { isPending: false, isError: false, error: null, data: [kitInicio], refetch: jest.fn() };
  mockKit = { isPending: false, isError: false, error: null, data: kitInicio, refetch: jest.fn() };
  mockParams = { id: "p1" };
});

describe("Pestaña Tienda", () => {
  it("lista por categoría, marca patrocinado y no inventa precios", async () => {
    await render(<Tienda />);
    // Encabezados de sección por categoría
    expect(screen.getByRole("header", { name: "Creatina" })).toBeTruthy();
    expect(screen.getByRole("header", { name: "Proteína" })).toBeTruthy();
    expect(screen.getByText("Creatina monohidratada 300 g")).toBeTruthy();
    // Vendedor externo → "Patrocinado"; afiliado no patrocinado → sin etiqueta
    expect(screen.getAllByText("Patrocinado")).toHaveLength(1);
    // Solo el producto con precio en la base muestra precio
    expect(screen.getByText("$549 MXN")).toBeTruthy();
    expect(screen.queryAllByText(/MXN/)).toHaveLength(1);
    expect(screen.getAllByText(LEGEND).length).toBeGreaterThan(0);
    expect(screen.getByRole("header", { name: "Kits" })).toBeTruthy(); // kits (antes [DATO PENDIENTE], D-39)
    expect(screen.getByText("Kit para empezar (ejemplo)")).toBeTruthy();
    expect(screen.getByText("2 productos ›")).toBeTruthy();
    expect(screen.getByText(/\[TEXTO LEGAL PENDIENTE\]/)).toBeTruthy();
    expect(screen.queryByText("Para ti")).toBeNull(); // la función no dijo "producto"
  });

  it('"Ver en tienda" abre el link externo y registra el clic', async () => {
    await render(<Tienda />);
    await fireEvent.press(screen.getAllByText("Ver en tienda ↗")[0]);
    expect(openURL).toHaveBeenCalledWith("https://example.com/afiliado/creatina");
    expect(mockClick).toHaveBeenCalledWith({ offerId: "o1", recommendationId: undefined });
  });

  it('"Para ti" aparece con "producto" y el clic lleva el id de la recomendación', async () => {
    mockRec.data = { action: "producto", items: [recItem] };
    await render(<Tienda />);
    expect(screen.getByText("Para ti")).toBeTruthy();
    await fireEvent.press(screen.getAllByText("Ver en tienda ↗")[0]);
    expect(mockClick).toHaveBeenCalledWith({ offerId: "o2", recommendationId: "rec-1" });
  });

  it("estados: sin conexión y vacío", async () => {
    mockCatalog = { ...mockCatalog, isError: true, error: new TypeError("Network request failed"), data: undefined };
    await render(<Tienda />);
    expect(screen.getByText(/Sin conexión/)).toBeTruthy();
    mockCatalog = { ...mockCatalog, isError: false, error: null, data: [] };
    await render(<Tienda />);
    expect(screen.getByText("Todavía no hay productos en la tienda.")).toBeTruthy();
  });
});

describe("Kits", () => {
  it("la tarjeta del kit abre su pantalla; sin kits no aparece la sección", async () => {
    await render(<Tienda />);
    await fireEvent.press(screen.getByText("Kit para empezar (ejemplo)"));
    const { router } = jest.requireMock<{ router: { push: jest.Mock } }>("expo-router");
    expect(router.push).toHaveBeenCalledWith({ pathname: "/kit/[id]", params: { id: "k1" } });
    mockKits = { ...mockKits, data: [] };
    await render(<Tienda />);
    expect(screen.queryByRole("header", { name: "Kits" })).toBeNull();
  });

  it("si los kits fallan, la Tienda sigue y ofrece reintentar", async () => {
    mockKits = { ...mockKits, isError: true, error: new Error("x"), data: undefined };
    await render(<Tienda />);
    expect(screen.getByText("Creatina monohidratada 300 g")).toBeTruthy();
    await fireEvent.press(screen.getByText("Reintentar"));
    expect(mockKits.refetch).toHaveBeenCalled();
  });

  it("pantalla del kit: productos con leyenda, patrocinado, sin precio de kit y compra registrada como del kit", async () => {
    mockParams = { id: "k1" };
    await render(<KitDetail />);
    expect(screen.getByText("Creatina monohidratada 300 g")).toBeTruthy();
    expect(screen.getByText("Proteína de suero 1 kg")).toBeTruthy();
    expect(screen.getAllByText(LEGEND)).toHaveLength(2);
    expect(screen.getByText("Patrocinado")).toBeTruthy(); // la de vendedor
    expect(screen.queryAllByText(/MXN/)).toHaveLength(1); // solo el precio que existe en la base
    expect(screen.getByText(/Cada producto se compra por separado/)).toBeTruthy();
    await fireEvent.press(screen.getAllByText("Ver en tienda ↗")[1]);
    expect(openURL).toHaveBeenCalledWith("https://example.com/vendedor/proteina");
    expect(mockClick).toHaveBeenCalledWith({ offerId: "o2", recommendationId: undefined, kitId: "k1" });
  });

  it("desde el kit, la ficha del producto registra el clic como del kit", async () => {
    mockParams = { id: "p1", kit: "k1" };
    await render(<ProductDetail />);
    await fireEvent.press(screen.getByText("Comprar en tienda externa"));
    expect(mockClick).toHaveBeenCalledWith({ offerId: "o1", recommendationId: null, kitId: "k1" });
  });

  it("estados del kit: no encontrado y sin conexión", async () => {
    mockKit = { ...mockKit, data: null };
    await render(<KitDetail />);
    expect(screen.getByText("Este kit ya no está disponible.")).toBeTruthy();
    mockKit = { ...mockKit, isError: true, error: new TypeError("Network request failed"), data: undefined };
    await render(<KitDetail />);
    expect(screen.getByText(/Sin conexión/)).toBeTruthy();
  });
});

describe("Ficha de producto", () => {
  it("leyenda sanitaria visible, sin precio inventado y compra externa", async () => {
    await render(<ProductDetail />);
    expect(screen.getByText(LEGEND)).toBeTruthy();
    expect(screen.getByText("Precio en la tienda del vendedor")).toBeTruthy();
    await fireEvent.press(screen.getByText("Comprar en tienda externa"));
    expect(openURL).toHaveBeenCalledWith("https://example.com/afiliado/creatina");
    expect(mockClick).toHaveBeenCalledWith({ offerId: "o1", recommendationId: null });
  });

  it("un link que no es http/https no se abre", async () => {
    mockProduct.data = { ...creatina, product_offers: [{ ...creatina.product_offers[0], url: "javascript:alert(1)" }] };
    await render(<ProductDetail />);
    await fireEvent.press(screen.getByText("Comprar en tienda externa"));
    expect(openURL).not.toHaveBeenCalled();
    expect(mockClick).not.toHaveBeenCalled();
    expect(screen.getByText("No pudimos abrir el enlace. Intenta de nuevo.")).toBeTruthy();
  });

  it("producto inexistente → estado vacío", async () => {
    mockProduct.data = null;
    await render(<ProductDetail />);
    expect(screen.getByText("Este producto ya no está disponible.")).toBeTruthy();
  });
});

describe("Tarjeta de tienda en Hoy", () => {
  it('"nada" → no aparece nada', async () => {
    await render(<StoreNudge />);
    expect(screen.queryByText("Para ti")).toBeNull();
    expect(screen.queryByText(/proteína/)).toBeNull();
  });

  it('"comida" → aviso de comida (sin producto) y se guarda que ya se mostró', async () => {
    mockRec.data = { action: "comida", items: [] };
    await render(<StoreNudge />);
    expect(screen.getByText(/\[VALIDAR NUTRIÓLOGO\]/)).toBeTruthy();
    expect(screen.queryByText("Ver en tienda ↗")).toBeNull();
    expect(mockMarkFood).toHaveBeenCalledTimes(1);
  });

  it('"producto" → una tarjeta con patrocinado y leyenda', async () => {
    mockRec.data = { action: "producto", items: [recItem] };
    await render(<StoreNudge />);
    expect(screen.getByText("Para ti")).toBeTruthy();
    expect(screen.getByText("Patrocinado")).toBeTruthy();
    expect(screen.getByText(LEGEND)).toBeTruthy();
    await fireEvent.press(screen.getByText("Ver en tienda ↗"));
    expect(openURL).toHaveBeenCalledWith("https://example.com/vendedor/proteina");
  });
});
