// ============================================================
// Paso · Historial de salud → health_conditions (condition, medication, uses_glp1).
// Antecedentes familiares NO tiene columna: se queda solo en el borrador local
// (reportado al dueño; requiere migración aprobada).
// La app no recomienda ni ajusta medicamentos (D-15): solo pregunta.
// ============================================================
import { View } from "react-native";
import { useTheme } from "../../theme";
import { TextField } from "../../components/TextField";
import { YesNo } from "../../components/YesNo";
import { useDraft, usePatchDraft } from "./draft";
import type { FieldErrors } from "./validation";
import { GroupError, StepHeader } from "./StepHeader";

export function StepHealthHistory({ errors }: { errors: FieldErrors }) {
  const { space } = useTheme();
  const d = useDraft();
  const patch = usePatchDraft();
  return (
    <View style={{ gap: space[4] }}>
      <StepHeader title="Tu historial de salud" subtitle="Nos ayuda a cuidar tu plan. No damos diagnósticos ni indicamos medicamentos." />
      <TextField label="Condiciones diagnosticadas (opcional)" value={d.condition} onChangeText={(t) => patch({ condition: t })} placeholder="Ej. hipotiroidismo" multiline maxLength={200} />
      <TextField label="Medicamentos que tomas (opcional)" value={d.medication} onChangeText={(t) => patch({ medication: t })} multiline maxLength={200} />
      <View>
        <YesNo question="¿Usas un medicamento GLP-1 con receta (como Ozempic o Mounjaro)?" value={d.usesGlp1} onChange={(v) => patch({ usesGlp1: v })} />
        <GroupError message={errors.usesGlp1} />
      </View>
      <TextField label="Antecedentes familiares (opcional)" value={d.familyHistory} onChangeText={(t) => patch({ familyHistory: t })} placeholder="Ej. diabetes, infartos" multiline maxLength={200} />
    </View>
  );
}
