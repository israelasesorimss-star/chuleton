// ============================================================
// Resultado · Tu plan calculado
// Muestra EXACTAMENTE lo que devolvió onboarding-complete (cifras de core).
// - "referir": aviso de valoración médica arriba de todo (CLAUDE.md §5.2)
// - "precaucion"/"referir": lista visible de preguntas a dar seguimiento
// ============================================================
import { Text, View } from "react-native";
import { useTheme } from "../../theme";
import { PrimaryButton } from "../../components/PrimaryButton";
import { PARQ_QUESTION } from "./labels";
import type { OnboardingResponse } from "./use-submit-onboarding";
import { StepHeader } from "./StepHeader";

export function StepResult({ result, onContinue }: { result: OnboardingResponse; onContinue: () => void }) {
  const { color, font, space, radius } = useTheme();
  const { parq, targets } = result;
  const refer = parq.result === "referir";

  const macro = (label: string, grams: number) => (
    <View style={{ flex: 1, alignItems: "center", gap: space[1] }}>
      <Text style={{ color: color.text, fontSize: font.size.xl, fontWeight: "700" }}>{grams} g</Text>
      <Text style={{ color: color.textMuted, fontSize: font.size.sm }}>{label}</Text>
    </View>
  );

  return (
    <View style={{ gap: space[4] }}>
      <StepHeader title="Tu plan está listo" />

      {/* 1) Aviso médico: lo primero que se ve si el PAR-Q+ dio "referir" */}
      {refer && (
        <View accessibilityRole="alert" style={{ borderRadius: radius.card, borderWidth: 2, borderColor: color.danger, padding: space[4], gap: space[2] }}>
          <Text style={{ color: color.danger, fontSize: font.size.lg, fontWeight: "700" }}>Antes de entrenar, consulta a tu médico</Text>
          <Text style={{ color: color.text, fontSize: font.size.md }}>{parq.message}</Text>
        </View>
      )}

      {/* 2) Calorías y macros (vienen del servidor; nunca se recalculan aquí) */}
      <View style={{ backgroundColor: color.surface, borderRadius: radius.card, padding: space[4], gap: space[4] }}>
        <View style={{ alignItems: "center" }}>
          <Text style={{ color: color.accent, fontSize: font.size.display, fontWeight: "700" }}>{targets.kcal.toLocaleString("es-MX")}</Text>
          <Text style={{ color: color.textMuted, fontSize: font.size.md }}>kcal al día</Text>
        </View>
        <View style={{ flexDirection: "row" }}>
          {macro("Proteína", targets.proteinG)}
          {macro("Carbohidrato", targets.carbsG)}
          {macro("Grasa", targets.fatG)}
        </View>
        <Text style={{ color: color.textMuted, fontSize: font.size.sm, textAlign: "center" }}>{targets.reason}</Text>
      </View>

      {/* 3) PAR-Q+: mensaje y preguntas con seguimiento */}
      {!refer && (
        <Text style={{ color: parq.result === "apto" ? color.success : color.warning, fontSize: font.size.md }}>{parq.message}</Text>
      )}
      {parq.followUps.length > 0 && (
        <View style={{ gap: space[2] }}>
          <Text style={{ color: color.text, fontSize: font.size.md, fontWeight: "600" }}>Daremos seguimiento a:</Text>
          {parq.followUps.map((k) => (
            <Text key={k} style={{ color: color.textMuted, fontSize: font.size.sm }}>• {PARQ_QUESTION[k]}</Text>
          ))}
          <Text style={{ color: color.textMuted, fontSize: font.size.xs }}>[PREGUNTAS DE SEGUIMIENTO PAR-Q+ PENDIENTES]</Text>
        </View>
      )}

      <PrimaryButton label="Continuar" onPress={onContinue} />
    </View>
  );
}
