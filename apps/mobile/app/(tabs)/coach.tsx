// ============================================================
// Pestaña "Coach" (Etapa 6) — chat con el coach IA
// Estructura:
//  1) Encabezado + aviso (no diagnostica ni indica medicamentos)
//  2) Mensajes de la conversación (vacío: sugerencias de qué preguntar)
//  3) Caja de texto + Enviar (límite diario lo controla el servidor)
//  4) Hoja de confirmación si hay una propuesta pendiente
// Estados: cargando · sin conexión · error · vacío · límite del día.
// El coach humano (premium) llega en otra etapa.
// ============================================================
import { useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, Text, TextInput, View } from "react-native";
import { useTheme } from "../../src/theme";
import { isNetworkError } from "../../src/lib/network";
import { ScreenState } from "../../src/components/ScreenState";
import { PrimaryButton } from "../../src/components/PrimaryButton";
import { ProposalSheet } from "../../src/features/coach/ProposalSheet";
import { CoachError, useConversation, useDecideProposal, useSendMessage, type ChatMessage } from "../../src/features/coach/use-coach";
import { PremiumGate } from "../../src/features/suscripcion/PremiumGate";

const MAX_CHARS = 2000; // igual que el servidor (coach-ai/logic.ts)

// Premium (D-41): sin suscripción se muestra PremiumGate en lugar de la pantalla
export default function Coach() {
  return (
    <PremiumGate feature="El coach IA">
      <CoachScreen />
    </PremiumGate>
  );
}

function CoachScreen() {
  const { color, font, space, radius, touch } = useTheme();
  const conversation = useConversation();
  const send = useSendMessage();
  const decide = useDecideProposal();
  const [text, setText] = useState("");
  const [pendingText, setPendingText] = useState<string | null>(null); // se muestra mientras responde

  if (conversation.isPending) return <ScreenState kind="loading" message="Cargando tu chat…" />;
  if (conversation.isError) {
    const offline = isNetworkError(conversation.error);
    return <ScreenState kind={offline ? "offline" : "error"} message={offline ? undefined : "No pudimos cargar tu chat. Intenta de nuevo."} onRetry={() => conversation.refetch()} />;
  }
  const c = conversation.data;
  const messages: ChatMessage[] = pendingText ? [...c.messages, { role: "user", content: pendingText }] : c.messages;
  const sendError = send.error instanceof CoachError ? send.error : null;

  function onSend() {
    const message = text.trim();
    if (!message || send.isPending) return;
    setPendingText(message);
    setText("");
    send.mutate({ message, conversationId: c.id }, {
      onSettled: () => setPendingText(null),
      onError: () => setText(message), // si falló, el texto regresa a la caja para reintentar
    });
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: color.bg }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <View style={{ flex: 1, padding: space[6], paddingTop: space[12], gap: space[3] }}>
        {/* 1) Encabezado */}
        <Text accessibilityRole="header" style={{ color: color.text, fontSize: font.size.xxl, fontWeight: "700" }}>Coach</Text>
        <Text style={{ color: color.textMuted, fontSize: font.size.xs }}>
          Tu coach IA no da diagnósticos ni indica medicamentos. Si algo te preocupa de tu salud, consulta a tu médico.
        </Text>

        {/* 2) Mensajes */}
        <FlatList
          style={{ flex: 1 }}
          data={messages}
          keyExtractor={(_, i) => String(i)}
          contentContainerStyle={{ gap: space[2], paddingVertical: space[2] }}
          ListEmptyComponent={
            <View style={{ gap: space[2], paddingVertical: space[6] }}>
              <Text style={{ color: color.text, fontSize: font.size.md, fontWeight: "600" }}>Pregúntale lo que quieras sobre tu plan.</Text>
              <Text style={{ color: color.textMuted, fontSize: font.size.sm }}>Por ejemplo: “Me duele la rodilla con las zancadas, ¿qué hago en su lugar?”</Text>
            </View>
          }
          renderItem={({ item }) => {
            const mine = item.role === "user";
            return (
              <View accessibilityLabel={`${mine ? "Tú" : "Coach"}: ${item.content}`} style={{
                alignSelf: mine ? "flex-end" : "flex-start", maxWidth: "85%", padding: space[3], borderRadius: radius.card,
                backgroundColor: mine ? color.accent : color.surface,
              }}>
                <Text style={{ color: mine ? color.onAccent : color.text, fontSize: font.size.md }}>{item.content}</Text>
              </View>
            );
          }}
          ListFooterComponent={send.isPending ? <Text style={{ color: color.textMuted, fontSize: font.size.sm }}>El coach está escribiendo…</Text> : undefined}
        />

        {sendError && (
          <Text accessibilityLiveRegion="polite" style={{ color: sendError.kind === "limit" ? color.warning : color.danger, fontSize: font.size.sm }}>
            {sendError.message}
          </Text>
        )}

        {/* 3) Escribir */}
        <View style={{ flexDirection: "row", gap: space[2], alignItems: "flex-end" }}>
          <TextInput
            accessibilityLabel="Mensaje para el coach"
            value={text}
            onChangeText={setText}
            placeholder="Escribe tu pregunta"
            placeholderTextColor={color.textMuted}
            multiline
            maxLength={MAX_CHARS}
            style={{
              flex: 1, minHeight: touch.minTarget, maxHeight: 120, borderRadius: radius.card, borderWidth: 1, borderColor: color.border,
              backgroundColor: color.surface, color: color.text, fontSize: font.size.md, paddingHorizontal: space[3], paddingVertical: space[2],
            }}
          />
          <PrimaryButton label="Enviar" busy={send.isPending} disabled={!text.trim()} onPress={onSend} />
        </View>
      </View>

      {/* 4) Propuesta pendiente: el usuario decide */}
      {c.proposal && c.id && (
        <ProposalSheet
          proposal={c.proposal}
          busy={decide.isPending}
          error={decide.error instanceof CoachError ? decide.error : null}
          onApply={() => decide.mutate({ conversationId: c.id!, apply: true })}
          onReject={() => decide.mutate({ conversationId: c.id!, apply: false })}
        />
      )}
    </KeyboardAvoidingView>
  );
}
