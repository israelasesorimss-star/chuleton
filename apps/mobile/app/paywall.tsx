// ============================================================
// Paywall — último paso del onboarding (Etapa 9, D-41).
// Planes mensual y anual con precios y prueba gratis DE LA TIENDA
// (CLAUDE.md §5.4). El plan gratis es real: "Continuar gratis" deja
// usar Hoy, Progreso, check-in, tienda y reloj (D-30, D-41).
// Al terminar (compra o gratis):
//  1) se borra el borrador del onboarding (datos de salud) de la memoria
//  2) se vuelve a consultar el perfil (ya completo) y el guard de
//     app/_layout.tsx cambia a las pestañas por su cuenta.
// ============================================================
import { useEffect, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { useTheme } from "../src/theme";
import { queryClient } from "../src/lib/query-client";
import { PrimaryButton } from "../src/components/PrimaryButton";
import { useSessionValue } from "../src/features/auth/use-session";
import { profileStatusKey } from "../src/features/auth/use-profile-status";
import { useDraftStore } from "../src/features/onboarding/draft";
import { SubscriptionPlans } from "../src/features/suscripcion/SubscriptionPlans";
import { PremiumBenefits } from "../src/features/suscripcion/PremiumBenefits";
import { track } from "../src/lib/telemetry";

export default function Paywall() {
  const { color, font, space } = useTheme();
  const userId = useSessionValue()?.user.id;
  const [busy, setBusy] = useState(false);
  useEffect(() => { track("paywall_visto"); }, []);

  async function start() {
    setBusy(true);
    useDraftStore.getState().reset();
    await queryClient.invalidateQueries({ queryKey: profileStatusKey(userId) });
    setBusy(false);
  }

  return (
    <ScrollView style={{ backgroundColor: color.bg }} contentContainerStyle={{ padding: space[6], paddingTop: space[12], gap: space[4] }}>
      <Text accessibilityRole="header" style={{ color: color.text, fontSize: font.size.xxl, fontWeight: "700" }}>CHULETÓN Premium</Text>
      <PremiumBenefits />
      <SubscriptionPlans onPremium={() => { track("compra_completada"); void start(); }} />
      <View style={{ marginTop: space[2] }}>
        <PrimaryButton label="Continuar con el plan gratis" variant="secondary" busy={busy} onPress={() => { track("plan_gratis_elegido"); void start(); }} />
      </View>
    </ScrollView>
  );
}
