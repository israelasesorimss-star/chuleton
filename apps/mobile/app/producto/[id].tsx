// ============================================================
// Ficha de producto (Etapa 7)
// - Leyendas sanitarias SIEMPRE visibles (CLAUDE.md §5.4).
// - "Patrocinado" en cada oferta patrocinada o de vendedor externo.
// - Precio solo si existe en la base (nunca inventado).
// - "Comprar" abre el link FUERA de la app y registra el clic
//   (con el id de la recomendación si se llegó desde "Para ti", o del
//   kit si se llegó desde un kit).
// Estados: cargando · sin conexión · error · no encontrado.
// ============================================================
import { Pressable, ScrollView, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useTheme } from "../../src/theme";
import { isNetworkError } from "../../src/lib/network";
import { ScreenState } from "../../src/components/ScreenState";
import { PrimaryButton } from "../../src/components/PrimaryButton";
import { SponsoredTag } from "../../src/features/tienda/ProductCard";
import { categoryLabel, isSponsored, priceLabel } from "../../src/features/tienda/store-helpers";
import { useProduct } from "../../src/features/tienda/use-store";
import { useOpenOffer } from "../../src/features/tienda/use-open-offer";

export default function ProductDetail() {
  const { color, font, space, radius, touch } = useTheme();
  const { id, rec, kit } = useLocalSearchParams<{ id: string; rec?: string; kit?: string }>();
  const product = useProduct(id);
  const offer = useOpenOffer();

  if (product.isPending) return <ScreenState kind="loading" message="Cargando producto…" />;
  if (product.isError) {
    const offline = isNetworkError(product.error);
    return <ScreenState kind={offline ? "offline" : "error"} message={offline ? undefined : "No pudimos cargar el producto. Intenta de nuevo."} onRetry={() => product.refetch()} />;
  }
  const p = product.data;
  if (!p || p.product_offers.length === 0) return <ScreenState kind="empty" message="Este producto ya no está disponible." />;

  return (
    <ScrollView style={{ backgroundColor: color.bg }} contentContainerStyle={{ padding: space[6], paddingTop: space[12], gap: space[6] }}>
      <Pressable accessibilityRole="button" onPress={() => router.back()} style={{ minHeight: touch.minTarget, justifyContent: "center", alignSelf: "flex-start" }}>
        <Text style={{ color: color.accent, fontSize: font.size.md }}>‹ Volver</Text>
      </Pressable>

      <View style={{ gap: space[2] }}>
        <Text style={{ color: color.textMuted, fontSize: font.size.sm }}>{categoryLabel(p.category)}</Text>
        <Text accessibilityRole="header" style={{ color: color.text, fontSize: font.size.xl, fontWeight: "700" }}>{p.name}</Text>
        {p.description && <Text style={{ color: color.text, fontSize: font.size.md }}>{p.description}</Text>}
      </View>

      {/* Leyendas sanitarias: bloque visible, no letra escondida */}
      <View accessibilityLabel="Leyendas sanitarias" style={{ borderWidth: 1, borderColor: color.border, borderRadius: radius.card, padding: space[4], gap: space[1] }}>
        {p.sanitary_legends.map((l) => (
          <Text key={l} style={{ color: color.text, fontSize: font.size.sm, fontWeight: "700" }}>{l}</Text>
        ))}
      </View>

      {p.product_offers.map((o) => {
        const price = priceLabel(o.price_mxn);
        return (
          <View key={o.id} style={{ backgroundColor: color.surface, borderRadius: radius.card, padding: space[4], gap: space[3] }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <Text style={{ color: color.text, fontSize: font.size.md }}>{price ?? "Precio en la tienda del vendedor"}</Text>
              {isSponsored(o) && <SponsoredTag />}
            </View>
            <PrimaryButton label="Comprar en tienda externa" onPress={() => offer.open({ offerId: o.id, url: o.url, recommendationId: rec || null, kitId: kit || undefined })} />
          </View>
        );
      })}

      {offer.failed && (
        <Text accessibilityLiveRegion="polite" style={{ color: color.danger, fontSize: font.size.sm }}>No pudimos abrir el enlace. Intenta de nuevo.</Text>
      )}
      <Text style={{ color: color.textMuted, fontSize: font.size.xs }}>
        Se abre fuera de la app. Aviso de enlaces de afiliado: [TEXTO LEGAL PENDIENTE]
      </Text>
    </ScrollView>
  );
}
