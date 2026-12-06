// ============================================================
// Pestaña "Progreso" (Etapa 5)
// Estructura:
//  1) Encabezado + "Registrar medida"
//  2) Check-in semanal: tarjeta para aceptar/rechazar la propuesta
//     (o botón para pedir el de esta semana)
//  3) Peso: pesajes del día (puntos) + peso tendencial (línea, core)
//  4) Cintura: con índice cintura/estatura y la cintura meta (core)
//  5) Fuerza: 1RM estimado por ejercicio (elige el ejercicio)
// Estados: cargando · sin conexión · error · sin datos por gráfica.
// ============================================================
import { useState } from "react";
import { Pressable, RefreshControl, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { router } from "expo-router";
import { useTheme } from "../../src/theme";
import { isNetworkError } from "../../src/lib/network";
import { ScreenState } from "../../src/components/ScreenState";
import { PrimaryButton } from "../../src/components/PrimaryButton";
import { LineChart } from "../../src/components/LineChart";
import { CheckinCard } from "../../src/features/progreso/CheckinCard";
import { useProgress, useRequestCheckin, type ProgressData } from "../../src/features/progreso/use-progress";
import { WHTR_LABEL } from "../../src/features/onboarding/labels";

export default function Progreso() {
  const { color, font, space } = useTheme();
  const progress = useProgress();
  const { width } = useWindowDimensions();
  const chartWidth = width - space[6] * 2 - space[4] * 2; // ancho de pantalla menos márgenes y relleno de la tarjeta

  if (progress.isPending) return <ScreenState kind="loading" message="Cargando tu progreso…" />;
  if (progress.isError) {
    const offline = isNetworkError(progress.error);
    return <ScreenState kind={offline ? "offline" : "error"} message={offline ? undefined : "No pudimos cargar tu progreso. Intenta de nuevo."} onRetry={() => progress.refetch()} />;
  }
  const d = progress.data;

  return (
    <ScrollView
      style={{ backgroundColor: color.bg }}
      contentContainerStyle={{ padding: space[6], paddingTop: space[12], gap: space[4] }}
      refreshControl={<RefreshControl refreshing={progress.isRefetching} onRefresh={() => { void progress.refetch(); }} tintColor={color.accent} />}
    >
      <Text accessibilityRole="header" style={{ color: color.text, fontSize: font.size.xxl, fontWeight: "700" }}>Progreso</Text>
      <PrimaryButton label="Registrar medida" onPress={() => router.push("/registrar-medida")} />

      {d.pendingCheckin ? <CheckinCard checkin={d.pendingCheckin} /> : <RequestCheckin />}

      <LineChart
        title="Peso"
        subtitle="Puntos: tus pesajes · Línea: peso tendencial (suaviza agua y sal)"
        line={d.weightTrend}
        dots={d.weightRaw}
        unit="kg"
        valueLabel="Tendencia"
        width={chartWidth}
        emptyText="Registra tu primer pesaje para ver tu tendencia."
      />

      <WaistSection data={d} width={chartWidth} />
      <StrengthSection data={d} width={chartWidth} />
    </ScrollView>
  );
}

/** Pedir el check-in de esta semana (el cron lo hace solo cada lunes a las 6:00). */
function RequestCheckin() {
  const { color, font, space, radius } = useTheme();
  const request = useRequestCheckin();
  const r = request.data;
  const message =
    r?.status === "omitido" && r.reason === "datos insuficientes" ? "Necesitas al menos 4 pesajes en las últimas 2 semanas."
    : r?.status === "omitido" ? "Aún no podemos revisar tu semana."
    : r?.status === "ya_decidido" ? "Ya revisaste esta semana."
    : r?.status === "error" ? "No pudimos revisar tu semana. Intenta más tarde."
    : null;
  return (
    <View style={{ borderWidth: 1, borderColor: color.border, borderRadius: radius.card, padding: space[4], gap: space[2] }}>
      <Text style={{ color: color.text, fontSize: font.size.md, fontWeight: "700" }}>Check-in semanal</Text>
      <Text style={{ color: color.textMuted, fontSize: font.size.sm }}>Cada lunes revisamos tu tendencia y te proponemos un ajuste. Tú decides si lo aceptas.</Text>
      {message && <Text accessibilityLiveRegion="polite" style={{ color: color.warning, fontSize: font.size.sm }}>{message}</Text>}
      {request.isError && (
        <Text style={{ color: color.danger, fontSize: font.size.sm }}>
          {isNetworkError(request.error) ? "Sin conexión. Intenta de nuevo." : "No pudimos revisar tu semana. Intenta más tarde."}
        </Text>
      )}
      <PrimaryButton label="Revisar mi semana ahora" variant="secondary" busy={request.isPending} onPress={() => request.mutate()} />
    </View>
  );
}

/** Cintura con su índice y la meta (cifras de core vía useProgress). */
function WaistSection({ data, width }: { data: ProgressData; width: number }) {
  const { color, font, space } = useTheme();
  const idx = data.waistIndex;
  return (
    <View style={{ gap: space[2] }}>
      <LineChart
        title="Cintura"
        subtitle={idx ? `Índice cintura/estatura: ${idx.ratio.toFixed(2)} · ${WHTR_LABEL[idx.category]}` : undefined}
        line={data.waist}
        reference={data.waistGoalCm ? { value: data.waistGoalCm, label: `Meta < ${data.waistGoalCm.toLocaleString("es-MX")} cm` } : undefined}
        unit="cm"
        width={width}
        emptyText="Registra tu cintura para ver cómo baja."
      />
      {idx && <Text style={{ color: color.textMuted, fontSize: font.size.xs }}>Es un indicador de seguimiento, no un diagnóstico.</Text>}
    </View>
  );
}

/** 1RM estimado por ejercicio: chips para elegir cuál ver. */
function StrengthSection({ data, width }: { data: ProgressData; width: number }) {
  const { color, font, space, radius, touch } = useTheme();
  // Por defecto, el ejercicio con más sesiones registradas
  const entries = [...data.strength].sort((a, b) => b[1].points.length - a[1].points.length);
  const [chosen, setChosen] = useState<string | null>(null);
  const current = entries.find(([id]) => id === chosen) ?? entries[0];

  return (
    <View style={{ gap: space[2] }}>
      {entries.length > 1 && (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space[2] }}>
          {entries.map(([id, e]) => {
            const on = current?.[0] === id;
            return (
              <Pressable key={id} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => setChosen(id)}
                style={{ minHeight: touch.minTarget, justifyContent: "center", paddingHorizontal: space[3], borderRadius: radius.pill,
                  borderWidth: on ? 2 : 1, borderColor: on ? color.accent : color.border }}>
                <Text style={{ color: color.text, fontSize: font.size.sm }}>{e.name}</Text>
              </Pressable>
            );
          })}
        </View>
      )}
      <LineChart
        title={current ? `Fuerza · ${current[1].name}` : "Fuerza"}
        subtitle="1RM estimado: el máximo que podrías levantar una vez"
        line={current?.[1].points ?? []}
        unit="kg"
        width={width}
        emptyText="Registra series con peso en Entrenar para ver tu fuerza."
      />
    </View>
  );
}
