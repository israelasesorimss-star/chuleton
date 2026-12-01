// ============================================================
// sign-in.ts — Acceso con Apple, Google y correo
// ------------------------------------------------------------
// Apple y Google son NATIVOS (decisión D-20): el sistema entrega un
// "ID token" y se lo pasamos a Supabase con signInWithIdToken.
// Cada función devuelve:
//   { ok: true }                      → hay sesión (el guard navega solo)
//   { ok: false, cancelled: true }    → el usuario cerró la ventana: no es error
//   { ok: false, message }            → texto listo para mostrar
// Nunca se registran correos ni tokens en logs (CLAUDE.md §5.1).
// ============================================================
import { Platform } from "react-native";
import * as AppleAuthentication from "expo-apple-authentication";
import { GoogleSignin, isErrorWithCode, isSuccessResponse, statusCodes } from "@react-native-google-signin/google-signin";
import type { AuthError } from "@supabase/supabase-js";
import { supabase } from "../../lib/supabase";
import { isNetworkError } from "../../lib/network";

export type SignInResult = { ok: true; info?: string } | { ok: false; cancelled?: boolean; message?: string };

const CANCELLED: SignInResult = { ok: false, cancelled: true };

// ---------- Apple (solo iOS) ----------------------------------
export async function signInWithApple(): Promise<SignInResult> {
  try {
    const credential = await AppleAuthentication.signInAsync({
      requestedScopes: [
        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        AppleAuthentication.AppleAuthenticationScope.EMAIL,
      ],
    });
    if (!credential.identityToken) return { ok: false, message: "Apple no devolvió tu identificación. Intenta de nuevo." };

    const { error } = await supabase.auth.signInWithIdToken({ provider: "apple", token: credential.identityToken });
    if (error) return { ok: false, message: authErrorMessage(error) };

    // Apple entrega el nombre SOLO la primera vez: lo guardamos en los metadatos
    // de la cuenta (auth), no en tablas de salud. Si falla, no bloquea el acceso.
    if (credential.fullName) {
      const fullName = AppleAuthentication.formatFullName(credential.fullName);
      if (fullName) await supabase.auth.updateUser({ data: { full_name: fullName } });
    }
    return { ok: true };
  } catch (e) {
    // Código documentado en expo-apple-authentication cuando el usuario cancela
    if ((e as { code?: string })?.code === "ERR_REQUEST_CANCELED") return CANCELLED;
    return { ok: false, message: unexpectedMessage(e) };
  }
}

/** El botón de Apple solo se muestra donde existe (iOS 13+). */
export async function isAppleAvailable(): Promise<boolean> {
  return Platform.OS === "ios" && (await AppleAuthentication.isAvailableAsync());
}

// ---------- Google (iOS y Android) ----------------------------
let googleConfigured = false;

function configureGoogle(): boolean {
  if (googleConfigured) return true;
  // webClientId es obligatorio para que el ID token lo acepte Supabase
  const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
  if (!webClientId) return false;
  GoogleSignin.configure({ webClientId, iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID });
  googleConfigured = true;
  return true;
}

export async function signInWithGoogle(): Promise<SignInResult> {
  if (!configureGoogle()) return { ok: false, message: "El acceso con Google aún no está configurado." };
  try {
    if (Platform.OS === "android") await GoogleSignin.hasPlayServices();
    const response = await GoogleSignin.signIn();
    if (!isSuccessResponse(response)) return CANCELLED;
    if (!response.data.idToken) return { ok: false, message: "Google no devolvió tu identificación. Intenta de nuevo." };

    const { error } = await supabase.auth.signInWithIdToken({ provider: "google", token: response.data.idToken });
    if (error) return { ok: false, message: authErrorMessage(error) };
    return { ok: true };
  } catch (e) {
    if (isErrorWithCode(e)) {
      if (e.code === statusCodes.SIGN_IN_CANCELLED || e.code === statusCodes.IN_PROGRESS) return CANCELLED;
      if (e.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
        return { ok: false, message: "Tu teléfono necesita Google Play Services actualizado." };
      }
    }
    return { ok: false, message: unexpectedMessage(e) };
  }
}

// ---------- Correo y contraseña --------------------------------
export async function signInWithEmail(email: string, password: string): Promise<SignInResult> {
  const invalid = validateEmailForm(email, password);
  if (invalid) return { ok: false, message: invalid };
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  return error ? { ok: false, message: authErrorMessage(error) } : { ok: true };
}

export async function signUpWithEmail(email: string, password: string): Promise<SignInResult> {
  const invalid = validateEmailForm(email, password);
  if (invalid) return { ok: false, message: invalid };
  const { data, error } = await supabase.auth.signUp({ email: email.trim(), password });
  if (error) return { ok: false, message: authErrorMessage(error) };
  // Si el proyecto pide confirmar el correo, no hay sesión todavía
  if (!data.session) return { ok: true, info: "Te enviamos un correo para confirmar tu cuenta. Ábrelo y vuelve a entrar." };
  return { ok: true };
}

// ---------- Cerrar sesión --------------------------------------
export async function signOut(): Promise<void> {
  // También cerramos Google para que la próxima vez deje elegir otra cuenta
  if (googleConfigured) await GoogleSignin.signOut().catch(() => undefined);
  await supabase.auth.signOut(); // dispara SIGNED_OUT → se vacía la caché (use-session.ts)
}

// ---------- Utilidades -----------------------------------------
/** Validación mínima en la app; la regla real de contraseña la impone Supabase. */
export function validateEmailForm(email: string, password: string): string | null {
  if (!/^\S+@\S+\.\S+$/.test(email.trim())) return "Escribe un correo válido.";
  if (password.length === 0) return "Escribe tu contraseña.";
  return null;
}

/** Traduce los códigos de error de Supabase Auth a mensajes en español. */
export function authErrorMessage(error: Pick<AuthError, "code" | "message" | "name">): string {
  if (isNetworkError(error)) return "Sin conexión. Revisa tu internet e intenta de nuevo.";
  switch (error.code) {
    case "invalid_credentials": return "Correo o contraseña incorrectos.";
    case "email_not_confirmed": return "Confirma tu correo antes de entrar (revisa tu bandeja).";
    case "user_already_exists": return "Ya existe una cuenta con ese correo. Inicia sesión.";
    case "weak_password": return "La contraseña es muy débil. Usa una más larga.";
    case "email_address_invalid": return "Escribe un correo válido.";
    case "over_request_rate_limit": return "Demasiados intentos. Espera un momento e intenta de nuevo.";
    default: return "No pudimos iniciar sesión. Intenta de nuevo.";
  }
}

function unexpectedMessage(e: unknown): string {
  return isNetworkError(e) ? "Sin conexión. Revisa tu internet e intenta de nuevo." : "No pudimos iniciar sesión. Intenta de nuevo.";
}
