// ============================================================
// AccessScreen — Pantalla de acceso (Apple · Google · correo)
// ------------------------------------------------------------
// Estructura:
//  1) Encabezado con el nombre de la app
//  2) Botón de Apple (solo iOS; Apple exige su botón oficial)
//  3) Botón de Google
//  4) Formulario de correo con modo "entrar" / "crear cuenta"
//  5) Mensaje de error / aviso (sin conexión, credenciales, etc.)
// No navega por su cuenta: al haber sesión, el guard de _layout
// manda a /onboarding o a las pestañas según el perfil.
// ============================================================
import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import * as AppleAuthentication from "expo-apple-authentication";
import { useTheme } from "../../theme";
import {
  isAppleAvailable, signInWithApple, signInWithEmail, signInWithGoogle, signUpWithEmail, type SignInResult,
} from "./sign-in";

type Mode = "entrar" | "crear";

export function AccessScreen() {
  const { color, font, space, radius, touch } = useTheme();
  const [appleAvailable, setAppleAvailable] = useState(false);
  const [mode, setMode] = useState<Mode>("entrar");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false); // evita dobles toques mientras responde el servidor
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  useEffect(() => {
    isAppleAvailable().then(setAppleAvailable).catch(() => setAppleAvailable(false));
  }, []);

  // Corre cualquier método de acceso y muestra su resultado
  async function run(action: () => Promise<SignInResult>) {
    if (busy) return;
    setBusy(true); setError(null); setInfo(null);
    const result = await action();
    setBusy(false);
    if (result.ok) setInfo(result.info ?? null);
    else if (!result.cancelled) setError(result.message ?? "No pudimos iniciar sesión. Intenta de nuevo.");
  }

  // Estilos compartidos (todo desde tokens: nada de hex sueltos)
  const input = {
    minHeight: touch.minTarget, borderRadius: radius.card, borderWidth: 1, borderColor: color.border,
    backgroundColor: color.surface, color: color.text, fontSize: font.size.md, paddingHorizontal: space[4], marginTop: space[3],
  } as const;
  const button = (filled: boolean) => ({
    minHeight: touch.minTarget, borderRadius: radius.pill, alignItems: "center", justifyContent: "center",
    marginTop: space[3], backgroundColor: filled ? color.accent : color.surface,
    borderWidth: filled ? 0 : 1, borderColor: color.border, opacity: busy ? 0.6 : 1,
  } as const);

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: color.bg }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={{ padding: space[6], paddingTop: space[12] }} keyboardShouldPersistTaps="handled">
        {/* 1) Encabezado */}
        <Text style={{ color: color.text, fontSize: font.size.display, fontWeight: "700" }}>CHULETÓN</Text>
        <Text style={{ color: color.textMuted, fontSize: font.size.md, marginTop: space[2], marginBottom: space[8] }}>
          Pierde grasa sin perder músculo.
        </Text>

        {/* 2) Apple: botón oficial (guía de Apple), solo donde está disponible */}
        {appleAvailable && (
          <AppleAuthentication.AppleAuthenticationButton
            buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
            // Modo oscuro por defecto (D-17): botón blanco sobre fondo carbón
            buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.WHITE}
            cornerRadius={radius.card}
            style={{ height: touch.minTarget, marginTop: space[3] }}
            onPress={() => run(signInWithApple)}
          />
        )}

        {/* 3) Google */}
        <Pressable accessibilityRole="button" disabled={busy} onPress={() => run(signInWithGoogle)} style={button(false)}>
          <Text style={{ color: color.text, fontSize: font.size.md, fontWeight: "600" }}>Continuar con Google</Text>
        </Pressable>

        {/* 4) Correo */}
        <Text style={{ color: color.textMuted, fontSize: font.size.sm, textAlign: "center", marginTop: space[6] }}>
          o con tu correo
        </Text>
        <TextInput
          accessibilityLabel="Correo"
          placeholder="Correo"
          placeholderTextColor={color.textMuted}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          textContentType="emailAddress"
          value={email}
          onChangeText={setEmail}
          style={input}
        />
        <TextInput
          accessibilityLabel="Contraseña"
          placeholder="Contraseña"
          placeholderTextColor={color.textMuted}
          secureTextEntry
          autoComplete={mode === "crear" ? "new-password" : "current-password"}
          textContentType={mode === "crear" ? "newPassword" : "password"}
          value={password}
          onChangeText={setPassword}
          style={input}
        />
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          onPress={() => run(() => (mode === "entrar" ? signInWithEmail(email, password) : signUpWithEmail(email, password)))}
          style={button(true)}
        >
          <Text style={{ color: color.onAccent, fontSize: font.size.md, fontWeight: "700" }}>
            {busy ? "Un momento…" : mode === "entrar" ? "Entrar" : "Crear cuenta"}
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => { setMode(mode === "entrar" ? "crear" : "entrar"); setError(null); setInfo(null); }}
          style={{ minHeight: touch.minTarget, alignItems: "center", justifyContent: "center", marginTop: space[2] }}
        >
          <Text style={{ color: color.accent, fontSize: font.size.md }}>
            {mode === "entrar" ? "¿No tienes cuenta? Créala" : "¿Ya tienes cuenta? Entra"}
          </Text>
        </Pressable>

        {/* 5) Mensajes (el lector de pantalla los anuncia) */}
        {error && (
          <Text accessibilityLiveRegion="polite" style={{ color: color.danger, fontSize: font.size.md, marginTop: space[4] }}>
            {error}
          </Text>
        )}
        {info && (
          <Text accessibilityLiveRegion="polite" style={{ color: color.success, fontSize: font.size.md, marginTop: space[4] }}>
            {info}
          </Text>
        )}

        {/* Textos legales: los redacta un abogado (CLAUDE.md §6) */}
        <Text style={{ color: color.textMuted, fontSize: font.size.xs, marginTop: space[8], textAlign: "center" }}>
          [TEXTO LEGAL PENDIENTE: aceptación de Términos y Aviso de privacidad]
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
