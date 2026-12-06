// ============================================================
// CheckinCard — tarjeta del check-in semanal (Etapa 5)
// Muestra la PROPUESTA tal cual la guardó checkin-weekly (reason y
// changeKcal; nunca se recalcula aquí) y deja decidir:
//   Aceptar   → la meta nueva queda vigente (decide_checkin crea la fila)
//   Mantener  → la meta anterior sigue (no se crea nada)
// Sin cambio de calorías: solo informa y se marca como visto.
// ============================================================
import { Text, View } from "react-native";
import { useTheme } from "../../theme";
import { isNetworkError } from "../../lib/network";
import { PrimaryButton } from "../../components/PrimaryButton";
import { shortDate } from "./chart-math";
import { useDecideCheckin, type PendingCheckin } from "./use-progress";

export function CheckinCard({ checkin }: { checkin: PendingCheckin }) {
  const { color, font, space, radius } = useTheme();
  const decide = useDecideCheckin();
  const hasChange = checkin.changeKcal !== 0 && checkin.proposedKcal !== null;
  const fmt = (v: number) => v.toLocaleString("es-MX");
  const busy = decide.isPending;

  return (
    <View style={{ backgroundColor: color.surface, borderRadius: radius.card, padding: space[4], gap: space[3], borderWidth: 2, borderColor: color.accent }}>
      <Text style={{ color: color.textMuted, fontSize: font.size.sm }}>CHECK-IN · SEMANA DEL {shortDate(checkin.weekStart).toUpperCase()}</Text>
      {hasChange && (
        <Text accessibilityRole="header" style={{ color: color.text, fontSize: font.size.xl, fontWeight: "700" }}>
          {checkin.changeKcal > 0 ? "+" : "−"}{fmt(Math.abs(checkin.changeKcal))} kcal/día
        </Text>
      )}
      {checkin.reason && <Text style={{ color: color.text, fontSize: font.size.md }}>{checkin.reason}</Text>}
      {hasChange && checkin.currentKcal !== null && (
        <Text style={{ color: color.textMuted, fontSize: font.size.sm }}>
          Tu meta pasaría de {fmt(checkin.currentKcal)} a {fmt(checkin.proposedKcal!)} kcal. La proteína no cambia.
        </Text>
      )}

      {decide.isError && (
        <Text accessibilityLiveRegion="polite" style={{ color: color.danger, fontSize: font.size.sm }}>
          {isNetworkError(decide.error) ? "Sin conexión: no se guardó tu decisión. Intenta de nuevo." : "No pudimos guardar tu decisión. Intenta de nuevo."}
        </Text>
      )}

      {hasChange ? (
        <View style={{ gap: space[2] }}>
          <PrimaryButton label="Aceptar ajuste" busy={busy} onPress={() => decide.mutate({ checkinId: checkin.id, accept: true })} />
          <PrimaryButton label="Mantener mi meta actual" variant="secondary" disabled={busy}
            onPress={() => decide.mutate({ checkinId: checkin.id, accept: false })} />
        </View>
      ) : (
        <PrimaryButton label="Entendido" variant="secondary" busy={busy} onPress={() => decide.mutate({ checkinId: checkin.id, accept: true })} />
      )}
    </View>
  );
}
