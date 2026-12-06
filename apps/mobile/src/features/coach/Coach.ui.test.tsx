// ============================================================
// Pruebas de PANTALLA del coach (Etapa 6): enviar, ver mensajes,
// aplicar / RECHAZAR una propuesta, calorías rechazadas con
// explicación, límite diario y estados de pantalla.
// ============================================================
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { Conversation } from "./use-coach";

const mockSend = jest.fn();
const mockDecide = jest.fn();
let mockConv: { isPending: boolean; isError: boolean; error: unknown; data?: Conversation; refetch: jest.Mock };
let mockSendState: { isPending: boolean; error: unknown } = { isPending: false, error: null };

jest.mock("../../lib/supabase", () => ({ supabase: {} }));
jest.mock("./use-coach", () => {
  const actual = jest.requireActual<typeof import("./use-coach")>("./use-coach");
  return {
    ...actual,
    useConversation: () => mockConv,
    useSendMessage: () => ({ mutate: mockSend, ...mockSendState }),
    useDecideProposal: () => ({ mutate: mockDecide, isPending: false, error: null }),
  };
});

import Coach from "../../../app/(tabs)/coach";
import { asProposal, CoachError } from "./use-coach";

const exercise = { type: "ejercicio_alternativo" as const, description: "Cambia la zancada por sentadilla goblet", replace: "Zancada caminando", with: "Sentadilla goblet", meal: null };
const conv = (over: Partial<Conversation> = {}): Conversation => ({
  id: "conv-1",
  messages: [
    { role: "user", content: "Me duele la rodilla con las zancadas" },
    { role: "assistant", content: "Prueba sentadilla goblet esta semana." },
  ],
  proposal: null,
  ...over,
});

beforeEach(() => {
  mockSend.mockClear(); mockDecide.mockClear();
  mockSendState = { isPending: false, error: null };
  mockConv = { isPending: false, isError: false, error: null, data: conv(), refetch: jest.fn() };
});

describe("Chat", () => {
  it("vacío: sugiere qué preguntar y envía el primer mensaje (sin conversación previa)", async () => {
    mockConv.data = { id: null, messages: [], proposal: null };
    await render(<Coach />);
    expect(screen.getByText("Pregúntale lo que quieras sobre tu plan.")).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText("Mensaje para el coach"), "¿Qué ceno hoy?");
    await fireEvent.press(screen.getByText("Enviar"));
    expect(mockSend).toHaveBeenCalledWith({ message: "¿Qué ceno hoy?", conversationId: null }, expect.anything());
  });

  it("muestra la conversación y continúa la misma", async () => {
    await render(<Coach />);
    expect(screen.getByText("Prueba sentadilla goblet esta semana.")).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText("Mensaje para el coach"), "¿Y cuántas series?");
    await fireEvent.press(screen.getByText("Enviar"));
    expect(mockSend).toHaveBeenCalledWith({ message: "¿Y cuántas series?", conversationId: "conv-1" }, expect.anything());
  });

  it("no envía mensajes vacíos", async () => {
    await render(<Coach />);
    await fireEvent.press(screen.getByText("Enviar"));
    expect(mockSend).not.toHaveBeenCalled();
  });

  it("límite del día: muestra el mensaje del servidor", async () => {
    mockSendState = { isPending: false, error: new CoachError("limit", "Llegaste al límite de 20 mensajes de hoy. Vuelve mañana.") };
    await render(<Coach />);
    expect(screen.getByText("Llegaste al límite de 20 mensajes de hoy. Vuelve mañana.")).toBeTruthy();
  });

  it("estados: cargando y sin conexión", async () => {
    mockConv = { ...mockConv, isPending: true, data: undefined };
    const { rerender } = await render(<Coach />);
    expect(screen.getByText("Cargando tu chat…")).toBeTruthy();
    mockConv = { ...mockConv, isPending: false, isError: true, error: new TypeError("Network request failed") };
    await rerender(<Coach />);
    expect(screen.getByText("Sin conexión. Revisa tu internet e intenta de nuevo.")).toBeTruthy();
  });
});

describe("Propuestas del coach: el usuario decide", () => {
  it("ejercicio alternativo → APLICAR", async () => {
    mockConv.data = conv({ proposal: exercise });
    await render(<Coach />);
    expect(screen.getByText("Cambia la zancada por sentadilla goblet")).toBeTruthy();
    expect(screen.getByText("Zancada caminando → Sentadilla goblet")).toBeTruthy();
    await fireEvent.press(screen.getByText("Aplicar cambio"));
    expect(mockDecide).toHaveBeenCalledWith({ conversationId: "conv-1", apply: true });
  });

  it("el usuario puede RECHAZAR la propuesta", async () => {
    mockConv.data = conv({ proposal: exercise });
    await render(<Coach />);
    await fireEvent.press(screen.getByText("Rechazar"));
    expect(mockDecide).toHaveBeenCalledWith({ conversationId: "conv-1", apply: false });
  });

  it("calorías: NO se puede aplicar; se explica por qué y solo se descarta", async () => {
    mockConv.data = conv({ proposal: { type: "calorias", description: "Bajar 300 kcal", replace: "", with: "", meal: null } });
    await render(<Coach />);
    expect(screen.getByText(/tu meta se ajusta con el check-in semanal/)).toBeTruthy();
    expect(screen.queryByText("Aplicar cambio")).toBeNull();
    await fireEvent.press(screen.getByText("Entendido"));
    expect(mockDecide).toHaveBeenCalledWith({ conversationId: "conv-1", apply: false });
  });
});

describe("asProposal (propuesta guardada en la base)", () => {
  it("acepta el formato del servidor y descarta lo desconocido", () => {
    expect(asProposal(exercise)).toEqual(exercise);
    expect(asProposal({ type: "dosis", description: "x" })).toBeNull();
    expect(asProposal(null)).toBeNull();
  });
});
