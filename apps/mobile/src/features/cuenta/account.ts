// ============================================================
// account.ts — Exportar y borrar cuenta (Etapa 10, D-42).
// - Exportar: export_my_data() (migración 0013) → archivo JSON en la
//   caché del teléfono → hoja de compartir (guárdalo o mándatelo).
// - Borrar: Edge Function delete-account (solo el servidor puede borrar
//   en auth.users). Después se limpia todo lo local.
// Nunca se registra el contenido exportado (datos de salud).
// ============================================================
import { FunctionsFetchError, FunctionsHttpError } from "@supabase/supabase-js";
import { supabase } from "../../lib/supabase";
import { isNetworkError } from "../../lib/network";
import { resetTelemetry, track } from "../../lib/telemetry";
import { logOutPurchases } from "../suscripcion/purchases";

export const CONFIRM_WORD = "BORRAR";
export type AccountResult = { ok: true } | { ok: false; kind: "offline" | "error"; message: string };

const OFFLINE: AccountResult = { ok: false, kind: "offline", message: "Sin conexión. Revisa tu internet e intenta de nuevo." };

export async function exportMyData(): Promise<AccountResult> {
  const { data, error } = await supabase.rpc("export_my_data");
  if (error) return isNetworkError(error) ? OFFLINE : { ok: false, kind: "error", message: "No pudimos preparar tus datos. Intenta de nuevo." };
  try {
    // require(): módulos nativos solo al usarse (pruebas y web no los cargan)
    const { File, Paths } = require("expo-file-system") as typeof import("expo-file-system");
    const Sharing = require("expo-sharing") as typeof import("expo-sharing");
    const file = new File(Paths.cache, "chuleton-mis-datos.json");
    if (file.exists) file.delete();
    file.create();
    await file.write(JSON.stringify(data, null, 2));
    await Sharing.shareAsync(file.uri, { mimeType: "application/json", UTI: "public.json", dialogTitle: "Tus datos de CHULETÓN" });
    track("datos_exportados");
    return { ok: true };
  } catch {
    return { ok: false, kind: "error", message: "No pudimos guardar el archivo. Intenta de nuevo." };
  }
}

export async function deleteMyAccount(): Promise<AccountResult> {
  const { error } = await supabase.functions.invoke("delete-account", { body: { confirm: CONFIRM_WORD } });
  if (error) {
    if (error instanceof FunctionsFetchError || isNetworkError(error)) return OFFLINE;
    let message = "No pudimos borrar tu cuenta. Intenta en unos minutos.";
    if (error instanceof FunctionsHttpError) {
      const body = await (error.context as Response).json().catch(() => null);
      if (body && typeof body.error === "string") message = body.error;
    }
    return { ok: false, kind: "error", message };
  }
  // La cuenta ya no existe: se limpia lo local (sesión solo en este teléfono)
  track("cuenta_borrada");
  resetTelemetry();
  await logOutPurchases();
  await supabase.auth.signOut({ scope: "local" }); // el guard manda a /acceso
  return { ok: true };
}
