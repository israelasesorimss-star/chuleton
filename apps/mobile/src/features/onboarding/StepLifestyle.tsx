// ============================================================
// Paso · Estilo de vida — SIN COLUMNAS: todo queda en el borrador local.
// Los dispositivos ayudan a preparar la Etapa 8 (HealthKit / Health Connect).
// ============================================================
import { Text, View } from "react-native";
import { useTheme } from "../../theme";
import { OptionButton } from "../../components/OptionButton";
import { TextField } from "../../components/TextField";
import { useDraft, usePatchDraft } from "./draft";
import type { FieldErrors } from "./validation";
import { StepHeader } from "./StepHeader";

// Fuentes que el proyecto ya contempla (CLAUDE.md §4: HealthKit, Health Connect, Galaxy Watch)
const DEVICES = ["Apple Watch / iPhone (Salud)", "Galaxy Watch / Samsung Health", "Otro reloj o banda", "Báscula inteligente"];

export function StepLifestyle({ errors }: { errors: FieldErrors }) {
  const { color, font, space } = useTheme();
  const d = useDraft();
  const patch = usePatchDraft();
  const toggleDevice = (name: string) =>
    patch({ devices: d.devices.includes(name) ? d.devices.filter((x) => x !== name) : [...d.devices, name] });

  return (
    <View style={{ gap: space[4] }}>
      <StepHeader title="Tu día a día" subtitle="El sueño y el estrés también mueven la báscula. Todo es opcional." />
      <View style={{ flexDirection: "row", gap: space[3] }}>
        <TextField label="Horas de sueño" value={d.sleepHours} onChangeText={(t) => patch({ sleepHours: t })} inputMode="decimal" placeholder="7" error={errors.sleepHours} />
        <TextField label="Estrés (1 a 10)" value={d.stress1to10} onChangeText={(t) => patch({ stress1to10: t })} inputMode="numeric" placeholder="5" error={errors.stress1to10} />
      </View>
      <Text style={{ color: color.text, fontSize: font.size.lg, fontWeight: "600" }}>¿Qué dispositivos usas?</Text>
      {DEVICES.map((name) => (
        <OptionButton key={name} kind="checkbox" title={name} selected={d.devices.includes(name)} onPress={() => toggleDevice(name)} />
      ))}
    </View>
  );
}
