// ============================================================
// SubscriptionPlans — planes mensual y anual con precios DE LA TIENDA
// (CLAUDE.md §5.4: nunca un precio en código). Lo usan el paywall del
// onboarding y la pantalla /suscripcion.
// Estados: cargando · sin conexión · error · sin planes configurados.
// ============================================================
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTheme } from "../../theme";
import { ScreenState } from "../../components/ScreenState";
import { PrimaryButton } from "../../components/PrimaryButton";
import { useSessionValue } from "../auth/use-session";
import { hasPremium, planName, planPriceLabel, purchaseErrorMessage, trialLabel, visiblePlans } from "./plans";
import { purchasesFor } from "./purchases";
import { premiumKey } from "./use-premium";

const errorCode = (e: unknown) => (e as { code?: unknown })?.code?.toString();
const isOffline = (e: unknown) => ["10", "35"].includes(errorCode(e) ?? "");

interface Props {
  /** Se llama cuando la compra o la restauración activaron Premium. */
  onPremium: () => void;
}

export function SubscriptionPlans({ onPremium }: Props) {
  const { color, font, space, radius, touch } = useTheme();
  const userId = useSessionValue()?.user.id;
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState<string | null>(null);   // id del paquete en compra, o "restore"
  const [message, setMessage] = useState<string | null>(null);

  const offerings = useQuery({
    queryKey: ["offerings", userId],
    enabled: !!userId,
    retry: false,
    queryFn: async () => {
      const P = await purchasesFor(userId!);
      if (!P) return null; // sin llave de RevenueCat en esta plataforma
      return visiblePlans((await P.getOfferings()).current?.availablePackages ?? []);
    },
  });

  async function activated() {
    await queryClient.invalidateQueries({ queryKey: premiumKey(userId) });
    onPremium();
  }

  async function buy(id: string) {
    const pkg = offerings.data?.find((p) => p.identifier === id);
    const P = userId ? await purchasesFor(userId) : null;
    if (!pkg || !P) return;
    setBusy(id); setMessage(null);
    try {
      const { customerInfo } = await P.purchasePackage(pkg);
      if (hasPremium(Object.keys(customerInfo.entitlements.active))) await activated();
      else setMessage("La tienda confirmó el pago; Premium se activa en unos segundos.");
    } catch (e) {
      setMessage(purchaseErrorMessage(errorCode(e)));
    } finally {
      setBusy(null);
    }
  }

  async function restore() {
    const P = userId ? await purchasesFor(userId) : null;
    if (!P) return;
    setBusy("restore"); setMessage(null);
    try {
      const info = await P.restorePurchases();
      if (hasPremium(Object.keys(info.entitlements.active))) await activated();
      else setMessage("No encontramos una suscripción activa en esta cuenta de la tienda.");
    } catch (e) {
      setMessage(isOffline(e) ? "Sin conexión. Revisa tu internet e intenta de nuevo." : "No pudimos restaurar tus compras. Intenta de nuevo.");
    } finally {
      setBusy(null);
    }
  }

  if (offerings.isPending) return <ScreenState kind="loading" message="Cargando planes…" />;
  if (offerings.isError) {
    return isOffline(offerings.error)
      ? <ScreenState kind="offline" onRetry={() => void offerings.refetch()} />
      : <ScreenState kind="error" message="No pudimos cargar los planes." onRetry={() => void offerings.refetch()} />;
  }
  if (!offerings.data || offerings.data.length === 0) {
    return <ScreenState kind="empty" message="Los planes todavía no están disponibles en este dispositivo." />;
  }

  return (
    <View style={{ gap: space[3] }}>
      {offerings.data.map((p) => {
        const trial = trialLabel(p);
        return (
          <View key={p.identifier} style={{ backgroundColor: color.surface, borderRadius: radius.card, padding: space[4], gap: space[2] }}>
            <Text style={{ color: color.text, fontSize: font.size.lg, fontWeight: "700" }}>{planName(p.packageType)}</Text>
            <Text style={{ color: color.text, fontSize: font.size.md }}>{planPriceLabel(p)}</Text>
            {trial && <Text style={{ color: color.accent, fontSize: font.size.sm }}>{trial}</Text>}
            <PrimaryButton label={trial ? "Empezar prueba gratis" : "Suscribirme"} busy={busy === p.identifier}
              disabled={busy !== null && busy !== p.identifier} onPress={() => void buy(p.identifier)} />
          </View>
        );
      })}
      {message && <Text accessibilityLiveRegion="polite" style={{ color: color.text, fontSize: font.size.sm }}>{message}</Text>}
      <Pressable accessibilityRole="button" disabled={busy !== null} onPress={() => void restore()}
        style={{ minHeight: touch.minTarget, justifyContent: "center", alignSelf: "flex-start" }}>
        <Text style={{ color: color.accent, fontSize: font.size.sm }}>{busy === "restore" ? "Restaurando…" : "Restaurar compras"}</Text>
      </Pressable>
      <Text style={{ color: color.textMuted, fontSize: font.size.xs }}>
        Renovación automática, cómo cancelar, Términos y Aviso de privacidad: [TEXTO LEGAL PENDIENTE]
      </Text>
    </View>
  );
}
