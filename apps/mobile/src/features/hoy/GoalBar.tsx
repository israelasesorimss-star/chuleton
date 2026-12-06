// Barra de una meta del día (proteína, pasos, agua). El avance viene de core (progressFraction).
import { Text, View } from "react-native";
import { progressFraction } from "@chuleton/core";
import { useTheme } from "../../theme";

interface Props {
  label: string;
  value: number;
  goal: number;
  /** Texto ya formateado: "96 / 170 g", "2.5 / 2.5 L". */
  display: string;
}

export function GoalBar({ label, value, goal, display }: Props) {
  const { color, font, space, radius } = useTheme();
  const fraction = progressFraction(value, goal);
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={`${label}: ${display}`}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(fraction * 100) }} style={{ gap: space[2] }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <Text style={{ color: color.text, fontSize: font.size.sm }}>{label}</Text>
        <Text style={{ color: color.textMuted, fontSize: font.size.sm }}>{display}</Text>
      </View>
      {/* Verde al cumplir; brasa mientras avanza */}
      <View style={{ height: 8, borderRadius: radius.pill, backgroundColor: color.border }}>
        <View style={{ width: `${fraction * 100}%`, height: 8, borderRadius: radius.pill, backgroundColor: fraction >= 1 ? color.success : color.accent }} />
      </View>
    </View>
  );
}
