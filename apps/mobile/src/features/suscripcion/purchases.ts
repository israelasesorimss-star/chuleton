// ============================================================
// purchases.ts — Única puerta a RevenueCat en la app (D-41).
// - La llave PÚBLICA de RevenueCat por plataforma va en .env
//   (EXPO_PUBLIC_REVENUECAT_IOS_KEY / _ANDROID_KEY). Nunca la secreta.
// - El usuario de RevenueCat = el id de Supabase (Purchases.logIn):
//   así el webhook sabe de quién es cada compra.
// - Se carga con require() al usarse: en web y en pruebas no se toca
//   el módulo nativo.
// ============================================================
import { Platform } from "react-native";

type Purchases = typeof import("react-native-purchases").default;

/** Llave pública de la plataforma, o null si no está configurada (o es el ejemplo de .env.example). */
export function revenueCatKey(): string | null {
  // Acceso directo a process.env.EXPO_PUBLIC_…: Expo los incrusta al compilar
  const key = Platform.OS === "ios" ? process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY
    : Platform.OS === "android" ? process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY : undefined;
  return key && !key.endsWith("_xxx") ? key : null;
}

/** Desarrollo sin llaves de RevenueCat: la app NO bloquea pantallas (para poder probarla).
 *  El servidor sí bloquea el coach (coach-ai responde 402 sin suscripción). */
export function isDevUnlocked(): boolean {
  return __DEV__ && revenueCatKey() === null;
}

let configured = false;
let currentUser: string | null = null;

/** RevenueCat listo para ESTE usuario, o null si no hay llave en esta plataforma. */
export async function purchasesFor(userId: string): Promise<Purchases | null> {
  const key = revenueCatKey();
  if (!key) return null;
  const P = (require("react-native-purchases") as { default: Purchases }).default;
  if (!configured) {
    P.configure({ apiKey: key, appUserID: userId }); // una sola vez por arranque
    configured = true;
    currentUser = userId;
  } else if (currentUser !== userId) {
    await P.logIn(userId); // otra cuenta en el mismo teléfono
    currentUser = userId;
  }
  return P;
}

/** Al cerrar sesión: las compras del siguiente usuario no se mezclan con las de este. */
export async function logOutPurchases(): Promise<void> {
  if (!configured || currentUser === null) return;
  try {
    await (require("react-native-purchases") as { default: Purchases }).default.logOut();
  } catch {
    // ya era anónimo: nada que hacer
  }
  currentUser = null;
}
