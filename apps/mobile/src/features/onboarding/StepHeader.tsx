// Título y subtítulo de cada paso del onboarding.
import { Text, View } from "react-native";
import { useTheme } from "../../theme";

export function StepHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  const { color, font, space } = useTheme();
  return (
    <View style={{ gap: space[2], marginBottom: space[4] }}>
      <Text accessibilityRole="header" style={{ color: color.text, fontSize: font.size.xl, fontWeight: "700" }}>{title}</Text>
      {subtitle ? <Text style={{ color: color.textMuted, fontSize: font.size.md }}>{subtitle}</Text> : null}
    </View>
  );
}

/** Mensaje de error de un grupo de opciones (los campos de texto lo muestran solos). */
export function GroupError({ message }: { message?: string }) {
  const { color, font } = useTheme();
  if (!message) return null;
  return <Text accessibilityLiveRegion="polite" style={{ color: color.danger, fontSize: font.size.sm }}>{message}</Text>;
}
