// ============================================================
// useOpenOffer — abre el link de compra FUERA de la app y registra el clic.
// - Apple 3.1.3(e): productos físicos nunca se compran in-app.
// - Solo http/https (safeExternalUrl); otro esquema → no se abre.
// - El registro del clic no bloquea: si falla (sin red), la compra
//   sigue; lo importante para el usuario es llegar a la tienda.
// ============================================================
import { useState } from "react";
import { Linking } from "react-native";
import { safeExternalUrl } from "./store-helpers";
import { useRecordClick } from "./use-store";

export function useOpenOffer() {
  const click = useRecordClick();
  const [failed, setFailed] = useState(false);

  async function open(offer: { offerId: string; url: string; recommendationId?: string | null; kitId?: string | null }) {
    setFailed(false);
    const url = safeExternalUrl(offer.url);
    if (!url) { setFailed(true); return; }
    click.mutate({ offerId: offer.offerId, recommendationId: offer.recommendationId, kitId: offer.kitId });
    try {
      await Linking.openURL(url); // abre el navegador / app de la tienda externa
    } catch {
      setFailed(true);
    }
  }
  return { open, failed };
}
