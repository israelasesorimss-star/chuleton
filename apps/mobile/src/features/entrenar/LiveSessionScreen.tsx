// ============================================================
// LiveSessionScreen — Sesión en vivo (prototipo "Sesión en vivo")
// Estructura:
//  1) Encabezado: salir · "Foco · ejercicio X de N" · tiempo
//  2) Ejercicio: nombre, series × reps, RPE meta, "Última vez", indicaciones, video
//  3) Tabla de series hechas
//  4) Captura de la serie: kg (precargado con la carga sugerida), reps, RPE
//  5) Descanso con cuenta regresiva · botón principal · siguiente ejercicio
//  6) Al final: RPE de la sesión y "Terminar sesión"
// Las series se guardan en el teléfono primero (sin conexión no se pierden).
// ============================================================
import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { router } from "expo-router";
import { suggestLoad, type LoggedSet } from "@chuleton/core";
import { useTheme } from "../../theme";
import { TextField } from "../../components/TextField";
import { PrimaryButton } from "../../components/PrimaryButton";
import { parseDecimal } from "../../lib/numbers";
import { useLiveSession, useNow } from "./live-session";
import { usePendingSets } from "./sync";
import { clock, lastTimeLabel, repsLabel, validateSet } from "./training-helpers";
import type { PlannedSession } from "./use-week";

interface Props {
  session: PlannedSession;
  userId: string;
  history: Map<string, LoggedSet[]>;
}

export function LiveSessionScreen({ session, userId, history }: Props) {
  const { color, font, space, radius, touch } = useTheme();
  const live = useLiveSession();
  const pendingSets = usePendingSets();
  const now = useNow();
  const [kg, setKg] = useState("");
  const [reps, setReps] = useState("");
  const [rpe, setRpe] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [sessionRpe, setSessionRpe] = useState("");

  // Empieza (o retoma) la sesión al abrir la pantalla
  useEffect(() => { void live.start({ userId, sessionId: session.id }); }, [session.id, userId]); // eslint-disable-line react-hooks/exhaustive-deps

  const finished = live.exerciseIndex >= session.exercises.length;
  const ex = finished ? null : session.exercises[live.exerciseIndex];
  const doneSets = ex ? live.done[ex.id] ?? [] : [];
  const exerciseComplete = ex ? doneSets.length >= ex.sets : false;
  const last = ex ? history.get(ex.exerciseId) : undefined;
  const suggested = ex ? suggestLoad(last ?? [], ex.repsMin) : null; // carga sugerida (core)

  // Al cambiar de ejercicio: precarga kg sugeridos y RPE meta
  useEffect(() => {
    setKg(suggested ? String(suggested) : "");
    setReps("");
    setRpe(ex?.targetRpe ? String(ex.targetRpe) : "");
    setError(null);
  }, [ex?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const resting = live.restEndsAt !== null && live.restEndsAt > now;
  const elapsed = live.startedAt ? (now - live.startedAt) / 1000 : 0;

  async function onLogSet() {
    if (!ex) return;
    const v = validateSet(kg, reps, rpe);
    if (!v.value) return setError(v.error ?? "Revisa la serie.");
    setError(null);
    setSaving(true);
    try {
      await live.logSet({ sessionExerciseId: ex.id, exerciseId: ex.exerciseId, input: v.value, restSec: ex.restSec });
      setReps(""); // el peso se queda: la siguiente serie suele ser igual
    } catch {
      setError("No pudimos guardar la serie en el teléfono. Intenta de nuevo.");
    } finally {
      setSaving(false);
    }
  }

  async function onFinish() {
    const r = parseDecimal(sessionRpe);
    if (sessionRpe.trim() !== "" && (r === null || r < 1 || r > 10)) return setError("El RPE va de 1 a 10.");
    setSaving(true);
    await live.finish({ sessionRpe: r });
    setSaving(false);
    router.back();
  }

  const chip = (text: string, muted = false) => (
    <View key={text} style={{ borderWidth: 1, borderColor: color.border, borderRadius: radius.pill, paddingHorizontal: space[3], paddingVertical: space[1] }}>
      <Text style={{ color: muted ? color.textMuted : color.text, fontSize: font.size.sm }}>{text}</Text>
    </View>
  );

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: color.bg }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={{ padding: space[6], paddingTop: space[12], gap: space[4] }} keyboardShouldPersistTaps="handled">
        {/* 1) Encabezado */}
        <View style={{ flexDirection: "row", alignItems: "center", gap: space[3] }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Salir de la sesión (lo registrado se guarda)" onPress={() => router.back()}
            style={{ minHeight: touch.minTarget, minWidth: touch.minTarget, justifyContent: "center" }}>
            <Text style={{ color: color.accent, fontSize: font.size.md }}>Salir</Text>
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={{ color: color.textMuted, fontSize: font.size.sm }}>
              {session.focus} · {finished ? "terminado" : `ejercicio ${live.exerciseIndex + 1} de ${session.exercises.length}`}
            </Text>
            <Text style={{ color: color.text, fontSize: font.size.md, fontWeight: "600" }}>Tiempo {clock(elapsed)}</Text>
          </View>
          {pendingSets > 0 && <Text style={{ color: color.warning, fontSize: font.size.xs }}>{pendingSets} sin subir</Text>}
        </View>

        {ex ? (
          <>
            {/* 2) Ejercicio actual */}
            <View style={{ gap: space[2] }}>
              <Text accessibilityRole="header" style={{ color: color.text, fontSize: font.size.xl, fontWeight: "700" }}>{ex.name}</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space[2] }}>
                {chip(`${ex.sets} series · ${repsLabel(ex.repsMin, ex.repsMax)}`)}
                {ex.targetRpe ? chip(`RPE ${ex.targetRpe}`) : null}
                {lastTimeLabel(last) ? chip(`Última vez: ${lastTimeLabel(last)}`, true) : null}
              </View>
              {ex.cues ? <Text style={{ color: color.textMuted, fontSize: font.size.sm }}>{ex.cues}</Text> : null}
              {/* Cómo se hace: animación 3D si existe; si no, video; si no, pendiente */}
              {ex.model3d ? (
                <Pressable accessibilityRole="button"
                  onPress={() => router.push({ pathname: "/ejercicio-3d/[modelo]", params: { modelo: ex.model3d!, nombre: ex.name } })}
                  style={{ minHeight: touch.minTarget, justifyContent: "center", alignSelf: "flex-start" }}>
                  <Text style={{ color: color.accent, fontSize: font.size.sm }}>Ver cómo se hace (3D)</Text>
                </Pressable>
              ) : ex.videoUrl ? (
                <Pressable accessibilityRole="link" onPress={() => Linking.openURL(ex.videoUrl!)} style={{ minHeight: touch.minTarget, justifyContent: "center" }}>
                  <Text style={{ color: color.accent, fontSize: font.size.sm }}>Ver video del ejercicio</Text>
                </Pressable>
              ) : (
                <Text style={{ color: color.textMuted, fontSize: font.size.xs }}>Video: [DATO PENDIENTE]</Text>
              )}
            </View>

            {/* 3) Series hechas */}
            <View style={{ backgroundColor: color.surface, borderRadius: radius.card, paddingHorizontal: space[4], paddingVertical: space[2] }}>
              {Array.from({ length: ex.sets }, (_, i) => {
                const s = doneSets[i];
                return (
                  <View key={i} accessibilityLabel={s ? `Serie ${i + 1} hecha: ${s.weightKg ?? "peso corporal"} kg, ${s.reps} repeticiones` : `Serie ${i + 1} pendiente`}
                    style={{ flexDirection: "row", paddingVertical: space[2], borderBottomWidth: i < ex.sets - 1 ? 1 : 0, borderBottomColor: color.border }}>
                    <Text style={{ flex: 1, color: color.text, fontWeight: "600", fontSize: font.size.md }}>{i + 1}</Text>
                    <Text style={{ flex: 1, color: s ? color.text : color.textMuted, fontSize: font.size.md }}>{s ? (s.weightKg !== null ? `${s.weightKg} kg` : "Peso corp.") : "– kg"}</Text>
                    <Text style={{ flex: 1, color: s ? color.text : color.textMuted, fontSize: font.size.md }}>{s ? s.reps : "–"} reps</Text>
                    <Text style={{ flex: 1, color: s ? color.text : color.textMuted, fontSize: font.size.md }}>RPE {s?.rpe ?? "–"}</Text>
                    <Text style={{ color: s ? color.success : color.textMuted, fontSize: font.size.md }}>{s ? "Hecha" : "·"}</Text>
                  </View>
                );
              })}
            </View>

            {/* 4) Captura de la serie */}
            {!exerciseComplete && (
              <View style={{ flexDirection: "row", gap: space[3] }}>
                <TextField big label="kg" value={kg} onChangeText={setKg} inputMode="decimal" placeholder="PC" />
                <TextField big label="Reps" value={reps} onChangeText={setReps} inputMode="numeric" />
                <TextField big label="RPE" value={rpe} onChangeText={setRpe} inputMode="decimal" />
              </View>
            )}
            {suggested && !exerciseComplete ? (
              <Text style={{ color: color.textMuted, fontSize: font.size.xs }}>Carga sugerida: {suggested} kg (lo que lograste la última vez).</Text>
            ) : null}
            {error && <Text accessibilityLiveRegion="polite" style={{ color: color.danger, fontSize: font.size.sm }}>{error}</Text>}

            {/* 5) Descanso y botón principal */}
            {resting && (
              <View accessibilityRole="timer" style={{ flexDirection: "row", justifyContent: "center", alignItems: "center", gap: space[3] }}>
                <Text style={{ color: color.success, fontSize: font.size.md }}>Descanso {clock((live.restEndsAt! - now) / 1000)}</Text>
                <Pressable accessibilityRole="button" onPress={live.skipRest} style={{ minHeight: touch.minTarget, justifyContent: "center" }}>
                  <Text style={{ color: color.accent, fontSize: font.size.sm }}>Saltar</Text>
                </Pressable>
              </View>
            )}
            {exerciseComplete ? (
              <PrimaryButton label={live.exerciseIndex + 1 < session.exercises.length ? "Siguiente ejercicio" : "Ir a terminar"} onPress={live.nextExercise} />
            ) : (
              <PrimaryButton label={`Registrar serie ${doneSets.length + 1}`} busy={saving} onPress={onLogSet} />
            )}
            {live.exerciseIndex + 1 < session.exercises.length && (
              <Text style={{ color: color.textMuted, fontSize: font.size.sm, textAlign: "center" }}>
                Siguiente: {session.exercises[live.exerciseIndex + 1].name} · {session.exercises[live.exerciseIndex + 1].sets} × {repsLabel(session.exercises[live.exerciseIndex + 1].repsMin, session.exercises[live.exerciseIndex + 1].repsMax)}
              </Text>
            )}
          </>
        ) : (
          /* 6) Terminar */
          <View style={{ gap: space[4] }}>
            <Text accessibilityRole="header" style={{ color: color.text, fontSize: font.size.xl, fontWeight: "700" }}>¡Sesión completa!</Text>
            <TextField label="¿Qué tan dura fue la sesión? RPE 1–10 (opcional)" value={sessionRpe} onChangeText={setSessionRpe} inputMode="decimal" />
            {error && <Text style={{ color: color.danger, fontSize: font.size.sm }}>{error}</Text>}
            <PrimaryButton label="Terminar sesión" busy={saving} onPress={onFinish} />
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
