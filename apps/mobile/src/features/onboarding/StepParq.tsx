// ============================================================
// Paso · PAR-Q+ (7 preguntas generales; claves de PARQ_GENERAL en core).
// El resultado (apto / precaución / referir) lo decide parqEvaluate en
// el servidor y se muestra en la pantalla de resultado.
// ============================================================
import { Text, View } from "react-native";
import { PARQ_GENERAL } from "@chuleton/core";
import { useTheme } from "../../theme";
import { YesNo } from "../../components/YesNo";
import { useDraft, usePatchDraft } from "./draft";
import { PARQ_LICENSE_NOTE, PARQ_QUESTION } from "./labels";
import type { FieldErrors } from "./validation";
import { GroupError, StepHeader } from "./StepHeader";

export function StepParq({ errors }: { errors: FieldErrors }) {
  const { color, font, space } = useTheme();
  const d = useDraft();
  const patch = usePatchDraft();
  return (
    <View style={{ gap: space[1] }}>
      <StepHeader title="Antes de entrenar" subtitle="7 preguntas rápidas de seguridad. Contesta con sinceridad: con esto cuidamos tu corazón y tus articulaciones." />
      {PARQ_GENERAL.map((key, i) => (
        <View key={key} style={{ borderBottomWidth: i < PARQ_GENERAL.length - 1 ? 1 : 0, borderBottomColor: color.border }}>
          <YesNo question={`${i + 1}. ${PARQ_QUESTION[key]}`} value={d.parq[key]} onChange={(v) => patch({ parq: { ...d.parq, [key]: v } })} />
        </View>
      ))}
      <GroupError message={errors.parq} />
      <Text style={{ color: color.textMuted, fontSize: font.size.xs, marginTop: space[3] }}>{PARQ_LICENSE_NOTE}</Text>
    </View>
  );
}
