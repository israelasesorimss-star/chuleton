// ============================================================
// Pestaña "Tienda" (Etapa 7 — fase 1: afiliados)
// Estructura:
//  1) "Para ti": solo si store-recommendations devuelve "producto"
//     (brecha real de proteína y ya se sugirió comida antes).
//  2) Kits (migración 0010): tarjeta por kit → pantalla del kit.
//  3) Catálogo por categoría (products + product_offers activas).
//  4) Aviso de afiliados: [TEXTO LEGAL PENDIENTE].
// La compra SIEMPRE es fuera de la app (link externo).
// Estados: cargando · sin conexión · error · vacío.
// ============================================================
import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { router } from "expo-router";
import { useTheme } from "../../src/theme";
import { isNetworkError } from "../../src/lib/network";
import { ScreenState } from "../../src/components/ScreenState";
import { ProductCard } from "../../src/features/tienda/ProductCard";
import { categoryLabel, isSponsored } from "../../src/features/tienda/store-helpers";
import { useCatalog, useKits, useStoreRecommendation, type Product } from "../../src/features/tienda/use-store";
import { KitCard } from "../../src/features/tienda/KitCard";
import { useOpenOffer } from "../../src/features/tienda/use-open-offer";

export default function Tienda() {
  const { color, font, space, touch } = useTheme();
  const catalog = useCatalog();
  const rec = useStoreRecommendation();
  const kits = useKits();
  const offer = useOpenOffer();

  if (catalog.isPending) return <ScreenState kind="loading" message="Cargando la tienda…" />;
  if (catalog.isError) {
    const offline = isNetworkError(catalog.error);
    return <ScreenState kind={offline ? "offline" : "error"} message={offline ? undefined : "No pudimos cargar la tienda. Intenta de nuevo."} onRetry={() => catalog.refetch()} />;
  }

  // Agrupar por categoría conservando el orden que trae la consulta
  const groups = new Map<string, Product[]>();
  for (const p of catalog.data) groups.set(p.category, [...(groups.get(p.category) ?? []), p]);
  const forYou = rec.data?.action === "producto" ? rec.data.items : [];

  return (
    <ScrollView
      style={{ backgroundColor: color.bg }}
      contentContainerStyle={{ padding: space[6], paddingTop: space[12], gap: space[6] }}
      refreshControl={<RefreshControl refreshing={catalog.isRefetching} onRefresh={() => { void catalog.refetch(); void rec.refetch(); void kits.refetch(); }} tintColor={color.accent} />}
    >
      <View style={{ gap: space[1] }}>
        <Text accessibilityRole="header" style={{ color: color.text, fontSize: font.size.xxl, fontWeight: "700" }}>Tienda</Text>
        <Text style={{ color: color.textMuted, fontSize: font.size.sm }}>La compra se hace en la tienda del vendedor, fuera de la app.</Text>
      </View>

      {offer.failed && (
        <Text accessibilityLiveRegion="polite" style={{ color: color.danger, fontSize: font.size.sm }}>No pudimos abrir el enlace. Intenta de nuevo.</Text>
      )}

      {forYou.length > 0 && (
        <Section title="Para ti" note="Por tu brecha de proteína de los últimos 3 días.">
          {forYou.map((it) => (
            <ProductCard key={it.offerId} name={it.product.name} category={it.product.category} sponsored={it.sponsored}
              priceMxn={it.priceMxn} legend={it.product.sanitary_legends[0]}
              onOpenDetail={() => router.push({ pathname: "/producto/[id]", params: { id: it.product.id, rec: it.recommendationId ?? "" } })}
              onBuy={() => offer.open(it)} />
          ))}
        </Section>
      )}

      {/* Kits: carga aparte del catálogo para no frenar la pestaña; sin kits no se muestra la sección */}
      {kits.isPending ? (
        <Section title="Kits"><Text style={{ color: color.textMuted, fontSize: font.size.sm }}>Cargando kits…</Text></Section>
      ) : kits.isError ? (
        <Section title="Kits">
          <Text style={{ color: color.textMuted, fontSize: font.size.sm }}>No pudimos cargar los kits.</Text>
          <Pressable accessibilityRole="button" onPress={() => kits.refetch()} style={{ minHeight: touch.minTarget, justifyContent: "center", alignSelf: "flex-start" }}>
            <Text style={{ color: color.accent, fontSize: font.size.sm }}>Reintentar</Text>
          </Pressable>
        </Section>
      ) : kits.data.length > 0 ? (
        <Section title="Kits" note="Cada producto se compra por separado en la tienda del vendedor.">
          {kits.data.map((k) => (
            <KitCard key={k.id} name={k.name} description={k.description} count={k.items.length}
              onPress={() => router.push({ pathname: "/kit/[id]", params: { id: k.id } })} />
          ))}
        </Section>
      ) : null}

      {catalog.data.length === 0 ? (
        <Text style={{ color: color.textMuted, fontSize: font.size.md }}>Todavía no hay productos en la tienda.</Text>
      ) : (
        [...groups].map(([category, products]) => (
          <Section key={category} title={categoryLabel(category)}>
            {products.map((p) => {
              const o = p.product_offers[0]; // primera oferta activa
              return (
                <ProductCard key={p.id} name={p.name} category={p.category} sponsored={isSponsored(o)}
                  priceMxn={o.price_mxn} legend={p.sanitary_legends[0]}
                  onOpenDetail={() => router.push({ pathname: "/producto/[id]", params: { id: p.id } })}
                  onBuy={() => offer.open({ offerId: o.id, url: o.url })} />
              );
            })}
          </Section>
        ))
      )}

      <Text style={{ color: color.textMuted, fontSize: font.size.xs }}>
        Aviso de enlaces de afiliado: [TEXTO LEGAL PENDIENTE]
      </Text>
    </ScrollView>
  );
}

function Section({ title, note, children }: { title: string; note?: string; children?: React.ReactNode }) {
  const { color, font, space } = useTheme();
  return (
    <View style={{ gap: space[3] }}>
      <View style={{ gap: space[1] }}>
        <Text accessibilityRole="header" style={{ color: color.text, fontSize: font.size.lg, fontWeight: "700" }}>{title}</Text>
        {note && <Text style={{ color: color.textMuted, fontSize: font.size.sm }}>{note}</Text>}
      </View>
      {children}
    </View>
  );
}
