// ============================================================
// ProductCard — tarjeta de producto (Tienda y Hoy).
// Muestra: nombre, categoría, "Patrocinado" si aplica, precio SOLO si
// existe en la base, y la primera leyenda sanitaria. Tocar la tarjeta
// abre la ficha; el botón "Ver en tienda" abre el link externo.
// ============================================================
import { Pressable, Text, View } from "react-native";
import { useTheme } from "../../theme";
import { categoryLabel, priceLabel } from "./store-helpers";

interface Props {
  name: string;
  category: string;
  sponsored: boolean;
  priceMxn: number | null;
  legend?: string;
  onOpenDetail: () => void;
  onBuy: () => void;
}

export function ProductCard({ name, category, sponsored, priceMxn, legend, onOpenDetail, onBuy }: Props) {
  const { color, font, space, radius, touch } = useTheme();
  const price = priceLabel(priceMxn);
  return (
    <View style={{ backgroundColor: color.surface, borderRadius: radius.card, padding: space[4], gap: space[2] }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Ver ficha de ${name}`} onPress={onOpenDetail} style={{ gap: space[1], minHeight: touch.minTarget }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", gap: space[2] }}>
          <Text style={{ color: color.textMuted, fontSize: font.size.xs }}>{categoryLabel(category)}</Text>
          {sponsored && <SponsoredTag />}
        </View>
        <Text style={{ color: color.text, fontSize: font.size.md, fontWeight: "700" }}>{name}</Text>
        {price && <Text style={{ color: color.text, fontSize: font.size.sm }}>{price}</Text>}
        {legend && <Text style={{ color: color.textMuted, fontSize: font.size.xs }}>{legend}</Text>}
      </Pressable>
      <Pressable accessibilityRole="link" accessibilityHint="Se abre fuera de la app" onPress={onBuy}
        style={{ minHeight: touch.minTarget, justifyContent: "center" }}>
        <Text style={{ color: color.accent, fontSize: font.size.md, fontWeight: "700" }}>Ver en tienda ↗</Text>
      </Pressable>
    </View>
  );
}

/** Etiqueta visible obligatoria (CLAUDE.md §5.4). Texto, no solo color. */
export function SponsoredTag() {
  const { color, font, space, radius } = useTheme();
  return (
    <View style={{ borderWidth: 1, borderColor: color.warning, borderRadius: radius.pill, paddingHorizontal: space[2] }}>
      <Text style={{ color: color.warning, fontSize: font.size.xs, fontWeight: "700" }}>Patrocinado</Text>
    </View>
  );
}
