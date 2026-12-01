// ============================================================
// Onboarding — 7 bloques, una pregunta por pantalla.
// Aquí está la ESTRUCTURA del flujo y el envío final; cada paso
// se implementa como componente en src/onboarding/ (pendiente).
// Al terminar llama a la Edge Function onboarding-complete.
// ============================================================
import { useState } from "react";
import { View, Text, Pressable } from "react-native";
import { router } from "expo-router";
import { supabase } from "../../src/lib/supabase";
import { useTheme } from "../../src/theme";

// Orden de los bloques (ver especificación: Formularios iniciales)
const STEPS = [
  "objetivo",          // 1. qué quieres lograr
  "datos_corporales",  // 2. sexo, edad, estatura, peso, cintura, % grasa opcional
  "consentimientos",   // antes de preguntar salud: aviso de privacidad + datos de salud
  "parq",              // 3. tamizaje PAR-Q+ (7 preguntas + seguimiento)
  "historial_salud",   // 4. condiciones, medicamentos, GLP-1, antecedentes familiares
  "actividad",         // 5. entrenamiento, deportes (squash), pasos, trabajo
  "alimentacion",      // 6. horarios, quién cocina, restricciones, presupuesto
  "estilo_vida",       // 7. sueño, estrés, dispositivos
  "resultado",         // plan calculado + paywall
] as const;

export default function Onboarding() {
  const { color, font, space, radius, touch } = useTheme();
  const [i, setI] = useState(0);
  const [answers, setAnswers] = useState<Record<string, unknown>>({});
  const step = STEPS[i];

  async function finish() {
    // Envía todo al servidor; ahí se valida y se calculan las metas
    const { data, error } = await supabase.functions.invoke("onboarding-complete", { body: answers });
    if (error) return alertUser("No pudimos guardar tu plan. Intenta de nuevo.");
    router.replace({ pathname: "/(tabs)", params: { parq: data.parq.result } });
  }

  return (
    <View style={{ flex: 1, backgroundColor: color.bg, padding: space[6], paddingTop: space[12] }}>
      {/* Barra de progreso del onboarding */}
      <View style={{ height: 6, backgroundColor: color.border, borderRadius: radius.pill }}>
        <View style={{ height: 6, width: `${((i + 1) / STEPS.length) * 100}%`, backgroundColor: color.accent, borderRadius: radius.pill }} />
      </View>
      <Text style={{ color: color.text, fontSize: font.size.xl, marginTop: space[8] }}>Paso {i + 1}: {step}</Text>
      {/* TODO: renderizar el componente del paso y guardar en `answers` con setAnswers */}
      <Pressable
        accessibilityRole="button"
        onPress={() => (i < STEPS.length - 1 ? setI(i + 1) : finish())}
        style={{ marginTop: "auto", minHeight: touch.minTarget, borderRadius: radius.pill,
          backgroundColor: color.accent, alignItems: "center", justifyContent: "center" }}
      >
        <Text style={{ color: color.onAccent, fontWeight: "700", fontSize: font.size.md }}>
          {i < STEPS.length - 1 ? "Continuar" : "Ver mi plan"}
        </Text>
      </Pressable>
    </View>
  );
}

function alertUser(msg: string) {
  // En la versión completa: toast del sistema de diseño
  console.warn(msg);
}
