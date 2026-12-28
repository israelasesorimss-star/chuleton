// ============================================================
// plans.ts — Lógica PURA de la suscripción (probada con Vitest).
// No importa react-native-purchases: usa solo la forma de sus datos,
// así se prueba sin módulos nativos.
// Reglas (CLAUDE.md §5.4, D-41):
//  - Precios y prueba gratis SIEMPRE los da la tienda (priceString,
//    introPrice). Nunca se escribe un precio en código.
//  - Premium = entitlement "premium" o "premium_coach" activo.
// ============================================================

export const PREMIUM_ENTITLEMENTS = ["premium", "premium_coach"] as const;

/** Lo mínimo de un paquete de RevenueCat que usa el paywall. */
export interface PlanPackage {
  identifier: string;
  packageType: string; // "MONTHLY" | "ANNUAL" | …
  product: {
    priceString: string;
    introPrice: { price: number; priceString: string; periodUnit: string; periodNumberOfUnits: number; cycles: number } | null;
  };
}

/** ¿Alguno de los accesos activos (CustomerInfo.entitlements.active) es premium? */
export function hasPremium(activeEntitlementKeys: string[]): boolean {
  return activeEntitlementKeys.some((k) => (PREMIUM_ENTITLEMENTS as readonly string[]).includes(k));
}

/** Solo mensual y anual (Prompt 9), mensual primero. Otros paquetes no se muestran. */
export function visiblePlans<P extends PlanPackage>(packages: P[]): P[] {
  const order: Record<string, number> = { MONTHLY: 0, ANNUAL: 1 };
  return packages.filter((p) => p.packageType in order).sort((a, b) => order[a.packageType] - order[b.packageType]);
}

export function planName(packageType: string): string {
  return packageType === "ANNUAL" ? "Anual" : packageType === "MONTHLY" ? "Mensual" : packageType;
}

/** "al mes" / "al año": el precio exacto viene de la tienda. */
export function planPriceLabel(p: PlanPackage): string {
  const per = p.packageType === "ANNUAL" ? "al año" : p.packageType === "MONTHLY" ? "al mes" : "";
  return per ? `${p.product.priceString} ${per}` : p.product.priceString;
}

const UNITS: Record<string, [string, string]> = {
  DAY: ["día", "días"], WEEK: ["semana", "semanas"], MONTH: ["mes", "meses"], YEAR: ["año", "años"],
};

/** Texto de la prueba gratis SI la tienda la ofrece (introPrice con precio 0); si no, null. */
export function trialLabel(p: PlanPackage): string | null {
  const intro = p.product.introPrice;
  if (!intro || intro.price !== 0) return null;
  const units = UNITS[intro.periodUnit];
  if (!units) return null;
  const n = intro.periodNumberOfUnits * Math.max(intro.cycles, 1);
  return `Prueba gratis de ${n} ${n === 1 ? units[0] : units[1]}`;
}

/** Errores de compra que se muestran (códigos de PURCHASES_ERROR_CODE). null = no mostrar nada. */
export function purchaseErrorMessage(code: string | undefined): string | null {
  switch (code) {
    case "1": return null; // el usuario canceló: no es un error
    case "10": case "35": return "Sin conexión. Revisa tu internet e intenta de nuevo.";
    case "20": return "Tu pago quedó pendiente. Cuando la tienda lo confirme, se activa Premium.";
    case "6": return "Esta cuenta de la tienda ya tiene la suscripción. Toca \"Restaurar compras\".";
    default: return "No se pudo completar la compra. Intenta de nuevo.";
  }
}
