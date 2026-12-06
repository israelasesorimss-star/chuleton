// ============================================================
// ProposalSheet — hoja de confirmación de una propuesta del coach
// La IA PROPONE; el usuario decide (CLAUDE.md §5.3):
//  - receta / ejercicio alternativo → "Aplicar cambio" o "Rechazar"
//  - calorías → no se aplica en esta etapa: se explica por qué
//    (la meta solo cambia con el check-in semanal) y se descarta
//  - otro → no se aplica automáticamente; se descarta
// ============================================================
import { Modal, Text, View } from "react-native";
import { useTheme } from "../../theme";
import { PrimaryButton } from "../../components/PrimaryButton";
import { APPLICABLE, type CoachError, type Proposal } from "./use-coach";

const TYPE_LABEL: Record<Proposal["type"], string> = {
  receta_alternativa: "Cambio de receta",
  ejercicio_alternativo: "Cambio de ejercicio",
  calorias: "Cambio de calorías",
  otro: "Sugerencia",
};

interface Props {
  proposal: Proposal;
  busy: boolean;
  error: CoachError | null;
  onApply: () => void;
  onReject: () => void;
}

export function ProposalSheet({ proposal, busy, error, onApply, onReject }: Props) {
  const { color, font, space, radius } = useTheme();
  const applicable = APPLICABLE.includes(proposal.type);

  return (
    <Modal transparent animationType="slide" visible onRequestClose={onReject}>
      <View style={{ flex: 1, justifyContent: "flex-end", backgroundColor: "transparent" }}>
        <View accessibilityViewIsModal style={{
          backgroundColor: color.surface, borderTopLeftRadius: radius.card, borderTopRightRadius: radius.card,
          padding: space[6], gap: space[3], borderTopWidth: 1, borderColor: color.border,
        }}>
          <Text style={{ color: color.textMuted, fontSize: font.size.sm }}>EL COACH PROPONE · {TYPE_LABEL[proposal.type].toUpperCase()}</Text>
          <Text accessibilityRole="header" style={{ color: color.text, fontSize: font.size.lg, fontWeight: "700" }}>{proposal.description}</Text>
          {applicable && proposal.replace && proposal.with ? (
            <Text style={{ color: color.textMuted, fontSize: font.size.md }}>{proposal.replace} → {proposal.with}</Text>
          ) : null}

          {/* Por qué no se aplica (calorías u otros) */}
          {proposal.type === "calorias" && (
            <Text style={{ color: color.warning, fontSize: font.size.md }}>
              Los cambios de calorías no se aplican desde el chat: tu meta se ajusta con el check-in semanal, con tus datos reales.
            </Text>
          )}
          {proposal.type === "otro" && (
            <Text style={{ color: color.textMuted, fontSize: font.size.md }}>Este tipo de cambio no se aplica automáticamente.</Text>
          )}

          {error && <Text accessibilityLiveRegion="polite" style={{ color: color.danger, fontSize: font.size.sm }}>{error.message}</Text>}

          {applicable ? (
            <View style={{ gap: space[2] }}>
              <PrimaryButton label="Aplicar cambio" busy={busy} onPress={onApply} />
              <PrimaryButton label="Rechazar" variant="secondary" disabled={busy} onPress={onReject} />
            </View>
          ) : (
            <PrimaryButton label="Entendido" variant="secondary" busy={busy} onPress={onReject} />
          )}
        </View>
      </View>
    </Modal>
  );
}
