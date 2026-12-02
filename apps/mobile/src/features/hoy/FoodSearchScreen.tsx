// ============================================================
// FoodSearchScreen — Registrar comida por búsqueda (Etapa 3)
// Estructura:
//  1) Campo de búsqueda (mínimo 2 letras, espera a que dejes de teclear)
//  2) Resultados de `foods` con su porción y cifras por porción
//  3) Al elegir uno: porciones + comida del día → "Registrar"
// Estados: escribe para buscar · cargando · sin resultados · sin conexión · error.
// Las cifras del registro salen de scaleMacros (core).
// ============================================================
import { useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, Pressable, Text, View } from "react-native";
import { router } from "expo-router";
import { scaleMacros } from "@chuleton/core";
import { useTheme } from "../../theme";
import { isNetworkError } from "../../lib/network";
import { TextField } from "../../components/TextField";
import { OptionButton } from "../../components/OptionButton";
import { PrimaryButton } from "../../components/PrimaryButton";
import { ScreenState } from "../../components/ScreenState";
import { MIN_SEARCH_LENGTH, useFoodSearch } from "./use-food-search";
import { useToday } from "./use-today";
import { useLogFood } from "./use-log-food";
import { MEAL_LABEL, validServings, type Meal } from "./plan-helpers";

type FoodRow = NonNullable<ReturnType<typeof useFoodSearch>["data"]>[number];


export function FoodSearchScreen() {
  const { color, font, space, radius, touch } = useTheme();
  const today = useToday();
  const log = useLogFood();
  const [term, setTerm] = useState("");
  const [selected, setSelected] = useState<FoodRow | null>(null);
  const [servingsText, setServingsText] = useState("1");
  // Por defecto, la comida en curso de Hoy (si hay plan)
  const [meal, setMeal] = useState<Meal | null>(today.data?.slot?.meal ?? null);
  const search = useFoodSearch(term);

  const servings = validServings(servingsText);
  const preview = selected && servings
    ? scaleMacros({ kcal: Number(selected.kcal), proteinG: Number(selected.protein_g), carbsG: Number(selected.carbs_g), fatG: Number(selected.fat_g) }, servings)
    : null;

  function save() {
    if (!selected || !servings || !meal || !today.data) return;
    log.mutate(
      { userId: today.data.userId, day: today.data.today, meal, source: { foodId: selected.id }, servings, method: "busqueda", macros: preview },
      { onSuccess: () => router.back() },
    );
  }

  // Cuerpo de la lista según el estado de la búsqueda
  function listEmpty() {
    if (term.trim().length < MIN_SEARCH_LENGTH) return <Hint text="Escribe al menos 2 letras. Ej. pollo, tortilla, nopal." />;
    if (search.isFetching) return <Hint text="Buscando…" />;
    if (search.isError) {
      return <Hint text={isNetworkError(search.error) ? "Sin conexión. Revisa tu internet." : "No pudimos buscar. Intenta de nuevo."} danger />;
    }
    return <Hint text="No encontramos ese alimento. Prueba con otra palabra (sin abreviar)." />;
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: color.bg }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <View style={{ padding: space[6], paddingTop: space[12], gap: space[4], flex: 1 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <Text accessibilityRole="header" style={{ color: color.text, fontSize: font.size.xl, fontWeight: "700" }}>Registrar comida</Text>
          <Pressable accessibilityRole="button" onPress={() => router.back()}
            style={{ minHeight: touch.minTarget, minWidth: touch.minTarget, alignItems: "flex-end", justifyContent: "center" }}>
            <Text style={{ color: color.accent, fontSize: font.size.md }}>Cerrar</Text>
          </Pressable>
        </View>

        {!selected ? (
          <>
            {/* 1) Búsqueda */}
            <TextField label="Buscar alimento" value={term} onChangeText={setTerm} placeholder="Ej. pechuga de pollo" autoCapitalize="none" />
            {/* 2) Resultados */}
            <FlatList
              data={search.data ?? []}
              keyExtractor={(f) => f.id}
              keyboardShouldPersistTaps="handled"
              ListEmptyComponent={listEmpty()}
              ItemSeparatorComponent={() => <View style={{ height: space[2] }} />}
              renderItem={({ item }) => (
                <Pressable accessibilityRole="button" onPress={() => { setSelected(item); setServingsText("1"); }}
                  style={{ minHeight: touch.minTarget, backgroundColor: color.surface, borderRadius: radius.card, padding: space[3], gap: space[1] }}>
                  <Text style={{ color: color.text, fontSize: font.size.md, fontWeight: "600" }}>
                    {item.name}{item.brand ? ` · ${item.brand}` : ""}
                  </Text>
                  <Text style={{ color: color.textMuted, fontSize: font.size.sm }}>
                    {item.portion_desc} · {Number(item.kcal).toLocaleString("es-MX")} kcal · {Number(item.protein_g).toLocaleString("es-MX")} g prot.
                  </Text>
                </Pressable>
              )}
            />
          </>
        ) : (
          <View style={{ gap: space[4] }}>
            {/* 3) Porciones y comida */}
            <View style={{ backgroundColor: color.surface, borderRadius: radius.card, padding: space[4], gap: space[1] }}>
              <Text style={{ color: color.text, fontSize: font.size.lg, fontWeight: "700" }}>{selected.name}</Text>
              <Text style={{ color: color.textMuted, fontSize: font.size.sm }}>Porción: {selected.portion_desc}</Text>
            </View>
            <TextField label="Porciones" value={servingsText} onChangeText={setServingsText} inputMode="decimal"
              error={servings ? undefined : "Escribe cuántas porciones (ej. 1 o 1.5)."} />
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space[2] }}>
              {(Object.keys(MEAL_LABEL) as Meal[]).map((m) => (
                <View key={m} style={{ width: "48%" }}>
                  <OptionButton title={MEAL_LABEL[m]} selected={meal === m} onPress={() => setMeal(m)} />
                </View>
              ))}
            </View>
            {preview && (
              <Text style={{ color: color.text, fontSize: font.size.md }}>
                Sumará {preview.kcal.toLocaleString("es-MX")} kcal y {preview.proteinG} g de proteína.
              </Text>
            )}
            {log.isError && (
              <Text accessibilityLiveRegion="polite" style={{ color: color.danger, fontSize: font.size.sm }}>
                {isNetworkError(log.error) ? "Sin conexión: no se guardó. Intenta de nuevo." : "No pudimos guardar tu comida. Intenta de nuevo."}
              </Text>
            )}
            <PrimaryButton label={meal ? "Registrar" : "Elige la comida del día"} disabled={!servings || !meal || !today.data}
              busy={log.isPending} onPress={save} />
            <PrimaryButton label="Elegir otro alimento" variant="secondary" onPress={() => setSelected(null)} />
          </View>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

function Hint({ text, danger = false }: { text: string; danger?: boolean }) {
  const { color, font, space } = useTheme();
  return <Text accessibilityLiveRegion="polite" style={{ color: danger ? color.danger : color.textMuted, fontSize: font.size.md, paddingVertical: space[4] }}>{text}</Text>;
}

// Pantalla completa sin datos de Hoy (p. ej. abierta sin conexión): estados obligatorios
export function FoodSearchRoute() {
  const today = useToday();
  if (today.isPending) return <ScreenState kind="loading" />;
  if (today.isError) {
    return <ScreenState kind={isNetworkError(today.error) ? "offline" : "error"} onRetry={() => today.refetch()} />;
  }
  return <FoodSearchScreen />;
}
