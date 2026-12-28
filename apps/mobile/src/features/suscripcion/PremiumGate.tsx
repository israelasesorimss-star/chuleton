// ============================================================
// PremiumGate — envuelve una pantalla Premium (Coach IA, Entrenar; D-41).
// Sin suscripción: explica qué incluye y lleva a los planes. No borra
// nada: lo que ya registraste sigue en tu cuenta.
// ============================================================
import type { ReactNode } from "react";
import { Text, View } from "react-native";
import { router } from "expo-router";
import { useTheme } from "../../theme";
import { ScreenState } from "../../components/ScreenState";
import { PrimaryButton } from "../../components/PrimaryButton";
import { usePremium } from "./use-premium";
import { isDevUnlocked } from "./purchases";

interface Props {
  /** Nombre de la sección, p. ej. "El coach IA". */
  feature: string;
  children: ReactNode;
}

export function PremiumGate({ feature, children }: Props) {
  // Desarrollo sin llaves de RevenueCat: no se bloquea (ver purchases.ts). Componente aparte
  // para no llamar hooks de forma condicional.
  if (isDevUnlocked()) return <>{children}</>;
  return <CheckedGate feature={feature}>{children}</CheckedGate>;
}

function CheckedGate({ feature, children }: Props) {
  const { color, font, space } = useTheme();
  const { state } = usePremium();
  if (state === "loading") return <ScreenState kind="loading" message="Revisando tu suscripción…" />;
  if (state === "premium") return <>{children}</>;
  return (
    <View style={{ flex: 1, backgroundColor: color.bg, padding: space[6], justifyContent: "center", gap: space[4] }}>
      <Text accessibilityRole="header" style={{ color: color.text, fontSize: font.size.xl, fontWeight: "700" }}>
        Parte de CHULETÓN Premium
      </Text>
      <Text style={{ color: color.textMuted, fontSize: font.size.md }}>
        {feature} es parte de Premium. Hoy, Progreso, tu check-in semanal, la tienda y los datos del reloj siguen gratis.
      </Text>
      <PrimaryButton label="Ver planes" onPress={() => router.push("/suscripcion")} />
    </View>
  );
}
