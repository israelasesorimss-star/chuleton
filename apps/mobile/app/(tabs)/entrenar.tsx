// ============================================================
// Pestaña "Entrenar" (Etapa 4) — semana tipo del programa activo.
// Estructura:
//  1) Encabezado + aviso de series pendientes de subir (sin conexión)
//  2) Aviso de pierna pesada si ayer hubo squash (solo aviso)
//  3) Lunes a domingo: sesión de cada día (hoy resaltado) → "Empezar"
//  4) "Registrar partido de squash"
// Estados: cargando · sin conexión · error · sin programa.
// ============================================================
import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { router } from "expo-router";
import { heavyLegsWarning } from "@chuleton/core";
import { useTheme } from "../../src/theme";
import { isNetworkError } from "../../src/lib/network";
import { ScreenState } from "../../src/components/ScreenState";
import { PrimaryButton } from "../../src/components/PrimaryButton";
import { useWeek } from "../../src/features/entrenar/use-week";
import { syncNow, useAutoSync, usePendingSets, useSyncStatus } from "../../src/features/entrenar/sync";
import { WEEKDAY_LABEL, weekdayOf } from "../../src/features/entrenar/training-helpers";
import { PremiumGate } from "../../src/features/suscripcion/PremiumGate";

// Premium (D-41): sin suscripción se muestra PremiumGate en lugar de la pantalla
export default function Entrenar() {
  return (
    <PremiumGate feature="Entrenar">
      <EntrenarScreen />
    </PremiumGate>
  );
}

function EntrenarScreen() {
  const { color, font, space, radius, touch } = useTheme();
  useAutoSync(); // sube lo que quedó pendiente al abrir y al volver a la app
  const week = useWeek();
  const pendingSets = usePendingSets();
  const syncStatus = useSyncStatus();

  if (week.isPending) return <ScreenState kind="loading" message="Cargando tu semana…" />;
  if (week.isError) {
    const offline = isNetworkError(week.error);
    return <ScreenState kind={offline ? "offline" : "error"} message={offline ? undefined : "No pudimos cargar tu programa. Intenta de nuevo."} onRetry={() => week.refetch()} />;
  }
  const w = week.data;
  const todayWeekday = weekdayOf(w.today);
  const todaySession = w.sessions.find((s) => s.weekday === todayWeekday);
  const legsWarning = todaySession ? heavyLegsWarning(w.squashYesterday, todaySession.exercises.map((e) => e.pattern)) : null;

  return (
    <ScrollView
      style={{ backgroundColor: color.bg }}
      contentContainerStyle={{ padding: space[6], paddingTop: space[12], gap: space[4] }}
      refreshControl={<RefreshControl refreshing={week.isRefetching} onRefresh={() => { void week.refetch(); void syncNow(); }} tintColor={color.accent} />}
    >
      {/* 1) Encabezado */}
      <Text accessibilityRole="header" style={{ color: color.text, fontSize: font.size.xxl, fontWeight: "700" }}>Entrenar</Text>
      {w.programName && <Text style={{ color: color.textMuted, fontSize: font.size.sm }}>{w.programName}</Text>}

      {pendingSets > 0 && (
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderWidth: 1, borderColor: color.warning, borderRadius: radius.card, padding: space[3] }}>
          <Text style={{ color: color.warning, fontSize: font.size.sm, flex: 1 }}>
            {pendingSets === 1 ? "1 serie guardada en tu teléfono" : `${pendingSets} series guardadas en tu teléfono`}
            {syncStatus === "offline" ? " · sin conexión" : syncStatus === "error" ? " · no se pudieron subir" : ""}
          </Text>
          <Pressable accessibilityRole="button" onPress={() => void syncNow()} disabled={syncStatus === "syncing"}
            style={{ minHeight: touch.minTarget, justifyContent: "center", paddingLeft: space[3] }}>
            <Text style={{ color: color.accent, fontSize: font.size.sm }}>{syncStatus === "syncing" ? "Subiendo…" : "Subir ahora"}</Text>
          </Pressable>
        </View>
      )}

      {/* 2) Aviso de pierna pesada tras squash (no reprograma) */}
      {legsWarning && (
        <View accessibilityRole="alert" style={{ borderWidth: 1, borderColor: color.warning, borderRadius: radius.card, padding: space[3] }}>
          <Text style={{ color: color.warning, fontSize: font.size.sm }}>{legsWarning}</Text>
        </View>
      )}

      {/* 3) Semana tipo */}
      {w.sessions.length === 0 ? (
        <View style={{ borderWidth: 1, borderColor: color.border, borderRadius: radius.card, padding: space[4], gap: space[2] }}>
          <Text style={{ color: color.text, fontSize: font.size.lg, fontWeight: "700" }}>Aún no tienes programa</Text>
          <Text style={{ color: color.textMuted, fontSize: font.size.md }}>Tu coach o la app te asignarán uno. [DATO PENDIENTE: generación de programas]</Text>
        </View>
      ) : (
        WEEKDAY_LABEL.map((label, i) => {
          const weekday = i + 1;
          const s = w.sessions.find((x) => x.weekday === weekday);
          const isToday = weekday === todayWeekday;
          return (
            <View key={label} style={{
              backgroundColor: s ? color.surface : "transparent", borderRadius: radius.card, padding: space[4], gap: space[2],
              borderWidth: isToday ? 2 : 1, borderColor: isToday ? color.accent : color.border,
            }}>
              <Text style={{ color: color.textMuted, fontSize: font.size.sm }}>{label}{isToday ? " · hoy" : ""}</Text>
              {s ? (
                <>
                  <Text style={{ color: color.text, fontSize: font.size.lg, fontWeight: "700" }}>{s.focus}</Text>
                  <Text style={{ color: color.textMuted, fontSize: font.size.sm }}>{s.exercises.map((e) => e.name).join(", ")}</Text>
                  {s.isHighIntensity && <Text style={{ color: color.warning, fontSize: font.size.xs }}>Alta intensidad</Text>}
                  <PrimaryButton label={isToday ? "Empezar sesión" : "Hacer esta sesión"} variant={isToday ? "primary" : "secondary"}
                    onPress={() => router.push({ pathname: "/sesion/[id]", params: { id: s.id } })} />
                </>
              ) : (
                <Text style={{ color: color.textMuted, fontSize: font.size.md }}>Descanso</Text>
              )}
            </View>
          );
        })
      )}

      {/* 4) Squash */}
      <PrimaryButton label="Registrar partido de squash" variant="secondary" onPress={() => router.push("/squash")} />
    </ScrollView>
  );
}
