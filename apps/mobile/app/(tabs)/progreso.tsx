// Pestaña "Progreso" — pendiente de implementar.
// Alcance del MVP: Peso tendencial, cintura/estatura, fuerza (1RM), salud del reloj, check-in semanal.
import { View, Text } from "react-native";
import { useTheme } from "../../src/theme";

export default function Progreso() {
  const { color, font, space } = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: color.bg, padding: space[6], paddingTop: space[12] }}>
      <Text style={{ color: color.text, fontSize: font.size.xxl, fontWeight: "700" }}>Progreso</Text>
      <Text style={{ color: color.textMuted, fontSize: font.size.md, marginTop: space[4] }}>Próximamente</Text>
    </View>
  );
}
