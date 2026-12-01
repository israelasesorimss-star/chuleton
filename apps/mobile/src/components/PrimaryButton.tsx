// Botón principal (brasa) o secundario (contorno). Área táctil ≥ 44 pt.
import { ActivityIndicator, Pressable, Text } from "react-native";
import { useTheme } from "../theme";

interface Props {
  label: string;
  onPress: () => void;
  variant?: "primary" | "secondary";
  busy?: boolean; // muestra indicador y bloquea dobles toques
  disabled?: boolean;
}

export function PrimaryButton({ label, onPress, variant = "primary", busy = false, disabled = false }: Props) {
  const { color, font, space, radius, touch } = useTheme();
  const primary = variant === "primary";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || busy, busy }}
      disabled={disabled || busy}
      onPress={onPress}
      style={{
        minHeight: touch.minTarget + space[3], borderRadius: radius.pill, paddingHorizontal: space[6],
        alignItems: "center", justifyContent: "center", flexDirection: "row", gap: space[2],
        backgroundColor: primary ? color.accent : "transparent", borderWidth: primary ? 0 : 1, borderColor: color.border,
        opacity: disabled ? 0.5 : 1,
      }}
    >
      {busy && <ActivityIndicator color={primary ? color.onAccent : color.text} />}
      <Text style={{ color: primary ? color.onAccent : color.text, fontSize: font.size.md, fontWeight: "700" }}>{label}</Text>
    </Pressable>
  );
}
