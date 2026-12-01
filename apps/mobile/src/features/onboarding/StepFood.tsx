// ============================================================
// Paso · Alimentación — SIN COLUMNAS en la base todavía: todo queda
// en el borrador local (reportado al dueño). Texto libre a propósito:
// las opciones cerradas las define la especificación [VALIDAR NUTRIÓLOGO].
// ============================================================
import { View } from "react-native";
import { useTheme } from "../../theme";
import { TextField } from "../../components/TextField";
import { useDraft, usePatchDraft } from "./draft";
import { StepHeader } from "./StepHeader";

export function StepFood() {
  const { space } = useTheme();
  const d = useDraft();
  const patch = usePatchDraft();
  return (
    <View style={{ gap: space[4] }}>
      <StepHeader title="Cómo comes" subtitle="Para armar un menú que sí puedas seguir. Todo es opcional." />
      <TextField label="¿A qué horas sueles comer?" value={d.mealTimes} onChangeText={(t) => patch({ mealTimes: t })} placeholder="Ej. 8:00, 14:30 y 21:00" maxLength={120} />
      <TextField label="¿Quién cocina en tu casa?" value={d.whoCooks} onChangeText={(t) => patch({ whoCooks: t })} placeholder="Ej. yo, mi pareja, compro hecho" maxLength={120} />
      <TextField label="Restricciones o alimentos que no comes" value={d.restrictions} onChangeText={(t) => patch({ restrictions: t })} placeholder="Ej. sin chile, sin huevo" multiline maxLength={200} />
      <TextField label="Presupuesto semanal para comida" value={d.budget} onChangeText={(t) => patch({ budget: t })} placeholder="Escribe un monto aproximado" maxLength={60} />
    </View>
  );
}
