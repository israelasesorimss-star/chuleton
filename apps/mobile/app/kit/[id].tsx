// ============================================================
// Pantalla de un kit (migración 0010)
// - Lista sus productos en orden, cada uno con su propio botón de
//   compra: se abre FUERA de la app (Apple 3.1.3(e)) y el clic se
//   registra como del kit (record_kit_click, reason 'kit_<slug>').
// - Sin precio del kit: no existe; cada producto muestra su precio
//   solo si está en la base.
// - Leyenda sanitaria visible en cada producto; "Patrocinado" si aplica.
// Estados: cargando · sin conexión · error · no encontrado.
// ============================================================
import { Pressable, ScrollView, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useTheme } from "../../src/theme";
import { isNetworkError } from "../../src/lib/network";
import { ScreenState } from "../../src/components/ScreenState";
import { ProductCard } from "../../src/features/tienda/ProductCard";
import { isSponsored } from "../../src/features/tienda/store-helpers";
import { useKit } from "../../src/features/tienda/use-store";
import { useOpenOffer } from "../../src/features/tienda/use-open-offer";

export default function KitDetail() {
  const { color, font, space, touch } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const kit = useKit(id);
  const offer = useOpenOffer();

  if (kit.isPending) return <ScreenState kind="loading" message="Cargando kit…" />;
  if (kit.isError) {
    const offline = isNetworkError(kit.error);
    return <ScreenState kind={offline ? "offline" : "error"} message={offline ? undefined : "No pudimos cargar el kit. Intenta de nuevo."} onRetry={() => kit.refetch()} />;
  }
  const k = kit.data;
  if (!k) return <ScreenState kind="empty" message="Este kit ya no está disponible." />;

  return (
    <ScrollView style={{ backgroundColor: color.bg }} contentContainerStyle={{ padding: space[6], paddingTop: space[12], gap: space[4] }}>
      <Pressable accessibilityRole="button" onPress={() => router.back()} style={{ minHeight: touch.minTarget, justifyContent: "center", alignSelf: "flex-start" }}>
        <Text style={{ color: color.accent, fontSize: font.size.md }}>‹ Volver</Text>
      </Pressable>

      <View style={{ gap: space[2] }}>
        <Text accessibilityRole="header" style={{ color: color.text, fontSize: font.size.xl, fontWeight: "700" }}>{k.name}</Text>
        {k.description ? <Text style={{ color: color.text, fontSize: font.size.md }}>{k.description}</Text> : null}
        <Text style={{ color: color.textMuted, fontSize: font.size.sm }}>
          Cada producto se compra por separado en la tienda del vendedor, fuera de la app.
        </Text>
      </View>

      {offer.failed && (
        <Text accessibilityLiveRegion="polite" style={{ color: color.danger, fontSize: font.size.sm }}>No pudimos abrir el enlace. Intenta de nuevo.</Text>
      )}

      {k.items.map(({ note, product: p }) => {
        const o = p.product_offers[0]; // primera oferta activa (igual que en la Tienda)
        return (
          <View key={p.id} style={{ gap: space[1] }}>
            <ProductCard name={p.name} category={p.category} sponsored={isSponsored(o)}
              priceMxn={o.price_mxn} legend={p.sanitary_legends[0]}
              onOpenDetail={() => router.push({ pathname: "/producto/[id]", params: { id: p.id, kit: k.id } })}
              onBuy={() => offer.open({ offerId: o.id, url: o.url, kitId: k.id })} />
            {note ? <Text style={{ color: color.textMuted, fontSize: font.size.xs, paddingHorizontal: space[2] }}>{note}</Text> : null}
          </View>
        );
      })}

      <Text style={{ color: color.textMuted, fontSize: font.size.xs }}>
        Aviso de enlaces de afiliado: [TEXTO LEGAL PENDIENTE]
      </Text>
    </ScrollView>
  );
}
