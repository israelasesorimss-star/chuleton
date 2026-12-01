// ============================================================
// Paso · Actividad y deportes
// Nivel de actividad → se envía a la función (factor de TDEE en core).
// Experiencia → profiles.level. Deportes, pasos y trabajo: SIN COLUMNA (solo local).
// ============================================================
import { Text, View } from "react-native";
import { ACTIVITY_FACTORS, type ActivityLevel } from "@chuleton/core";
import { useTheme } from "../../theme";
import { OptionButton } from "../../components/OptionButton";
import { TextField } from "../../components/TextField";
import { useDraft, usePatchDraft } from "./draft";
import { ACTIVITY_LABEL, LEVEL_LABEL } from "./labels";
import type { FieldErrors } from "./validation";
import { GroupError, StepHeader } from "./StepHeader";

export function StepActivity({ errors }: { errors: FieldErrors }) {
  const { color, font, space } = useTheme();
  const d = useDraft();
  const patch = usePatchDraft();
  return (
    <View style={{ gap: space[3] }}>
      <StepHeader title="Tu actividad" subtitle="¿Qué tanto te mueves en una semana normal?" />
      {(Object.keys(ACTIVITY_FACTORS) as ActivityLevel[]).map((a) => (
        <OptionButton key={a} title={ACTIVITY_LABEL[a].title} detail={ACTIVITY_LABEL[a].detail} selected={d.activity === a} onPress={() => patch({ activity: a })} />
      ))}
      <GroupError message={errors.activity} />

      <Text style={{ color: color.text, fontSize: font.size.lg, fontWeight: "600", marginTop: space[4] }}>¿Qué experiencia tienes entrenando fuerza?</Text>
      <View style={{ flexDirection: "row", gap: space[2] }}>
        {(Object.keys(LEVEL_LABEL) as (keyof typeof LEVEL_LABEL)[]).map((l) => (
          <View key={l} style={{ flex: 1 }}>
            <OptionButton title={LEVEL_LABEL[l]} selected={d.level === l} onPress={() => patch({ level: l })} />
          </View>
        ))}
      </View>
      <GroupError message={errors.level} />

      <View style={{ gap: space[4], marginTop: space[4] }}>
        <TextField label="¿Juegas algún deporte? (opcional)" value={d.sports} onChangeText={(t) => patch({ sports: t })} placeholder="Ej. squash 2 veces por semana" maxLength={120} />
        <TextField label="Pasos al día, aproximado (opcional)" value={d.dailySteps} onChangeText={(t) => patch({ dailySteps: t })} inputMode="numeric" error={errors.dailySteps} />
        <TextField label="¿Cómo es tu trabajo? (opcional)" value={d.workType} onChangeText={(t) => patch({ workType: t })} placeholder="Ej. oficina, de pie, manejo" maxLength={120} />
      </View>
    </View>
  );
}
