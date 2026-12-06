// ============================================================
// ScreenState — los 4 estados obligatorios de toda pantalla
// (CLAUDE.md §5.5): cargando, vacío, sin conexión y error.
// Uso: <ScreenState kind="offline" onRetry={refetch} />
// ============================================================
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { useTheme } from "../theme";

export type ScreenStateKind = "loading" | "empty" | "offline" | "error";

// Textos por defecto (español de México, tuteando). Cada pantalla puede reemplazarlos.
const DEFAULT_TEXT: Record<ScreenStateKind, string> = {
  loading: "Cargando…",
  empty: "Todavía no hay nada aquí.",
  offline: "Sin conexión. Revisa tu internet e intenta de nuevo.",
  error: "Algo salió mal. Intenta de nuevo.",
};

interface Props {
  kind: ScreenStateKind;
  message?: string;
  /** Si se pasa, aparece el botón "Reintentar" (no aplica a "loading"). */
  onRetry?: () => void;
}

export function ScreenState({ kind, message, onRetry }: Props) {
  const { color, font, space, radius, touch } = useTheme();
  // El error usa el color de peligro; los demás estados, texto secundario
  const textColor = kind === "error" ? color.danger : color.textMuted;

  return (
    <View
      accessibilityLiveRegion="polite"
      style={{ flex: 1, backgroundColor: color.bg, alignItems: "center", justifyContent: "center", padding: space[6] }}
    >
      {kind === "loading" && <ActivityIndicator color={color.accent} style={{ marginBottom: space[4] }} />}
      <Text style={{ color: textColor, fontSize: font.size.md, textAlign: "center" }}>{message ?? DEFAULT_TEXT[kind]}</Text>
      {onRetry && kind !== "loading" && (
        <Pressable
          accessibilityRole="button"
          onPress={onRetry}
          style={{
            marginTop: space[6], minHeight: touch.minTarget, paddingHorizontal: space[6],
            borderRadius: radius.pill, backgroundColor: color.accent, alignItems: "center", justifyContent: "center",
          }}
        >
          <Text style={{ color: color.onAccent, fontSize: font.size.md, fontWeight: "700" }}>Reintentar</Text>
        </Pressable>
      )}
    </View>
  );
}
