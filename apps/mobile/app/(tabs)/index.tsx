// ============================================================
// Pantalla "Hoy" — la más usada (prototipo "Hoy", Etapa 3).
// Estructura:
//  1) Encabezado: fecha (zona del usuario) + acceso a Perfil
//  2) Anillo de kcal restantes + barras de proteína, pasos y agua
//  3) Comida en curso (según la hora) con sus recetas deslizables
//     y "Lo comí" (registro del plan en un toque)
//  4) Botón para buscar y registrar otra comida
//  5) Regla de la semana (meal_plans.rules)
//  6) Recomendación de tienda: solo si store-recommendations dice "producto"
//     (o el aviso de comida previo). Ver StoreNudge.
// Estados: cargando · sin conexión · error · sin metas · sin plan.
// Todas las cifras vienen de packages/core vía useToday().
// ============================================================
import { Pressable, RefreshControl, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { router } from "expo-router";
import { useTheme } from "../../src/theme";
import { isNetworkError } from "../../src/lib/network";
import { ScreenState } from "../../src/components/ScreenState";
import { PrimaryButton } from "../../src/components/PrimaryButton";
import { ProgressRing } from "../../src/components/ProgressRing";
import { useToday, type TodayData } from "../../src/features/hoy/use-today";
import { useLogFood } from "../../src/features/hoy/use-log-food";
import { GoalBar } from "../../src/features/hoy/GoalBar";
import { RecipeCard } from "../../src/features/hoy/RecipeCard";
import { MEAL_LABEL, shortTime } from "../../src/features/hoy/plan-helpers";
import { StoreNudge } from "../../src/features/tienda/StoreNudge";

export default function Hoy() {
  const { color, space } = useTheme();
  const today = useToday();

  // Estados obligatorios (CLAUDE.md §5.5)
  if (today.isPending) return <ScreenState kind="loading" message="Cargando tu día…" />;
  if (today.isError) {
    const offline = isNetworkError(today.error);
    return <ScreenState kind={offline ? "offline" : "error"} message={offline ? undefined : "No pudimos cargar tu día. Intenta de nuevo."} onRetry={() => today.refetch()} />;
  }
  if (!today.data.target || !today.data.nutrition) {
    return <ScreenState kind="empty" message="Aún no tienes metas. Termina tu onboarding para calcular tu plan." />;
  }

  return (
    <ScrollView
      style={{ backgroundColor: color.bg }}
      contentContainerStyle={{ padding: space[6], paddingTop: space[12], gap: space[6] }}
      refreshControl={<RefreshControl refreshing={today.isRefetching} onRefresh={() => { void today.refetch(); }} tintColor={color.accent} />}
    >
      <Header data={today.data} />
      <DaySummary data={today.data} />
      <CurrentMeal data={today.data} />
      <PrimaryButton label="Registrar otra comida" variant="secondary" onPress={() => router.push("/registrar-comida")} />
      {today.data.rule && <WeekRule text={today.data.rule} />}
      <StoreNudge />
    </ScrollView>
  );
}

/** 1) Fecha en español (zona del usuario) + Perfil. */
function Header({ data }: { data: TodayData }) {
  const { color, font, touch } = useTheme();
  const date = new Intl.DateTimeFormat("es-MX", { weekday: "long", day: "numeric", month: "long", timeZone: data.timeZone })
    .format(new Date(`${data.today}T12:00:00Z`));
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end" }}>
      <View>
        <Text style={{ color: color.textMuted, fontSize: font.size.sm }}>{date.charAt(0).toUpperCase() + date.slice(1)}</Text>
        <Text accessibilityRole="header" style={{ color: color.text, fontSize: font.size.xxl, fontWeight: "700" }}>Hoy</Text>
      </View>
      <Pressable accessibilityRole="button" onPress={() => router.push("/perfil")}
        style={{ minHeight: touch.minTarget, minWidth: touch.minTarget, alignItems: "flex-end", justifyContent: "center" }}>
        <Text style={{ color: color.accent, fontSize: font.size.md }}>Perfil</Text>
      </Pressable>
    </View>
  );
}

/** 2) Anillo de kcal + barras. */
function DaySummary({ data }: { data: TodayData }) {
  const { color, font, space, radius } = useTheme();
  const n = data.nutrition!;
  const t = data.target!;
  const over = n.kcal.remaining < 0; // te pasaste: se dice tal cual, sin regañar
  const fmt = (v: number) => v.toLocaleString("es-MX");
  const liters = (ml: number) => (ml / 1000).toLocaleString("es-MX", { maximumFractionDigits: 1 });

  return (
    <View style={{ backgroundColor: color.surface, borderRadius: radius.card, padding: space[4], gap: space[4] }}>
      <View style={{ flexDirection: "row", gap: space[4], alignItems: "center" }}>
        <ProgressRing fraction={n.kcal.fraction} size={128} stroke={12}
          color={over ? color.warning : undefined}
          accessibilityLabel={`${fmt(n.kcal.consumed)} de ${fmt(n.kcal.target)} kilocalorías`}>
          <Text style={{ color: color.text, fontSize: font.size.xl, fontWeight: "700" }}>{fmt(Math.abs(n.kcal.remaining))}</Text>
          <Text style={{ color: color.textMuted, fontSize: font.size.xs }}>{over ? "kcal de más" : "kcal restantes"}</Text>
        </ProgressRing>
        <View style={{ flex: 1, gap: space[3] }}>
          <GoalBar label="Proteína" value={n.protein.consumed} goal={n.protein.target} display={`${fmt(n.protein.consumed)} / ${fmt(n.protein.target)} g`} />
          <GoalBar label="Pasos" value={data.steps} goal={t.steps} display={`${fmt(data.steps)} / ${fmt(t.steps)}`} />
          <GoalBar label="Agua" value={data.waterMl} goal={t.waterMl} display={`${liters(data.waterMl)} / ${liters(t.waterMl)} L`} />
        </View>
      </View>
      {n.pendingLogs > 0 && (
        <Text style={{ color: color.warning, fontSize: font.size.xs }}>
          {n.pendingLogs === 1 ? "1 registro no suma" : `${n.pendingLogs} registros no suman`}: receta sin cifras [DATO PENDIENTE].
        </Text>
      )}
    </View>
  );
}

/** 3) Comida en curso con sus opciones. */
function CurrentMeal({ data }: { data: TodayData }) {
  const { color, font, space, radius } = useTheme();
  const { width } = useWindowDimensions();
  const log = useLogFood();
  const slot = data.slot;

  // Sin plan esta semana (o sin opciones): estado vacío útil, no una pantalla rota
  if (!slot || slot.options.length === 0) {
    return (
      <View style={{ borderRadius: radius.card, borderWidth: 1, borderColor: color.border, padding: space[4], gap: space[2] }}>
        <Text style={{ color: color.text, fontSize: font.size.lg, fontWeight: "700" }}>Tu menú</Text>
        <Text style={{ color: color.textMuted, fontSize: font.size.md }}>
          {data.hasPlan ? "Esta comida aún no tiene opciones en tu plan." : "Tu menú de esta semana aún no está listo."}
        </Text>
      </View>
    );
  }

  const cardWidth = Math.min(280, width - space[6] * 2 - space[8]); // se asoma la siguiente tarjeta
  const title = `${MEAL_LABEL[slot.meal]}${slot.atTime ? ` · ${shortTime(slot.atTime)}` : ""}`;

  return (
    <View style={{ gap: space[3] }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}>
        <Text accessibilityRole="header" style={{ color: color.text, fontSize: font.size.lg, fontWeight: "700" }}>{title}</Text>
        <Text style={{ color: color.textMuted, fontSize: font.size.sm }}>Elige 1 de {slot.options.length}</Text>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space[3] }}
        snapToInterval={cardWidth + space[3]} decelerationRate="fast">
        {slot.options.map((o, i) => (
          <RecipeCard key={o.id} option={o} suggested={i === 0} width={cardWidth}
            busy={log.isPending && log.variables?.source && "recipeId" in log.variables.source && log.variables.source.recipeId === o.id}
            onLog={() => log.mutate({
              userId: data.userId, day: data.today, meal: slot.meal, source: { recipeId: o.id },
              servings: o.servings, method: "plan", macros: o.macros,
            })} />
        ))}
      </ScrollView>
      {log.isError && (
        <Text accessibilityLiveRegion="polite" style={{ color: color.danger, fontSize: font.size.sm }}>
          {isNetworkError(log.error) ? "Sin conexión: no se guardó. Intenta de nuevo." : "No pudimos guardar tu comida. Intenta de nuevo."}
        </Text>
      )}
    </View>
  );
}

/** 5) Regla de la semana. */
function WeekRule({ text }: { text: string }) {
  const { color, font, space, radius } = useTheme();
  return (
    <View style={{ borderRadius: radius.card, borderWidth: 1, borderStyle: "dashed", borderColor: color.border, padding: space[4] }}>
      <Text style={{ color: color.text, fontSize: font.size.sm }}>
        <Text style={{ fontWeight: "700", color: color.warning }}>Regla de la semana: </Text>{text}
      </Text>
    </View>
  );
}
