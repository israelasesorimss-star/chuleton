// ============================================================
// Pantalla "Borrar mi cuenta" (Perfil › Borrar mi cuenta; D-42).
// Explica qué se borra, avisa de la suscripción de la tienda (Apple y
// Google no la cancelan solas) y pide escribir BORRAR para confirmar.
// ============================================================
import { useState } from "react";
import { Pressable, ScrollView, Text, TextInput } from "react-native";
import { router } from "expo-router";
import { useTheme } from "../src/theme";
import { PrimaryButton } from "../src/components/PrimaryButton";
import { CONFIRM_WORD, deleteMyAccount } from "../src/features/cuenta/account";

export default function BorrarCuenta() {
  const { color, font, space, radius, touch } = useTheme();
  const [word, setWord] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function onDelete() {
    setBusy(true); setMessage(null);
    const r = await deleteMyAccount();
    setBusy(false);
    if (!r.ok) setMessage(r.message); // si salió bien, el guard ya te llevó a /acceso
  }

  return (
    <ScrollView style={{ backgroundColor: color.bg }} contentContainerStyle={{ padding: space[6], paddingTop: space[12], gap: space[4] }}>
      <Pressable accessibilityRole="button" onPress={() => router.back()} style={{ minHeight: touch.minTarget, justifyContent: "center", alignSelf: "flex-start" }}>
        <Text style={{ color: color.accent, fontSize: font.size.md }}>‹ Volver</Text>
      </Pressable>
      <Text accessibilityRole="header" style={{ color: color.text, fontSize: font.size.xxl, fontWeight: "700" }}>Borrar mi cuenta</Text>
      <Text style={{ color: color.text, fontSize: font.size.md }}>
        Se borran para siempre tu cuenta y todos tus datos: perfil, cuestionario de salud, comidas, medidas, entrenamientos,
        conversaciones con el coach y datos del reloj. No se puede deshacer.
      </Text>
      <Text style={{ color: color.textMuted, fontSize: font.size.sm }}>
        Si quieres una copia, primero usa "Exportar mis datos" en Perfil.
      </Text>
      <Text style={{ color: color.danger, fontSize: font.size.sm }}>
        Si tienes CHULETÓN Premium, cancélalo en la tienda de tu teléfono: borrar la cuenta no cancela el cobro.
      </Text>
      <Pressable accessibilityRole="button" onPress={() => router.push("/suscripcion")} style={{ minHeight: touch.minTarget, justifyContent: "center", alignSelf: "flex-start" }}>
        <Text style={{ color: color.accent, fontSize: font.size.sm }}>Ir a mi suscripción</Text>
      </Pressable>

      <Text style={{ color: color.text, fontSize: font.size.md }}>Escribe {CONFIRM_WORD} para confirmar:</Text>
      <TextInput
        value={word}
        onChangeText={setWord}
        autoCapitalize="characters"
        autoCorrect={false}
        accessibilityLabel={`Escribe ${CONFIRM_WORD} para confirmar`}
        placeholder={CONFIRM_WORD}
        placeholderTextColor={color.textMuted}
        style={{ minHeight: touch.minTarget, borderRadius: radius.card, borderWidth: 1, borderColor: color.border,
          color: color.text, paddingHorizontal: space[3], fontSize: font.size.md }}
      />
      <PrimaryButton label="Borrar mi cuenta para siempre" busy={busy} disabled={word.trim() !== CONFIRM_WORD} onPress={() => void onDelete()} />
      {message && <Text accessibilityLiveRegion="polite" style={{ color: color.danger, fontSize: font.size.sm }}>{message}</Text>}
      <Text style={{ color: color.textMuted, fontSize: font.size.xs }}>
        Plazos y alcance del borrado según el Aviso de privacidad: [TEXTO LEGAL PENDIENTE]
      </Text>
    </ScrollView>
  );
}
