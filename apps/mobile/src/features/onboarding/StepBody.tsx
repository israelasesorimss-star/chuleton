// ============================================================
// Paso · Datos corporales (prototipo "Datos corporales")
// Sexo y fecha de nacimiento → profiles; estatura → profiles.height_cm;
// peso, cintura y % grasa → body_measurements.
// Muestra EN VIVO el índice cintura/estatura y la cintura meta,
// calculados SOLO con packages/core (waistToHeight, healthyWaistMaxCm).
// ============================================================
import { Text, View } from "react-native";
import { healthyWaistMaxCm, waistToHeight, type WhtrCategory } from "@chuleton/core";
import { useTheme } from "../../theme";
import { OptionButton } from "../../components/OptionButton";
import { TextField } from "../../components/TextField";
import { useDraft, usePatchDraft } from "./draft";
import { SEX_LABEL, WHTR_LABEL } from "./labels";
import { ADULT_AGE, draftAge, parseDecimal, RANGES, type FieldErrors } from "./validation";
import { GroupError, StepHeader } from "./StepHeader";

export function StepBody({ errors }: { errors: FieldErrors }) {
  const { space } = useTheme();
  const d = useDraft();
  const patch = usePatchDraft();

  return (
    <View style={{ gap: space[4] }}>
      <StepHeader title="¿Dónde estás hoy?" subtitle="Tu punto de partida. Solo tú y tu coach lo ven." />

      {/* Sexo: lo usa la fórmula de metabolismo basal */}
      <View style={{ flexDirection: "row", gap: space[3] }}>
        {(["male", "female"] as const).map((s) => (
          <View key={s} style={{ flex: 1 }}>
            <OptionButton title={SEX_LABEL[s]} selected={d.sex === s} onPress={() => patch({ sex: s })} />
          </View>
        ))}
      </View>
      <GroupError message={errors.sex} />

      {/* Fecha de nacimiento en 3 campos (sin dependencias de calendario) */}
      <View style={{ flexDirection: "row", gap: space[3] }}>
        <TextField label="Día" value={d.birthDay} onChangeText={(t) => patch({ birthDay: t })} inputMode="numeric" maxLength={2} placeholder="15" />
        <TextField label="Mes" value={d.birthMonth} onChangeText={(t) => patch({ birthMonth: t })} inputMode="numeric" maxLength={2} placeholder="6" />
        <TextField label="Año" value={d.birthYear} onChangeText={(t) => patch({ birthYear: t })} inputMode="numeric" maxLength={4} placeholder="1982" />
      </View>
      <GroupError message={errors.birthdate} />
      <MinorNotice age={draftAge(d)} />

      <View style={{ flexDirection: "row", gap: space[3] }}>
        <TextField big label="Estatura (cm)" value={d.heightCm} onChangeText={(t) => patch({ heightCm: t })} inputMode="decimal" error={errors.heightCm} />
        <TextField big label="Peso (kg)" value={d.weightKg} onChangeText={(t) => patch({ weightKg: t })} inputMode="decimal" error={errors.weightKg} />
      </View>
      <TextField
        big
        label="Cintura (cm)"
        value={d.waistCm}
        onChangeText={(t) => patch({ waistCm: t })}
        inputMode="decimal"
        help="A la altura del ombligo, en ayunas, sin apretar la cinta."
        error={errors.waistCm}
      />
      <TextField
        label="% de grasa (opcional)"
        value={d.bodyFatPct}
        onChangeText={(t) => patch({ bodyFatPct: t })}
        inputMode="decimal"
        placeholder="Si tu báscula lo da"
        error={errors.bodyFatPct}
      />

      <WaistIndexCard heightText={d.heightCm} waistText={d.waistCm} />
    </View>
  );
}

/**
 * 16–17 años (D-23): en México los datos de un menor requieren el consentimiento
 * de su padre, madre o tutor. El mecanismo y el texto los define el abogado.
 */
function MinorNotice({ age }: { age: number | null }) {
  const { color, font, space, radius } = useTheme();
  if (age === null || age >= ADULT_AGE || age < RANGES.ageYears[0]) return null;
  return (
    <View accessibilityRole="alert" style={{ borderWidth: 1, borderColor: color.warning, borderRadius: radius.card, padding: space[3] }}>
      <Text style={{ color: color.warning, fontSize: font.size.sm }}>
        Eres menor de edad: necesitamos la autorización de tu padre, madre o tutor. [TEXTO LEGAL PENDIENTE: consentimiento del tutor]
      </Text>
    </View>
  );
}

/** Tarjeta en vivo: solo aparece con estatura y cintura dentro de rango. */
function WaistIndexCard({ heightText, waistText }: { heightText: string; waistText: string }) {
  const { color, font, space, radius } = useTheme();
  const height = parseDecimal(heightText);
  const waist = parseDecimal(waistText);
  const inRange = (v: number | null, [min, max]: readonly [number, number]) => v !== null && v >= min && v <= max;
  if (!inRange(height, RANGES.heightCm) || !inRange(waist, RANGES.waistCm)) return null;

  // Cifras del motor compartido: nunca se recalculan aquí
  const { ratio, category } = waistToHeight(waist!, height!);
  const goalWaist = healthyWaistMaxCm(height!);
  const tone: Record<WhtrCategory, string> = {
    bajo: color.warning, saludable: color.success, riesgo_aumentado: color.warning, riesgo_alto: color.danger,
  };

  return (
    <View
      accessible
      accessibilityLabel={`Índice cintura/estatura ${ratio}, ${WHTR_LABEL[category]}`}
      style={{ backgroundColor: color.surface, borderRadius: radius.card, padding: space[4], gap: space[2], borderWidth: 1, borderColor: color.border }}
    >
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}>
        <Text style={{ color: color.textMuted, fontSize: font.size.sm }}>Índice cintura/estatura</Text>
        <Text style={{ color: tone[category], fontSize: font.size.xxl, fontWeight: "700" }}>{ratio.toFixed(2)}</Text>
      </View>
      <Text style={{ color: tone[category], fontSize: font.size.md, fontWeight: "600" }}>{WHTR_LABEL[category]}</Text>
      {category !== "saludable" && category !== "bajo" && (
        <Text style={{ color: color.text, fontSize: font.size.sm }}>
          Tu meta es una cintura menor a {goalWaist.toLocaleString("es-MX")} cm; la seguiremos cada semana junto con tu fuerza.
        </Text>
      )}
      <Text style={{ color: color.textMuted, fontSize: font.size.xs }}>Es un indicador de seguimiento, no un diagnóstico.</Text>
    </View>
  );
}
