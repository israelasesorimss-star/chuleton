// ============================================================
// MeasurementScreen — registrar peso, cintura y % de grasa de hoy
// Rangos = CHECK de body_measurements (los mismos que el onboarding).
// Basta con peso O cintura; % de grasa es opcional.
// La base exige consentimiento de datos de salud (trigger); el usuario
// ya lo dio en el onboarding.
// ============================================================
import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { router } from "expo-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { localDateIso } from "@chuleton/core";
import { useTheme } from "../../theme";
import { supabase } from "../../lib/supabase";
import { isNetworkError } from "../../lib/network";
import { parseDecimal } from "../../lib/numbers";
import { TextField } from "../../components/TextField";
import { PrimaryButton } from "../../components/PrimaryButton";
import { RANGES } from "../onboarding/validation";
import { useSessionValue } from "../auth/use-session";
import { progressKey } from "./use-progress";

export type MeasurementInput = { weightKg: number | null; waistCm: number | null; bodyFatPct: number | null };

/** Valida lo tecleado. Al menos peso o cintura; todo dentro de los rangos de la base. */
export function validateMeasurement(f: { weight: string; waist: string; fat: string }): { value?: MeasurementInput; error?: string } {
  const read = (t: string, [min, max]: readonly [number, number], label: string) => {
    if (t.trim() === "") return { v: null as number | null };
    const n = parseDecimal(t);
    return n !== null && n >= min && n <= max ? { v: n } : { error: `${label} debe estar entre ${min} y ${max}.` };
  };
  const w = read(f.weight, RANGES.weightKg, "El peso (kg)");
  const c = read(f.waist, RANGES.waistCm, "La cintura (cm)");
  const g = read(f.fat, RANGES.bodyFatPct, "El % de grasa");
  const err = w.error ?? c.error ?? g.error;
  if (err) return { error: err };
  const weightKg = w.v ?? null, waistCm = c.v ?? null, bodyFatPct = g.v ?? null;
  if (weightKg === null && waistCm === null) return { error: "Escribe al menos tu peso o tu cintura." };
  return { value: { weightKg, waistCm, bodyFatPct } };
}

export function MeasurementScreen({ timeZone }: { timeZone: string }) {
  const { color, font, space, touch } = useTheme();
  const queryClient = useQueryClient();
  const userId = useSessionValue()?.user.id;
  const [form, setForm] = useState({ weight: "", waist: "", fat: "" });
  const [error, setError] = useState<string | null>(null);

  const save = useMutation({
    mutationFn: async (v: MeasurementInput) => {
      const { error: e } = await supabase.from("body_measurements").insert({
        user_id: userId!, measured_on: localDateIso(timeZone), weight_kg: v.weightKg, waist_cm: v.waistCm,
        body_fat_pct: v.bodyFatPct, source: "manual",
      });
      if (e) throw e;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: progressKey(userId) }),
  });

  async function onSave() {
    const v = validateMeasurement(form);
    if (!v.value) return setError(v.error ?? "Revisa tus datos.");
    setError(null);
    try {
      await save.mutateAsync(v.value);
      router.back();
    } catch (e) {
      setError(isNetworkError(e) ? "Sin conexión: tu medida no se guardó. Intenta de nuevo." : "No pudimos guardar tu medida. Intenta de nuevo.");
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: color.bg }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={{ padding: space[6], paddingTop: space[12], gap: space[4] }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <Text accessibilityRole="header" style={{ color: color.text, fontSize: font.size.xl, fontWeight: "700" }}>Registrar medida</Text>
          <Pressable accessibilityRole="button" onPress={() => router.back()} style={{ minHeight: touch.minTarget, minWidth: touch.minTarget, alignItems: "flex-end", justifyContent: "center" }}>
            <Text style={{ color: color.accent, fontSize: font.size.md }}>Cerrar</Text>
          </Pressable>
        </View>
        <TextField big label="Peso (kg)" value={form.weight} onChangeText={(t) => setForm({ ...form, weight: t })} inputMode="decimal" />
        <TextField big label="Cintura (cm)" value={form.waist} onChangeText={(t) => setForm({ ...form, waist: t })} inputMode="decimal"
          help="A la altura del ombligo, en ayunas, sin apretar la cinta." />
        <TextField label="% de grasa (opcional)" value={form.fat} onChangeText={(t) => setForm({ ...form, fat: t })} inputMode="decimal" placeholder="Si tu báscula lo da" />
        {error && <Text accessibilityLiveRegion="polite" style={{ color: color.danger, fontSize: font.size.sm }}>{error}</Text>}
        <PrimaryButton label="Guardar" busy={save.isPending} onPress={onSave} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
