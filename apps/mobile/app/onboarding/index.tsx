// ============================================================
// Onboarding — orquestador de los pasos (un componente por paso
// en src/features/onboarding/). Estructura:
//  1) Encabezado: regresar · progreso "Paso X de N" · Perfil
//  2) El paso actual (lee/escribe el borrador local)
//  3) Botón Continuar: valida el paso; en el último, envía todo a
//     onboarding-complete y muestra el resultado
//  4) Resultado → Paywall (vacío por ahora) → pestañas
// Los errores de cada paso aparecen solo después de intentar continuar.
// ============================================================
import { useState, type ReactNode } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { router } from "expo-router";
import { useTheme } from "../../src/theme";
import { PrimaryButton } from "../../src/components/PrimaryButton";
import { useDraft } from "../../src/features/onboarding/draft";
import { STEPS, validateStep, type FieldErrors, type StepId } from "../../src/features/onboarding/validation";
import { buildRequest } from "../../src/features/onboarding/build-request";
import { SubmitError, useSubmitOnboarding, type OnboardingResponse } from "../../src/features/onboarding/use-submit-onboarding";
import { StepGoal } from "../../src/features/onboarding/StepGoal";
import { StepConsents } from "../../src/features/onboarding/StepConsents";
import { StepBody } from "../../src/features/onboarding/StepBody";
import { StepParq } from "../../src/features/onboarding/StepParq";
import { StepHealthHistory } from "../../src/features/onboarding/StepHealthHistory";
import { StepActivity } from "../../src/features/onboarding/StepActivity";
import { StepFood } from "../../src/features/onboarding/StepFood";
import { StepLifestyle } from "../../src/features/onboarding/StepLifestyle";
import { StepResult } from "../../src/features/onboarding/StepResult";

/** Qué componente pinta cada paso. */
function renderStep(step: StepId, errors: FieldErrors): ReactNode {
  switch (step) {
    case "objetivo": return <StepGoal errors={errors} />;
    case "consentimientos": return <StepConsents errors={errors} />;
    case "datos_corporales": return <StepBody errors={errors} />;
    case "parq": return <StepParq errors={errors} />;
    case "historial_salud": return <StepHealthHistory errors={errors} />;
    case "actividad": return <StepActivity errors={errors} />;
    case "alimentacion": return <StepFood />;
    case "estilo_vida": return <StepLifestyle errors={errors} />;
  }
}

export default function Onboarding() {
  const { color, font, space, radius, touch } = useTheme();
  const draft = useDraft();
  const submit = useSubmitOnboarding();
  const [index, setIndex] = useState(0);
  const [showErrors, setShowErrors] = useState(false); // no regañar antes de intentar continuar
  const [result, setResult] = useState<OnboardingResponse | null>(null);

  const step = STEPS[index];
  const isLast = index === STEPS.length - 1;
  const errors = showErrors ? validateStep(step, draft) : {};

  function goBack() {
    setShowErrors(false);
    submit.reset();
    setIndex((i) => Math.max(0, i - 1));
  }

  function onContinue() {
    if (Object.keys(validateStep(step, draft)).length > 0) return setShowErrors(true);
    setShowErrors(false);
    if (!isLast) return setIndex(index + 1);

    // Último paso: armar el cuerpo y enviarlo (las respuestas siguen en memoria si falla)
    const body = buildRequest(draft);
    if (!body) return setShowErrors(true);
    submit.mutate(body, { onSuccess: setResult });
  }

  // Mensaje de envío fallido: sin conexión vs. error (estados obligatorios §5.5)
  const submitError = submit.error instanceof SubmitError ? submit.error : submit.error ? new SubmitError("error", "No pudimos guardar tu plan. Intenta de nuevo.") : null;

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: color.bg }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={{ padding: space[6], paddingTop: space[12], gap: space[4] }} keyboardShouldPersistTaps="handled">
        {/* 1) Encabezado */}
        <View style={{ flexDirection: "row", alignItems: "center", gap: space[3] }}>
          {index > 0 && !result ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Regresar" onPress={goBack} disabled={submit.isPending}
              style={{ minHeight: touch.minTarget, minWidth: touch.minTarget, justifyContent: "center" }}>
              <Text style={{ color: color.accent, fontSize: font.size.md }}>Regresar</Text>
            </Pressable>
          ) : <View style={{ minWidth: touch.minTarget }} />}
          <View style={{ flex: 1, gap: space[1] }}>
            <Text style={{ color: color.textMuted, fontSize: font.size.sm }}>
              {result ? "Listo" : `Paso ${index + 1} de ${STEPS.length}`}
            </Text>
            <View style={{ height: 6, backgroundColor: color.border, borderRadius: radius.pill }}>
              <View style={{ height: 6, width: `${result ? 100 : ((index + 1) / STEPS.length) * 100}%`, backgroundColor: color.accent, borderRadius: radius.pill }} />
            </View>
          </View>
          {/* Perfil: permite cerrar sesión para no quedar atrapado aquí */}
          <Pressable accessibilityRole="button" onPress={() => router.push("/perfil")}
            style={{ minHeight: touch.minTarget, minWidth: touch.minTarget, alignItems: "flex-end", justifyContent: "center" }}>
            <Text style={{ color: color.accent, fontSize: font.size.md }}>Perfil</Text>
          </Pressable>
        </View>

        {/* 2) Paso actual o resultado */}
        {result ? (
          <StepResult result={result} onContinue={() => router.push("/paywall")} />
        ) : (
          <>
            {renderStep(step, errors)}

            {/* Error de envío con reintento (las respuestas no se pierden) */}
            {submitError && (
              <Text accessibilityLiveRegion="polite" style={{ color: submitError.kind === "offline" ? color.warning : color.danger, fontSize: font.size.md }}>
                {submitError.message}
              </Text>
            )}

            {/* 3) Continuar / Ver mi plan */}
            <View style={{ marginTop: space[4] }}>
              <PrimaryButton
                label={isLast ? (submitError ? "Reintentar" : "Ver mi plan") : "Continuar"}
                busy={submit.isPending}
                onPress={onContinue}
              />
            </View>
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
