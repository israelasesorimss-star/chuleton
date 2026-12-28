// Qué incluye cada plan (decisión del dueño D-41; check-in para todos D-30).
// Sin promesas de resultados (CLAUDE.md §5.4).
import { Text, View } from "react-native";
import { useTheme } from "../../theme";

const PREMIUM = ["Coach IA: dudas y cambios a tu plan que tú apruebas", "Entrenar: tu programa semanal, sesiones en vivo y ejercicios en 3D"];
const FREE = "Gratis siempre: Hoy (comida, agua y pasos), Progreso, check-in semanal, tienda y datos del reloj.";

export function PremiumBenefits() {
  const { color, font, space, radius } = useTheme();
  return (
    <View style={{ backgroundColor: color.surface, borderRadius: radius.card, padding: space[4], gap: space[2] }}>
      {PREMIUM.map((b) => (
        <Text key={b} style={{ color: color.text, fontSize: font.size.md }}>• {b}</Text>
      ))}
      <Text style={{ color: color.textMuted, fontSize: font.size.sm, marginTop: space[2] }}>{FREE}</Text>
    </View>
  );
}
