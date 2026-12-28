// ============================================================
// Pantalla "Datos del reloj" (Etapa 8)
// Estructura:
//  1) Qué se lee y para qué (antes de pedir cualquier permiso)
//  2) Estado de la conexión: conectar / sincronizar ahora / dejar de leer
//  3) Privacidad: solo lectura; cómo quitar el permiso
// Negar permisos NO rompe nada: la app sigue con lo que registres a mano.
// Estados: cargando · no disponible · sin conexión · error · sin datos.
// ============================================================
import { useEffect, useState } from "react";
import { Platform, Pressable, ScrollView, Text, View } from "react-native";
import { router } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { useTheme } from "../src/theme";
import { ScreenState } from "../src/components/ScreenState";
import { PrimaryButton } from "../src/components/PrimaryButton";
import { useSessionValue } from "../src/features/auth/use-session";
import { getHealthSource, type Availability } from "../src/features/salud/health-source";
import { isHealthEnabled, lastHealthSync, setHealthEnabled, syncHealth, type SyncResult } from "../src/features/salud/health-sync";
import { todayKey } from "../src/features/hoy/use-today";
import { progressKey } from "../src/features/progreso/use-progress";
import { track } from "../src/lib/telemetry";

const DATA = [
  { name: "Pasos", use: "Se muestran en Hoy." },
  { name: "Peso", use: "Cuenta en tu peso tendencial y en el ajuste semanal (uno por día del reloj o báscula)." },
  { name: "Sueño", use: "Se guarda en tu cuenta; por ahora no cambia tu plan." },
  { name: "Frecuencia cardiaca en reposo", use: "Se guarda en tu cuenta; por ahora no cambia tu plan." },
  { name: "Variabilidad cardiaca (HRV)", use: "Se guarda en tu cuenta; por ahora no cambia tu plan." },
  { name: "VO2máx", use: "Se guarda en tu cuenta; por ahora no cambia tu plan." },
];

const RESULT_TEXT: Record<SyncResult["status"], string> = {
  ok: "",
  skipped: "",
  unsupported: "Este teléfono no tiene datos de salud disponibles.",
  no_consent: "Falta tu consentimiento de datos de salud. Sin él no guardamos estos datos.",
  offline: "Sin conexión. Lo intentamos de nuevo cuando vuelvas a la app.",
  error: "No pudimos sincronizar. Intenta de nuevo.",
};

export default function Salud() {
  const { color, font, space, radius, touch } = useTheme();
  const userId = useSessionValue()?.user.id;
  const queryClient = useQueryClient();
  const source = getHealthSource();
  const [availability, setAvailability] = useState<Availability | "checking">("checking");
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [last, setLast] = useState<Date | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      const a: Availability = source ? await source.availability().catch(() => "unsupported" as const) : "unsupported";
      const [on, l] = await Promise.all([isHealthEnabled(), lastHealthSync()]);
      if (alive) { setAvailability(a); setEnabled(on); setLast(l); }
    })();
    return () => { alive = false; };
  }, [source]);

  async function runSync() {
    const r = await syncHealth({ force: true });
    if (r.status === "ok") {
      setLast(await lastHealthSync());
      setMessage(r.days > 0 ? `Listo: ${r.days} ${r.days === 1 ? "día" : "días"} con datos.` : "Sin datos de los últimos 7 días en tu teléfono.");
      if (r.days > 0) {
        void queryClient.invalidateQueries({ queryKey: todayKey(userId) });
        void queryClient.invalidateQueries({ queryKey: progressKey(userId) });
      }
    } else {
      setMessage(RESULT_TEXT[r.status] || null);
    }
  }

  async function onConnect() {
    if (!source) return;
    setBusy(true); setMessage(null);
    try {
      const ok = await source.requestAccess();
      if (!ok) { setMessage("No diste permiso. Puedes conectarlo cuando quieras; la app funciona igual sin estos datos."); return; }
      await setHealthEnabled(true);
      track("reloj_conectado", { plataforma: Platform.OS });
      setEnabled(true);
      await runSync();
    } catch {
      setMessage("No pudimos pedir el permiso. Intenta de nuevo.");
    } finally {
      setBusy(false);
    }
  }

  async function onSyncNow() {
    setBusy(true); setMessage(null);
    await runSync();
    setBusy(false);
  }

  async function onDisconnect() {
    await setHealthEnabled(false);
    setEnabled(false);
    setMessage("Dejamos de leer. Lo ya guardado sigue en tu cuenta.");
  }

  if (availability === "checking" || enabled === null) return <ScreenState kind="loading" message="Revisando tu teléfono…" />;

  const platformName = Platform.OS === "ios" ? "Salud de Apple" : "Health Connect";
  return (
    <ScrollView style={{ backgroundColor: color.bg }} contentContainerStyle={{ padding: space[6], paddingTop: space[12], gap: space[4] }}>
      <Pressable accessibilityRole="button" onPress={() => router.back()} style={{ minHeight: touch.minTarget, justifyContent: "center", alignSelf: "flex-start" }}>
        <Text style={{ color: color.accent, fontSize: font.size.md }}>‹ Volver</Text>
      </Pressable>
      <Text accessibilityRole="header" style={{ color: color.text, fontSize: font.size.xxl, fontWeight: "700" }}>Datos del reloj</Text>
      <Text style={{ color: color.textMuted, fontSize: font.size.md }}>
        Leemos de {platformName} lo que registran tu teléfono, tu reloj o tu báscula. {Platform.OS === "android" ? "Si usas Galaxy Watch, llega por Samsung Health." : ""}
      </Text>

      {/* 1) Qué se lee y para qué */}
      <View style={{ backgroundColor: color.surface, borderRadius: radius.card, padding: space[4], gap: space[3] }}>
        {DATA.map((d) => (
          <View key={d.name} style={{ gap: space[1] }}>
            <Text style={{ color: color.text, fontSize: font.size.md, fontWeight: "700" }}>{d.name}</Text>
            <Text style={{ color: color.textMuted, fontSize: font.size.sm }}>{d.use}</Text>
          </View>
        ))}
      </View>

      {/* 2) Estado de la conexión */}
      {availability === "unsupported" ? (
        <Text style={{ color: color.textMuted, fontSize: font.size.md }}>Este dispositivo no tiene datos de salud disponibles. Puedes seguir registrando a mano.</Text>
      ) : availability === "not_installed" ? (
        <Text style={{ color: color.textMuted, fontSize: font.size.md }}>Necesitas instalar o actualizar Health Connect desde Google Play y volver aquí.</Text>
      ) : enabled ? (
        <View style={{ gap: space[3] }}>
          <Text style={{ color: color.text, fontSize: font.size.md }}>
            Conectado. {last ? `Última sincronización: ${last.toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short" })}.` : "Aún sin sincronizar."}
          </Text>
          <PrimaryButton label="Sincronizar ahora" onPress={onSyncNow} busy={busy} />
          <PrimaryButton label="Dejar de leer" variant="secondary" onPress={onDisconnect} disabled={busy} />
        </View>
      ) : (
        <PrimaryButton label={`Conectar con ${platformName}`} onPress={onConnect} busy={busy} />
      )}

      {message && <Text accessibilityLiveRegion="polite" style={{ color: color.text, fontSize: font.size.sm }}>{message}</Text>}

      {/* 3) Privacidad */}
      <Text style={{ color: color.textMuted, fontSize: font.size.sm }}>
        Solo leemos: nunca escribimos en {platformName}. Para quitar el permiso, hazlo en {Platform.OS === "ios" ? "Configuración › Salud › Acceso a datos" : "la app Health Connect"}.
      </Text>
      {source?.openSettings && availability === "available" && (
        <Pressable accessibilityRole="button" onPress={() => source.openSettings?.()} style={{ minHeight: touch.minTarget, justifyContent: "center", alignSelf: "flex-start" }}>
          <Text style={{ color: color.accent, fontSize: font.size.sm }}>Abrir Health Connect</Text>
        </Pressable>
      )}
      <Text style={{ color: color.textMuted, fontSize: font.size.xs }}>Aviso de privacidad de datos de salud: [TEXTO LEGAL PENDIENTE]</Text>
    </ScrollView>
  );
}
