// ============================================================
// StoreNudge — la recomendación de tienda dentro de Hoy.
// Regla de core (shouldSuggestProduct): primero COMIDA, luego producto.
//  - "nada"     → no se muestra nada.
//  - "comida"   → aviso de comida ([VALIDAR NUTRIÓLOGO]) y se guarda
//                 en el teléfono que ya se mostró.
//  - "producto" → UNA tarjeta de producto + acceso a la Tienda.
// Si la función falla, Hoy no se rompe: simplemente no aparece.
// ============================================================
import { useEffect } from "react";
import { Pressable, Text, View } from "react-native";
import { router } from "expo-router";
import { useTheme } from "../../theme";
import { ProductCard } from "./ProductCard";
import { useStoreRecommendation } from "./use-store";
import { useOpenOffer } from "./use-open-offer";

export function StoreNudge() {
  const { color, font, space, radius, touch } = useTheme();
  const rec = useStoreRecommendation();
  const offer = useOpenOffer();
  const action = rec.data?.action;

  // Al mostrarse la sugerencia de comida se guarda la fecha (una vez por carga)
  useEffect(() => {
    if (action === "comida") void rec.markFoodShown();
  }, [action]);

  if (action === "comida") {
    return (
      <View style={{ borderRadius: radius.card, borderWidth: 1, borderColor: color.border, padding: space[4], gap: space[2] }}>
        <Text style={{ color: color.text, fontSize: font.size.md, fontWeight: "700" }}>Llevas 3 días por debajo de tu meta de proteína</Text>
        <Text style={{ color: color.textMuted, fontSize: font.size.sm }}>Sugerencia de comida: [VALIDAR NUTRIÓLOGO]</Text>
      </View>
    );
  }

  const item = action === "producto" ? rec.data?.items[0] : undefined;
  if (!item) return null;

  return (
    <View style={{ gap: space[2] }}>
      <Text accessibilityRole="header" style={{ color: color.text, fontSize: font.size.lg, fontWeight: "700" }}>Para ti</Text>
      <ProductCard name={item.product.name} category={item.product.category} sponsored={item.sponsored}
        priceMxn={item.priceMxn} legend={item.product.sanitary_legends[0]}
        onOpenDetail={() => router.push({ pathname: "/producto/[id]", params: { id: item.product.id, rec: item.recommendationId ?? "" } })}
        onBuy={() => offer.open(item)} />
      {offer.failed && <Text style={{ color: color.danger, fontSize: font.size.sm }}>No pudimos abrir el enlace. Intenta de nuevo.</Text>}
      <Pressable accessibilityRole="button" onPress={() => router.push("/tienda")} style={{ minHeight: touch.minTarget, justifyContent: "center" }}>
        <Text style={{ color: color.accent, fontSize: font.size.sm }}>Ver más en Tienda</Text>
      </Pressable>
    </View>
  );
}
