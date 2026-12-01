// Paso 1 · Objetivo (+ cómo te llamamos). Alimenta profiles.goal y profiles.display_name.
import { View } from "react-native";
import type { Goal } from "@chuleton/core";
import { useTheme } from "../../theme";
import { OptionButton } from "../../components/OptionButton";
import { TextField } from "../../components/TextField";
import { useDraft, usePatchDraft } from "./draft";
import { GOAL_LABEL } from "./labels";
import type { FieldErrors } from "./validation";
import { GroupError, StepHeader } from "./StepHeader";

export function StepGoal({ errors }: { errors: FieldErrors }) {
  const { space } = useTheme();
  const d = useDraft();
  const patch = usePatchDraft();
  return (
    <View style={{ gap: space[3] }}>
      <StepHeader title="¿Qué quieres lograr?" subtitle="Con esto ajustamos tus calorías y tu proteína." />
      {(Object.keys(GOAL_LABEL) as Goal[]).map((g) => (
        <OptionButton key={g} title={GOAL_LABEL[g].title} detail={GOAL_LABEL[g].detail} selected={d.goal === g} onPress={() => patch({ goal: g })} />
      ))}
      <GroupError message={errors.goal} />
      <View style={{ marginTop: space[4] }}>
        <TextField label="¿Cómo te llamamos? (opcional)" value={d.displayName} onChangeText={(t) => patch({ displayName: t })} maxLength={40} autoCapitalize="words" />
      </View>
    </View>
  );
}
