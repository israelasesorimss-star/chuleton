// ============================================================
// Paywall — PANTALLA VACÍA a propósito (Etapa 2). El paywall real con
// RevenueCat, planes y prueba gratis llega en la Etapa 9: los precios
// vienen de la tienda y NUNCA se escriben en código (CLAUDE.md §5.4).
// Al tocar "Empezar":
//  1) se borra el borrador del onboarding (datos de salud) de la memoria
//  2) se vuelve a consultar el perfil (ya completo) y el guard de
//     app/_layout.tsx cambia a las pestañas por su cuenta.
// ============================================================
import { useState } from "react";
import { Text, View } from "react-native";
import { useTheme } from "../src/theme";
import { queryClient } from "../src/lib/query-client";
import { PrimaryButton } from "../src/components/PrimaryButton";
import { useSessionValue } from "../src/features/auth/use-session";
import { profileStatusKey } from "../src/features/auth/use-profile-status";
import { useDraftStore } from "../src/features/onboarding/draft";

export default function Paywall() {
  const { color, font, space } = useTheme();
  const userId = useSessionValue()?.user.id;
  const [busy, setBusy] = useState(false);

  async function start() {
    setBusy(true);
    useDraftStore.getState().reset();
    await queryClient.invalidateQueries({ queryKey: profileStatusKey(userId) });
    setBusy(false);
  }

  return (
    <View style={{ flex: 1, backgroundColor: color.bg, padding: space[6], paddingTop: space[12], gap: space[4] }}>
      <Text accessibilityRole="header" style={{ color: color.text, fontSize: font.size.xxl, fontWeight: "700" }}>CHULETÓN Premium</Text>
      <Text style={{ color: color.textMuted, fontSize: font.size.md }}>[PAYWALL — Etapa 9: planes, precios de la tienda y prueba gratis]</Text>
      <View style={{ marginTop: "auto" }}>
        <PrimaryButton label="Empezar" busy={busy} onPress={start} />
      </View>
    </View>
  );
}
