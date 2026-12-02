// Opción seleccionable (radio o casilla). Se marca con borde y fondo de acento,
// y el lector de pantalla anuncia si está seleccionada.
import { Pressable, Text, View } from "react-native";
import { useTheme } from "../theme";

interface Props {
  title: string;
  detail?: string;
  selected: boolean;
  onPress: () => void;
  /** "radio" = elegir una; "checkbox" = elegir varias o aceptar. */
  kind?: "radio" | "checkbox";
}

export function OptionButton({ title, detail, selected, onPress, kind = "radio" }: Props) {
  const { color, font, space, radius, touch } = useTheme();
  return (
    <Pressable
      accessibilityRole={kind}
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={{
        minHeight: touch.minTarget + space[3], borderRadius: radius.card, borderWidth: selected ? 2 : 1,
        borderColor: selected ? color.accent : color.border, backgroundColor: color.surface,
        paddingHorizontal: space[4], paddingVertical: space[3], flexDirection: "row", alignItems: "center", gap: space[3],
      }}
    >
      {/* Indicador visual: círculo (radio) o cuadro (casilla); relleno si está elegido */}
      <View
        style={{
          width: 22, height: 22, borderRadius: kind === "radio" ? radius.pill : 4, borderWidth: 2,
          borderColor: selected ? color.accent : color.textMuted, alignItems: "center", justifyContent: "center",
        }}
      >
        {selected && <View style={{ width: 10, height: 10, borderRadius: kind === "radio" ? radius.pill : 2, backgroundColor: color.accent }} />}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: color.text, fontSize: font.size.md, fontWeight: "600" }}>{title}</Text>
        {detail ? <Text style={{ color: color.textMuted, fontSize: font.size.sm, marginTop: space[1] }}>{detail}</Text> : null}
      </View>
    </Pressable>
  );
}
