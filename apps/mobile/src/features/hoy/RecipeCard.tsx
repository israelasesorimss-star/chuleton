// ============================================================
// RecipeCard — una opción de la comida en curso (tarjeta deslizable)
// Muestra: etiqueta "Sugerida" (1ª del plan) y etiquetas de la receta,
// título, ingredientes en crudo, "Por qué funciona", proteína y kcal
// (o [DATO PENDIENTE] si la receta no tiene cifras) y "Lo comí".
// ============================================================
import { Pressable, Text, View } from "react-native";
import { useTheme } from "../../theme";
import { tagLabel } from "./plan-helpers";
import type { RecipeOption } from "./use-today";

interface Props {
  option: RecipeOption;
  suggested: boolean;
  width: number;
  busy: boolean;
  onLog: () => void;
}

export function RecipeCard({ option, suggested, width, busy, onLog }: Props) {
  const { color, font, space, radius, touch } = useTheme();
  const chip = (text: string, filled: boolean) => (
    <View key={text} style={{
      borderRadius: radius.pill, paddingHorizontal: space[3], paddingVertical: space[1],
      backgroundColor: filled ? color.success : "transparent", borderWidth: filled ? 0 : 1, borderColor: color.border,
    }}>
      <Text style={{ color: filled ? color.onAccent : color.textMuted, fontSize: font.size.xs, fontWeight: "600" }}>{text}</Text>
    </View>
  );

  return (
    <View style={{
      width, backgroundColor: color.surface, borderRadius: radius.card, padding: space[4], gap: space[2],
      borderWidth: suggested ? 2 : 1, borderColor: suggested ? color.accent : color.border,
    }}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space[2] }}>
        {suggested && chip("Sugerida", true)}
        {option.tags.map((t) => chip(tagLabel(t), false))}
      </View>
      <Text style={{ color: color.text, fontSize: font.size.lg, fontWeight: "700" }}>{option.title}</Text>
      {option.ingredients ? <Text style={{ color: color.textMuted, fontSize: font.size.sm }}>{option.ingredients}</Text> : null}
      {option.whyItWorks ? (
        <Text style={{ color: color.text, fontSize: font.size.sm }}>
          <Text style={{ fontWeight: "700" }}>Por qué funciona: </Text>{option.whyItWorks}
        </Text>
      ) : null}

      {/* Cifras: SOLO si la receta las tiene; nunca se calculan inventando */}
      {option.macros ? (
        <View style={{ flexDirection: "row", gap: space[3] }}>
          <Text style={{ color: color.text, fontSize: font.size.sm }}>{option.macros.proteinG} g prot.</Text>
          <Text style={{ color: color.textMuted, fontSize: font.size.sm }}>{option.macros.kcal.toLocaleString("es-MX")} kcal</Text>
        </View>
      ) : (
        <Text style={{ color: color.warning, fontSize: font.size.sm }}>Cifras: [DATO PENDIENTE]</Text>
      )}
      {option.servings !== 1 && (
        <Text style={{ color: color.textMuted, fontSize: font.size.xs }}>Tu porción: {option.servings.toLocaleString("es-MX")}</Text>
      )}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={option.logged ? `${option.title} ya registrada` : `Registrar ${option.title}`}
        accessibilityState={{ disabled: option.logged || busy, busy }}
        disabled={option.logged || busy}
        onPress={onLog}
        style={{
          marginTop: "auto", minHeight: touch.minTarget, borderRadius: radius.pill, alignItems: "center", justifyContent: "center",
          backgroundColor: option.logged ? "transparent" : color.accent, borderWidth: option.logged ? 1 : 0, borderColor: color.success,
          opacity: busy ? 0.6 : 1,
        }}
      >
        <Text style={{ color: option.logged ? color.success : color.onAccent, fontSize: font.size.md, fontWeight: "700" }}>
          {option.logged ? "Registrada" : busy ? "Registrando…" : "Lo comí"}
        </Text>
      </Pressable>
    </View>
  );
}
