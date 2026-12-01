// ============================================================
// Pantalla "Hoy" — la más usada. Replica el formato del plan 2.0:
// metas del día arriba (proteína, pasos, agua) y la comida actual
// con sus opciones intercambiables.
// Estructura:
//  1) useToday(): trae metas vigentes + lo registrado hoy
//  2) <GoalRing>: anillo simple de progreso por meta
//  3) Tarjeta de la comida en curso con opciones
// ============================================================
import { ScrollView, View, Text, Pressable } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { supabase } from "../../src/lib/supabase";
import { useTheme } from "../../src/theme";

function useToday() {
  const today = new Date().toISOString().slice(0, 10);
  return useQuery({
    queryKey: ["today", today],
    queryFn: async () => {
      // Meta vigente (la más reciente) y registros de hoy
      const [{ data: target }, { data: logs }, { data: metrics }] = await Promise.all([
        supabase.from("targets").select("*").order("effective_from", { ascending: false }).limit(1).single(),
        supabase.from("food_logs").select("protein_g, kcal").eq("logged_on", today),
        supabase.from("daily_metrics").select("steps, water_ml").eq("day", today).maybeSingle(),
      ]);
      const protein = (logs ?? []).reduce((s, l) => s + (l.protein_g ?? 0), 0);
      return { target, protein, steps: metrics?.steps ?? 0, water: metrics?.water_ml ?? 0 };
    },
  });
}

function GoalRow({ label, value, goal, unit }: { label: string; value: number; goal: number; unit: string }) {
  const { color, font, space, radius } = useTheme();
  const pct = Math.min(1, goal ? value / goal : 0);
  return (
    <View style={{ marginBottom: space[4] }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <Text style={{ color: color.text, fontSize: font.size.md }}>{label}</Text>
        <Text style={{ color: color.textMuted, fontSize: font.size.md }}>
          {value.toLocaleString("es-MX")} / {goal.toLocaleString("es-MX")} {unit}
        </Text>
      </View>
      {/* Barra de progreso: verde al cumplir, brasa mientras avanza */}
      <View style={{ height: 10, backgroundColor: color.border, borderRadius: radius.pill, marginTop: space[2] }}>
        <View style={{ width: `${pct * 100}%`, height: 10, borderRadius: radius.pill,
          backgroundColor: pct >= 1 ? color.success : color.accent }} />
      </View>
    </View>
  );
}

export default function Hoy() {
  const { color, font, space, radius, touch } = useTheme();
  const { data, isLoading, error } = useToday();

  if (isLoading) return <Text style={{ color: color.textMuted, padding: space[6] }}>Cargando tu día…</Text>;
  if (error || !data?.target) return <Text style={{ color: color.danger, padding: space[6] }}>No pudimos cargar tu plan. Revisa tu conexión.</Text>;

  const t = data.target;
  return (
    <ScrollView style={{ backgroundColor: color.bg }} contentContainerStyle={{ padding: space[6], paddingTop: space[12] }}>
      {/* Encabezado: título + acceso a Perfil (no es pestaña; ver app/perfil.tsx) */}
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: space[6] }}>
        <Text style={{ color: color.text, fontSize: font.size.xxl, fontWeight: "700" }}>Hoy</Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push("/perfil")}
          style={{ minHeight: touch.minTarget, minWidth: touch.minTarget, alignItems: "flex-end", justifyContent: "center" }}
        >
          <Text style={{ color: color.accent, fontSize: font.size.md }}>Perfil</Text>
        </Pressable>
      </View>

      <View style={{ backgroundColor: color.surface, borderRadius: radius.card, padding: space[4], marginBottom: space[6] }}>
        <GoalRow label="Proteína" value={data.protein} goal={t.protein_g} unit="g" />
        <GoalRow label="Pasos" value={data.steps} goal={t.steps} unit="" />
        <GoalRow label="Agua" value={data.water} goal={t.water_ml} unit="ml" />
      </View>

      {/* Comida en curso: en la versión completa sale de meal_plan_slots según la hora */}
      <View style={{ backgroundColor: color.surface, borderRadius: radius.card, padding: space[4] }}>
        <Text style={{ color: color.textMuted, fontSize: font.size.sm }}>COMIDA · 13:30</Text>
        <Text style={{ color: color.text, fontSize: font.size.lg, fontWeight: "600", marginTop: space[2] }}>
          Elige 1 de 7 opciones
        </Text>
        <Pressable
          accessibilityRole="button"
          style={{ marginTop: space[4], minHeight: touch.minTarget, borderRadius: radius.pill,
            backgroundColor: color.accent, alignItems: "center", justifyContent: "center" }}
        >
          <Text style={{ color: color.onAccent, fontSize: font.size.md, fontWeight: "700" }}>Ver opciones</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}
