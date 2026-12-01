// Pregunta de sí / no (PAR-Q+, GLP-1). `value` undefined/null = sin contestar.
import { Pressable, Text, View } from "react-native";
import { useTheme } from "../theme";

interface Props {
  question: string;
  value: boolean | null | undefined;
  onChange: (value: boolean) => void;
}

export function YesNo({ question, value, onChange }: Props) {
  const { color, font, space, radius, touch } = useTheme();

  const option = (label: string, v: boolean) => {
    const selected = value === v;
    return (
      <Pressable
        accessibilityRole="radio"
        accessibilityState={{ checked: selected }}
        accessibilityLabel={`${label}: ${question}`}
        onPress={() => onChange(v)}
        style={{
          flex: 1, minHeight: touch.minTarget, borderRadius: radius.pill, alignItems: "center", justifyContent: "center",
          borderWidth: selected ? 2 : 1, borderColor: selected ? color.accent : color.border,
          backgroundColor: selected ? color.accent : color.surface,
        }}
      >
        <Text style={{ color: selected ? color.onAccent : color.text, fontSize: font.size.md, fontWeight: "700" }}>{label}</Text>
      </Pressable>
    );
  };

  return (
    <View accessibilityRole="radiogroup" style={{ gap: space[3], paddingVertical: space[3] }}>
      <Text style={{ color: color.text, fontSize: font.size.md }}>{question}</Text>
      <View style={{ flexDirection: "row", gap: space[3] }}>
        {option("No", false)}
        {option("Sí", true)}
      </View>
    </View>
  );
}
