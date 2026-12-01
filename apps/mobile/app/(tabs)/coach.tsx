// Pestaña "Coach" — pendiente de implementar.
// Alcance del MVP: Chat con la IA (Edge Function coach-ai) y coach humano premium.
import { View, Text } from "react-native";
import { useTheme } from "../../src/theme";

export default function Coach() {
  const { color, font, space } = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: color.bg, padding: space[6], paddingTop: space[12] }}>
      <Text style={{ color: color.text, fontSize: font.size.xxl, fontWeight: "700" }}>Coach</Text>
      <Text style={{ color: color.textMuted, fontSize: font.size.md, marginTop: space[4] }}>Próximamente</Text>
    </View>
  );
}
