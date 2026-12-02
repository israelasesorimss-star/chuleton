// ============================================================
// SquashScreen — Registrar un partido de squash (Etapa 4)
// ------------------------------------------------------------
// ORDEN OBLIGATORIO (CLAUDE.md §5.2, D-18):
//  1) Chequeo de síntomas: dolor de pecho, falta de aire inusual, mareo
//  2) preMatchCheck (core) con la edad del usuario
//     - ok = false → NO se registra el partido y se muestra el mensaje
//     - ok = true  → se guarda con precheck_ok = true
//  3) Si mañana toca pierna pesada, aviso (no se reprograma nada)
// ============================================================
import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { router } from "expo-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { heavyLegsWarning, preMatchCheck } from "@chuleton/core";
import { useTheme } from "../../theme";
import { supabase } from "../../lib/supabase";
import { isNetworkError } from "../../lib/network";
import { TextField } from "../../components/TextField";
import { YesNo } from "../../components/YesNo";
import { PrimaryButton } from "../../components/PrimaryButton";
import { addDays } from "../hoy/plan-helpers";
import { validateSquash, weekdayOf, type SquashInput } from "./training-helpers";
import { weekKey, type WeekData } from "./use-week";

type Symptoms = { chestPain: boolean | null; unusualBreathlessness: boolean | null; dizziness: boolean | null };

export function SquashScreen({ week }: { week: WeekData }) {
  const { color, font, space, radius, touch } = useTheme();
  const queryClient = useQueryClient();
  const [form, setForm] = useState({ duration: "", rpe: "", avgHr: "", maxHr: "" });
  const [symptoms, setSymptoms] = useState<Symptoms>({ chestPain: null, unusualBreathlessness: null, dizziness: null });
  const [blocked, setBlocked] = useState<string | null>(null); // mensaje de "hoy no juegues"
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ message: string; legs: string | null } | null>(null);

  const save = useMutation({
    mutationFn: async (v: SquashInput) => {
      const { error: e } = await supabase.from("sport_sessions").insert({
        user_id: week.userId, sport: "squash", played_on: week.today, duration_min: v.durationMin,
        rpe: v.rpe, avg_hr: v.avgHr, max_hr: v.maxHr, precheck_ok: true,
      });
      if (e) throw e;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: weekKey(week.userId) }),
  });

  async function onSubmit() {
    setError(null);
    setBlocked(null);
    if (symptoms.chestPain === null || symptoms.unusualBreathlessness === null || symptoms.dizziness === null) {
      return setError("Contesta las 3 preguntas de síntomas.");
    }
    const v = validateSquash(form);
    if (!v.value) return setError(v.error ?? "Revisa los datos.");
    if (week.age === null) return setError("Falta tu fecha de nacimiento en el perfil.");

    // 1–2) Chequeo de síntomas ANTES de guardar
    const check = preMatchCheck(week.age, {
      chestPain: symptoms.chestPain, unusualBreathlessness: symptoms.unusualBreathlessness, dizziness: symptoms.dizziness,
    });
    if (!check.ok) return setBlocked(check.message); // no se registra el partido

    try {
      await save.mutateAsync(v.value);
    } catch (e) {
      return setError(isNetworkError(e) ? "Sin conexión: el partido no se guardó. Intenta de nuevo." : "No pudimos guardar el partido. Intenta de nuevo.");
    }
    // 3) ¿Mañana toca pierna pesada? (squash ya cuenta como "ayer" para esa sesión)
    const tomorrow = week.sessions.find((s) => s.weekday === weekdayOf(addDays(week.today, 1)));
    setDone({ message: check.message, legs: tomorrow ? heavyLegsWarning(true, tomorrow.exercises.map((e) => e.pattern)) : null });
  }

  if (done) {
    return (
      <View style={{ flex: 1, backgroundColor: color.bg, padding: space[6], paddingTop: space[12], gap: space[4] }}>
        <Text accessibilityRole="header" style={{ color: color.text, fontSize: font.size.xl, fontWeight: "700" }}>Partido registrado</Text>
        <Text style={{ color: color.success, fontSize: font.size.md }}>{done.message}</Text>
        {done.legs && <Text style={{ color: color.warning, fontSize: font.size.md }}>Mañana: {done.legs}</Text>}
        <PrimaryButton label="Listo" onPress={() => router.back()} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: color.bg }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={{ padding: space[6], paddingTop: space[12], gap: space[4] }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <Text accessibilityRole="header" style={{ color: color.text, fontSize: font.size.xl, fontWeight: "700" }}>Partido de squash</Text>
          <Pressable accessibilityRole="button" onPress={() => router.back()} style={{ minHeight: touch.minTarget, minWidth: touch.minTarget, alignItems: "flex-end", justifyContent: "center" }}>
            <Text style={{ color: color.accent, fontSize: font.size.md }}>Cerrar</Text>
          </Pressable>
        </View>

        {/* 1) Síntomas primero: es lo que decide si se registra */}
        <View style={{ backgroundColor: color.surface, borderRadius: radius.card, padding: space[4] }}>
          <Text style={{ color: color.text, fontSize: font.size.md, fontWeight: "700" }}>Antes de jugar, ¿tienes alguno de estos síntomas?</Text>
          <YesNo question="Dolor de pecho" value={symptoms.chestPain} onChange={(v) => setSymptoms({ ...symptoms, chestPain: v })} />
          <YesNo question="Falta de aire fuera de lo normal" value={symptoms.unusualBreathlessness} onChange={(v) => setSymptoms({ ...symptoms, unusualBreathlessness: v })} />
          <YesNo question="Mareo" value={symptoms.dizziness} onChange={(v) => setSymptoms({ ...symptoms, dizziness: v })} />
        </View>

        {blocked && (
          <View accessibilityRole="alert" style={{ borderWidth: 2, borderColor: color.danger, borderRadius: radius.card, padding: space[4], gap: space[1] }}>
            <Text style={{ color: color.danger, fontSize: font.size.lg, fontWeight: "700" }}>No registramos el partido</Text>
            <Text style={{ color: color.text, fontSize: font.size.md }}>{blocked}</Text>
          </View>
        )}

        <TextField label="Duración (minutos)" value={form.duration} onChangeText={(t) => setForm({ ...form, duration: t })} inputMode="numeric" />
        <View style={{ flexDirection: "row", gap: space[3] }}>
          <TextField label="FC promedio (opcional)" value={form.avgHr} onChangeText={(t) => setForm({ ...form, avgHr: t })} inputMode="numeric" />
          <TextField label="FC máxima (opcional)" value={form.maxHr} onChangeText={(t) => setForm({ ...form, maxHr: t })} inputMode="numeric" />
        </View>
        <TextField label="¿Qué tan duro fue? RPE 1–10 (opcional)" value={form.rpe} onChangeText={(t) => setForm({ ...form, rpe: t })} inputMode="decimal" />

        {error && <Text accessibilityLiveRegion="polite" style={{ color: color.danger, fontSize: font.size.sm }}>{error}</Text>}
        <PrimaryButton label="Registrar partido" busy={save.isPending} onPress={onSubmit} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
