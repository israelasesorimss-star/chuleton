// ============================================================
// Pruebas de PANTALLA del visor 3D (Jest + Testing Library).
// El WebView se sustituye por uno falso que guarda los scripts
// inyectados: así se prueba QUÉ comandos manda la app y cómo
// reacciona a los eventos del reproductor (ready / loaded / error).
// ============================================================
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import type { Catalog3dEntry } from "./use-3d";

// --- WebView falso ---
const mockInjected: string[] = [];
const mockWebProps: { current: Record<string, any> | null } = { current: null };
jest.mock("react-native-webview", () => {
  const React = jest.requireActual<typeof import("react")>("react");
  const { View } = jest.requireActual<typeof import("react-native")>("react-native");
  const WebView = React.forwardRef((props: Record<string, unknown>, ref) => {
    mockWebProps.current = props;
    React.useImperativeHandle(ref, () => ({ injectJavaScript: (s: string) => mockInjected.push(s) }));
    return <View testID="player-3d" />;
  });
  return { WebView };
});

const goblet: Catalog3dEntry = {
  id: "dumbbell-goblet-squat", name: "Dumbbell Goblet Squat", frames: 120, fps: 30,
  muscles: [{ name: "Quads", nameEs: "Cuádriceps", share: 1 }, { name: "Glutes", nameEs: "Glúteos", share: 0.85 }],
  mistakes: [{ id: "knees", region: "knees", label: "Knees cave in", labelEs: "Las rodillas se van hacia adentro" }],
};
let mockCatalog: { isPending: boolean; isError: boolean; error: unknown; data?: Catalog3dEntry[]; refetch: jest.Mock };
let mockSex: { data?: "male" | "female" };
let mockParams: Record<string, string>;
jest.mock("./use-3d", () => ({
  data3dUrl: () => "https://abc.supabase.co/storage/v1/object/public/ejercicios-3d",
  useCatalog3d: () => mockCatalog,
  useBodySex: () => mockSex,
}));
jest.mock("../auth/use-session", () => ({ useSessionValue: () => ({ user: { id: "u1" } }) }));
// La pantalla está dentro de PremiumGate (Etapa 9); en pruebas sin llaves no bloquea, pero importa Supabase
jest.mock("../../lib/supabase", () => ({ supabase: {} }));
const mockPush = jest.fn();
jest.mock("expo-router", () => ({ router: { push: (...a: unknown[]) => mockPush(...a), back: jest.fn() }, useLocalSearchParams: () => mockParams }));

import Exercise3DScreen from "../../../app/ejercicio-3d/[modelo]";
import Licencias from "../../../app/licencias";

/** Simula un mensaje del reproductor hacia la app. */
async function fromPlayer(event: object) {
  await act(async () => { mockWebProps.current!.onMessage({ nativeEvent: { data: JSON.stringify(event) } }); });
}
/** Comandos mandados al reproductor (decodificados). */
const commands = () => mockInjected.map((s) => JSON.parse(/chuletonPlayer\((.*)\);true;$/.exec(s)![1]));

beforeEach(() => {
  mockInjected.length = 0;
  mockPush.mockClear();
  mockCatalog = { isPending: false, isError: false, error: null, data: [goblet], refetch: jest.fn() };
  mockSex = { data: "female" };
  mockParams = { modelo: "dumbbell-goblet-squat", nombre: "Sentadilla goblet" };
});

describe("Visor 3D", () => {
  it("muestra el nombre de nuestra base, errores y músculos en español, y avisos", async () => {
    await render(<Exercise3DScreen />);
    expect(screen.getByText("Sentadilla goblet")).toBeTruthy();
    expect(screen.getByText("Las rodillas se van hacia adentro")).toBeTruthy();
    expect(screen.getByText("Cuádriceps")).toBeTruthy();
    expect(screen.getByText(/\[VALIDAR ENTRENADOR\]/)).toBeTruthy();
    expect(screen.getByText("Preparando el 3D…")).toBeTruthy(); // cargando hasta "loaded"
  });

  it("al estar listo carga el cuerpo del perfil con la fuerza de cada músculo", async () => {
    await render(<Exercise3DScreen />);
    await fromPlayer({ type: "ready" });
    expect(commands()).toEqual([{ type: "load", id: "dumbbell-goblet-squat", sex: "female", opacity: [1, 0.85] }]);
  });

  it("controles: velocidad lenta, error de técnica, un músculo y cambio de cuerpo", async () => {
    await render(<Exercise3DScreen />);
    await fromPlayer({ type: "ready" });
    await fromPlayer({ type: "loaded", frames: 120 });
    expect(screen.queryByText("Preparando el 3D…")).toBeNull();
    // Al cargar se aplican velocidad, forma y músculo actuales
    expect(commands().slice(1)).toEqual([
      { type: "speed", value: 1 }, { type: "compare", mistake: null, wrong: true }, { type: "select", muscle: 0 },
    ]);
    mockInjected.length = 0;
    await fireEvent.press(screen.getByText("Lenta"));
    await fireEvent.press(screen.getByText("Las rodillas se van hacia adentro"));
    await fireEvent.press(screen.getByText("Glúteos"));
    expect(commands()).toEqual([
      { type: "speed", value: 0.5 },
      { type: "compare", mistake: { id: "knees", region: "knees" }, wrong: true },
      { type: "select", muscle: 2 },
    ]);
    mockInjected.length = 0;
    await fireEvent.press(screen.getByText("Hombre"));
    expect(commands()[0]).toEqual({ type: "load", id: "dumbbell-goblet-squat", sex: "male", opacity: [1, 0.85] });
  });

  it("el WebView no puede salir del reproductor ni pedir datos a otro sitio", async () => {
    await render(<Exercise3DScreen />);
    const p = mockWebProps.current!;
    expect(p.source.baseUrl).toBe("https://abc.supabase.co/");
    expect(p.source.html).toContain("connect-src https://abc.supabase.co;");
    expect(p.onShouldStartLoadWithRequest({ url: "https://abc.supabase.co/" })).toBe(true);
    expect(p.onShouldStartLoadWithRequest({ url: "https://otro-sitio.com/" })).toBe(false);
    expect(p.setSupportMultipleWindows).toBe(false);
  });

  it("sin WebGL → aviso; descarga fallida → reintento", async () => {
    await render(<Exercise3DScreen />);
    await fromPlayer({ type: "error", reason: "webgl" });
    expect(screen.getByText("Tu teléfono no puede mostrar animaciones 3D.")).toBeTruthy();
    await render(<Exercise3DScreen />);
    await fromPlayer({ type: "error", reason: "load" });
    expect(screen.getByText(/No pudimos descargar la animación/)).toBeTruthy();
    await fireEvent.press(screen.getByText("Reintentar"));
    expect(screen.getByTestId("player-3d")).toBeTruthy();
  });

  it("id inexistente o con caracteres raros → estado vacío; sin conexión → reintento", async () => {
    mockParams = { modelo: "../../secreto" };
    await render(<Exercise3DScreen />);
    expect(screen.getByText("Este ejercicio todavía no tiene animación 3D.")).toBeTruthy();
    mockCatalog = { ...mockCatalog, isError: true, error: new TypeError("Network request failed"), data: undefined };
    await render(<Exercise3DScreen />);
    expect(screen.getByText(/Sin conexión/)).toBeTruthy();
  });
});

describe("Licencias", () => {
  it("muestra las licencias MIT de talktofit, gym3d y three.js tal cual", async () => {
    await render(<Licencias />);
    // Títulos de cada licencia (el texto de three.js también dice "three.js")
    expect(screen.getByText("talktofit-3d-exercises (ejercicios, cuerpos y reproductor)")).toBeTruthy();
    expect(screen.getByText("gym3d (máquinas y bancos)")).toBeTruthy();
    expect(screen.getByText("three.js (gráficos 3D)")).toBeTruthy();
    expect(screen.getAllByText(/Permission is hereby granted, free of charge/).length).toBe(3);
  });
});
