// ============================================================
// app.config.ts — Configuración dinámica de Expo.
// Toma todo de app.json y solo agrega lo que depende de .env:
// el esquema de URL de Google para iOS (es el "iOS client ID"
// al revés, p. ej. com.googleusercontent.apps.123-abc).
// Así ningún ID de cliente queda escrito en el código.
// ============================================================
import type { ConfigContext, ExpoConfig } from "expo/config";

export default ({ config }: ConfigContext): ExpoConfig => {
  const iosUrlScheme = process.env.EXPO_PUBLIC_GOOGLE_IOS_URL_SCHEME;
  const plugins = [...(config.plugins ?? [])];

  if (iosUrlScheme) {
    plugins.push(["@react-native-google-signin/google-signin", { iosUrlScheme }]);
  } else {
    // No bloquea el desarrollo: el botón de Google mostrará "aún no está configurado".
    console.warn("[app.config] Falta EXPO_PUBLIC_GOOGLE_IOS_URL_SCHEME: Google Sign-In no se configurará en iOS.");
  }

  return { ...config, name: config.name ?? "CHULETÓN", slug: config.slug ?? "chuleton", plugins };
};
