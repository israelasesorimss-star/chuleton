// ============================================================
// use-premium.ts — ¿Este usuario tiene CHULETÓN Premium? (D-41)
// Dos fuentes, basta con una:
//  1) RevenueCat en el teléfono: se activa al instante tras comprar y
//     funciona sin conexión (el SDK guarda la última respuesta).
//  2) La base (is_premium(), espejo que mantiene el webhook): cubre
//     compras hechas en otro teléfono.
// La seguridad real está en el servidor (coach-ai revisa is_premium);
// esto solo decide qué pantalla mostrar.
// ============================================================
import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../../lib/supabase";
import { useSessionValue } from "../auth/use-session";
import { hasPremium } from "./plans";
import { isDevUnlocked, purchasesFor } from "./purchases";

export const premiumKey = (userId: string | undefined) => ["premium", userId] as const;
export type PremiumState = "loading" | "premium" | "free";

/** Nunca lanza: si todo falla, el usuario se ve como gratis (y puede restaurar compras). */
export async function checkPremium(userId: string): Promise<boolean> {
  try {
    const P = await purchasesFor(userId);
    if (P) {
      const info = await P.getCustomerInfo();
      if (hasPremium(Object.keys(info.entitlements.active))) return true;
    }
  } catch {
    // sin RevenueCat disponible: se revisa la base
  }
  try {
    const { data, error } = await supabase.rpc("is_premium");
    return !error && data === true;
  } catch {
    return false;
  }
}

export function usePremium(): { state: PremiumState } {
  const userId = useSessionValue()?.user.id;
  const queryClient = useQueryClient();
  const dev = isDevUnlocked();
  const query = useQuery({
    queryKey: premiumKey(userId),
    queryFn: () => checkPremium(userId!),
    enabled: !!userId && !dev,
    staleTime: 5 * 60 * 1000,
  });

  // Si RevenueCat avisa un cambio (compra, renovación, vencimiento), se vuelve a revisar
  useEffect(() => {
    if (!userId || dev) return;
    let remove: (() => void) | null = null;
    let alive = true;
    void purchasesFor(userId).then((P) => {
      if (!P || !alive) return;
      const listener = () => { void queryClient.invalidateQueries({ queryKey: premiumKey(userId) }); };
      P.addCustomerInfoUpdateListener(listener);
      remove = () => { P.removeCustomerInfoUpdateListener(listener); };
    }).catch(() => undefined);
    return () => { alive = false; remove?.(); };
  }, [userId, dev, queryClient]);

  if (dev) return { state: "premium" };
  if (query.data === undefined) return { state: "loading" };
  return { state: query.data ? "premium" : "free" };
}
