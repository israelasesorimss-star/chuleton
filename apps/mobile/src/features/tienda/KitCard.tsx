// ============================================================
// KitCard — tarjeta de un kit en la Tienda.
// Sin precio: un kit no se vende como paquete, cada producto se
// compra por separado (por eso solo dice cuántos productos trae).
// ============================================================
import { Pressable, Text } from "react-native";
import { useTheme } from "../../theme";

interface Props {
  name: string;
  description: string | null;
  count: number;
  onPress: () => void;
}

export function KitCard({ name, description, count, onPress }: Props) {
  const { color, font, space, radius, touch } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Ver ${name}, ${count} ${count === 1 ? "producto" : "productos"}`}
      onPress={onPress}
      style={{ backgroundColor: color.surface, borderRadius: radius.card, padding: space[4], gap: space[1], minHeight: touch.minTarget }}>
      <Text style={{ color: color.text, fontSize: font.size.md, fontWeight: "700" }}>{name}</Text>
      {description ? <Text style={{ color: color.textMuted, fontSize: font.size.sm }}>{description}</Text> : null}
      <Text style={{ color: color.accent, fontSize: font.size.sm }}>{count} {count === 1 ? "producto" : "productos"} ›</Text>
    </Pressable>
  );
}
