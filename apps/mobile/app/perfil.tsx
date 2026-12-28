// ============================================================
// Perfil — quién eres, suscripción, reloj, exportar tus datos,
// borrar tu cuenta (Etapa 10, D-42) y cerrar sesión.
// Es una pantalla de la pila (no una 6ª pestaña): se abre desde Hoy
// y también desde el onboarding, para no quedar atrapado ahí.
// ============================================================
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { router } from "expo-router";
import { useTheme } from "../src/theme";
import { useSessionValue } from "../src/features/auth/use-session";
import { signOut } from "../src/features/auth/sign-in";
import { logOutPurchases } from "../src/features/suscripcion/purchases";
import { ScreenState } from "../src/components/ScreenState";
import { exportMyData } from "../src/features/cuenta/account";

export default function Perfil() {
  const { color, font, space, radius, touch } = useTheme();
  const session = useSessionValue();
  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportMsg, setExportMsg] = useState<string | null>(null);

  // Sin sesión el guard nos saca de aquí; mientras tanto, estado de carga
  if (!session) return <ScreenState kind="loading" />;

  // Correo o, si entró con Apple y ocultó su correo, solo el nombre del proveedor
  const email = session.user.email ?? "Correo oculto";
  const provider = session.user.app_metadata.provider ?? "email";

  async function onSignOut() {
    setBusy(true);
    await logOutPurchases(); // las compras del siguiente usuario no se mezclan con las tuyas
    await signOut(); // el guard manda a /acceso al cambiar la sesión
    setBusy(false);
  }

  async function onExport() {
    setExporting(true); setExportMsg(null);
    const r = await exportMyData();
    setExporting(false);
    setExportMsg(r.ok ? null : r.message);
  }

  return (
    <View style={{ flex: 1, backgroundColor: color.bg, padding: space[6], paddingTop: space[12] }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Regresar"
        onPress={() => router.back()}
        style={{ minHeight: touch.minTarget, justifyContent: "center", alignSelf: "flex-start" }}
      >
        <Text style={{ color: color.accent, fontSize: font.size.md }}>Regresar</Text>
      </Pressable>

      <Text style={{ color: color.text, fontSize: font.size.xxl, fontWeight: "700", marginTop: space[4] }}>Perfil</Text>

      <View style={{ backgroundColor: color.surface, borderRadius: radius.card, padding: space[4], marginTop: space[6] }}>
        <Text style={{ color: color.textMuted, fontSize: font.size.sm }}>CUENTA</Text>
        <Text style={{ color: color.text, fontSize: font.size.md, marginTop: space[2] }}>{email}</Text>
        <Text style={{ color: color.textMuted, fontSize: font.size.sm, marginTop: space[1] }}>Acceso con {provider}</Text>
      </View>

      {/* Suscripción: planes, estado y administrar (D-41) */}
      <Pressable accessibilityRole="button" onPress={() => router.push("/suscripcion")}
        style={{ minHeight: touch.minTarget, justifyContent: "center", marginTop: space[4], alignSelf: "flex-start" }}>
        <Text style={{ color: color.accent, fontSize: font.size.md }}>Suscripción</Text>
      </Pressable>

      {/* Datos del reloj (HealthKit / Health Connect): permiso explícito en su pantalla */}
      <Pressable accessibilityRole="button" onPress={() => router.push("/salud")}
        style={{ minHeight: touch.minTarget, justifyContent: "center", marginTop: space[4], alignSelf: "flex-start" }}>
        <Text style={{ color: color.accent, fontSize: font.size.md }}>Datos del reloj</Text>
      </Pressable>

      {/* Derecho de acceso: todos tus datos en un archivo JSON (D-42) */}
      <Pressable accessibilityRole="button" disabled={exporting} accessibilityState={{ busy: exporting }} onPress={() => void onExport()}
        style={{ minHeight: touch.minTarget, justifyContent: "center", marginTop: space[4], alignSelf: "flex-start" }}>
        <Text style={{ color: color.accent, fontSize: font.size.md }}>{exporting ? "Preparando tus datos…" : "Exportar mis datos"}</Text>
      </Pressable>
      {exportMsg && <Text accessibilityLiveRegion="polite" style={{ color: color.danger, fontSize: font.size.sm }}>{exportMsg}</Text>}

      {/* Licencias de terceros (contenido 3D): la de gym3d exige mostrarse en la app */}
      <Pressable accessibilityRole="button" onPress={() => router.push("/licencias")}
        style={{ minHeight: touch.minTarget, justifyContent: "center", marginTop: space[4], alignSelf: "flex-start" }}>
        <Text style={{ color: color.accent, fontSize: font.size.md }}>Licencias</Text>
      </Pressable>

      {/* Derecho de cancelación: borra la cuenta y todos sus datos (pide confirmar) */}
      <Pressable accessibilityRole="button" onPress={() => router.push("/borrar-cuenta")}
        style={{ minHeight: touch.minTarget, justifyContent: "center", marginTop: space[4], alignSelf: "flex-start" }}>
        <Text style={{ color: color.danger, fontSize: font.size.md }}>Borrar mi cuenta</Text>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        disabled={busy}
        onPress={onSignOut}
        style={{
          marginTop: "auto", minHeight: touch.minTarget, borderRadius: radius.pill, borderWidth: 1,
          borderColor: color.danger, alignItems: "center", justifyContent: "center", opacity: busy ? 0.6 : 1,
        }}
      >
        <Text style={{ color: color.danger, fontSize: font.size.md, fontWeight: "700" }}>
          {busy ? "Cerrando sesión…" : "Cerrar sesión"}
        </Text>
      </Pressable>
    </View>
  );
}
