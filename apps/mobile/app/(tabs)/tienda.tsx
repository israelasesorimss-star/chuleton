// Pestaña "Tienda" — pendiente de implementar.
// Alcance del MVP: Recomendaciones por brecha, kits; pago externo fuera de la app (Apple 3.1.3(e)).
import { View, Text } from "react-native";
import { useTheme } from "../../src/theme";

export default function Tienda() {
  const { color, font, space } = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: color.bg, padding: space[6], paddingTop: space[12] }}>
      <Text style={{ color: color.text, fontSize: font.size.xxl, fontWeight: "700" }}>Tienda</Text>
      <Text style={{ color: color.textMuted, fontSize: font.size.md, marginTop: space[4] }}>Próximamente</Text>
    </View>
  );
}
