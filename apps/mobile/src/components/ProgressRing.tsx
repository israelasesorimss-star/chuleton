// ============================================================
// ProgressRing — anillo de avance SIN dependencias de SVG.
// Técnica de "dos mitades": cada mitad es una ventana que recorta un
// círculo con borde de color en solo dos de sus lados (= medio aro).
// Al girarlo, la ventana deja ver el arco que corresponde al avance.
//   Mitad derecha: 0–50 %   ·   Mitad izquierda: 50–100 %
// Geometría: los bordes izquierdo+inferior forman el arco 135°→315°
// (0° = las 12 en punto). Girar θ+45° deja el arco terminando en θ.
// ============================================================
import type { ReactNode } from "react";
import { View } from "react-native";
import { useTheme } from "../theme";

interface Props {
  /** Avance de 0 a 1 (viene de progressFraction en core). */
  fraction: number;
  size: number;
  stroke: number;
  /** Color del arco; por defecto el acento (verde si se completó). */
  color?: string;
  /** Contenido al centro (número y etiqueta). */
  children?: ReactNode;
  accessibilityLabel: string;
}

export function ProgressRing({ fraction, size, stroke, color: arcColor, children, accessibilityLabel }: Props) {
  const { color } = useTheme();
  const f = Math.max(0, Math.min(1, fraction));
  const tint = arcColor ?? (f >= 1 ? color.success : color.accent);
  const angle = f * 360; // grados recorridos desde las 12 en punto

  // Un medio aro (bordes izquierdo e inferior coloreados) girado `deg` grados
  const halfArc = (deg: number) => (
    <View
      style={{
        position: "absolute", top: 0, width: size, height: size, borderRadius: size / 2, borderWidth: stroke,
        borderColor: "transparent", borderLeftColor: tint, borderBottomColor: tint,
        transform: [{ rotate: `${deg}deg` }],
      }}
    />
  );

  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(f * 100) }}
      style={{ width: size, height: size }}>
      {/* Pista gris completa */}
      <View style={{ position: "absolute", width: size, height: size, borderRadius: size / 2, borderWidth: stroke, borderColor: color.border }} />

      {/* Mitad derecha (0–180°): el círculo se coloca a la izquierda de la ventana para que su centro sea el del anillo */}
      {angle > 0 && (
        <View style={{ position: "absolute", left: size / 2, width: size / 2, height: size, overflow: "hidden" }}>
          <View style={{ position: "absolute", left: -size / 2, width: size, height: size }}>
            {halfArc(Math.min(angle, 180) + 45)}
          </View>
        </View>
      )}

      {/* Mitad izquierda (180–360°): solo si pasó de la mitad */}
      {angle > 180 && (
        <View style={{ position: "absolute", left: 0, width: size / 2, height: size, overflow: "hidden" }}>
          {halfArc(angle + 45)}
        </View>
      )}

      {/* Centro */}
      <View style={{ position: "absolute", width: size, height: size, alignItems: "center", justifyContent: "center" }}>{children}</View>
    </View>
  );
}
