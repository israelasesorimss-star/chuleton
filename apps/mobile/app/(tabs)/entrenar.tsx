// Pestaña "Entrenar" — pendiente de implementar.
// Alcance del MVP: Semana tipo, sesión en vivo con series y RPE, registrar squash.
import { View, Text } from "react-native";
import { useTheme } from "../../src/theme";

export default function Entrenar() {
  const { color, font, space } = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: color.bg, padding: space[6], paddingTop: space[12] }}>
      <Text style={{ color: color.text, fontSize: font.size.xxl, fontWeight: "700" }}>Entrenar</Text>
      <Text style={{ color: color.textMuted, fontSize: font.size.md, marginTop: space[4] }}>Próximamente</Text>
    </View>
  );
}
