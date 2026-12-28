// ============================================================
// Pantalla "Suscripción" (Perfil › Suscripción y botón "Ver planes").
//  - Con Premium: estado y "Administrar suscripción" (abre la tienda:
//    ahí se cancela o cambia de plan; la app no cobra por su cuenta).
//  - Sin Premium: qué incluye, planes, restaurar compras.
// ============================================================
import { Linking, Platform, Pressable, ScrollView, Text } from "react-native";
import { router } from "expo-router";
import { useTheme } from "../src/theme";
import { ScreenState } from "../src/components/ScreenState";
import { PrimaryButton } from "../src/components/PrimaryButton";
import { useSessionValue } from "../src/features/auth/use-session";
import { usePremium } from "../src/features/suscripcion/use-premium";
import { purchasesFor } from "../src/features/suscripcion/purchases";
import { SubscriptionPlans } from "../src/features/suscripcion/SubscriptionPlans";
import { PremiumBenefits } from "../src/features/suscripcion/PremiumBenefits";

export default function Suscripcion() {
  const { color, font, space, touch } = useTheme();
  const userId = useSessionValue()?.user.id;
  const { state } = usePremium();

  async function manage() {
    const P = userId ? await purchasesFor(userId) : null;
    const url = P ? (await P.getCustomerInfo().catch(() => null))?.managementURL : null;
    // Sin enlace de RevenueCat: la página de suscripciones de la tienda de este teléfono
    const store = Platform.OS === "android" ? "https://play.google.com/store/account/subscriptions" : "https://apps.apple.com/account/subscriptions";
    await Linking.openURL(url ?? store).catch(() => undefined);
  }

  if (state === "loading") return <ScreenState kind="loading" message="Revisando tu suscripción…" />;

  return (
    <ScrollView style={{ backgroundColor: color.bg }} contentContainerStyle={{ padding: space[6], paddingTop: space[12], gap: space[4] }}>
      <Pressable accessibilityRole="button" onPress={() => router.back()} style={{ minHeight: touch.minTarget, justifyContent: "center", alignSelf: "flex-start" }}>
        <Text style={{ color: color.accent, fontSize: font.size.md }}>‹ Volver</Text>
      </Pressable>
      <Text accessibilityRole="header" style={{ color: color.text, fontSize: font.size.xxl, fontWeight: "700" }}>CHULETÓN Premium</Text>
      {state === "premium" ? (
        <>
          <Text style={{ color: color.text, fontSize: font.size.md }}>Tu Premium está activo.</Text>
          <PremiumBenefits />
          <PrimaryButton label="Administrar suscripción" variant="secondary" onPress={() => void manage()} />
          <Text style={{ color: color.textMuted, fontSize: font.size.sm }}>
            Cancelar o cambiar de plan se hace en la tienda de tu teléfono. Si cancelas, conservas Premium hasta que termine el periodo pagado.
          </Text>
        </>
      ) : (
        <>
          <PremiumBenefits />
          <SubscriptionPlans onPremium={() => router.back()} />
        </>
      )}
    </ScrollView>
  );
}
