// ============================================================
// LineChart — gráfica de línea en el tiempo (react-native-svg, D-26)
// Reglas de la guía de visualización:
//  - UNA serie principal (acento, 2 px) + opcional puntos crudos en tono
//    apagado (de-énfasis) + opcional línea de referencia (meta)
//  - un solo eje Y con marcas redondas; cuadrícula en línea fina y apagada
//  - etiqueta SOLO al final de la línea (no un número en cada punto)
//  - marcadores ≥ 8 px con anillo del color de la superficie
//  - tocar/arrastrar muestra el valor del punto (equivalente táctil al tooltip)
//  - "Ver datos": tabla con todos los valores (accesibilidad)
// Colores SOLO de tokens; el texto nunca usa el color de la serie.
// ============================================================
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import Svg, { Circle, Line, Polyline, Text as SvgText } from "react-native-svg";
import { useTheme } from "../theme";
import { makeScale, nearestIndex, shortDate, type DatePoint } from "../features/progreso/chart-math";

interface Props {
  title: string;
  subtitle?: string;
  /** Serie principal (ej. peso tendencial). */
  line: DatePoint[];
  /** Datos crudos de fondo (ej. pesajes del día). */
  dots?: DatePoint[];
  /** Línea de referencia (ej. cintura meta). */
  reference?: { value: number; label: string };
  unit: string;
  /** Cómo se llama el último valor de la línea ("Último", "Tendencia"…). */
  valueLabel?: string;
  width: number;
  height?: number;
  emptyText: string;
}

const fmt = (v: number) => v.toLocaleString("es-MX", { maximumFractionDigits: 1 });

export function LineChart({ title, subtitle, line, dots = [], reference, unit, valueLabel = "Último", width, height = 180, emptyText }: Props) {
  const { color, font, space, radius, touch } = useTheme();
  const [selected, setSelected] = useState<number | null>(null);
  const [showTable, setShowTable] = useState(false);

  const header = (
    <View style={{ gap: space[1] }}>
      <Text accessibilityRole="header" style={{ color: color.text, fontSize: font.size.lg, fontWeight: "700" }}>{title}</Text>
      {subtitle ? <Text style={{ color: color.textMuted, fontSize: font.size.sm }}>{subtitle}</Text> : null}
    </View>
  );

  // Estado vacío: sin datos no se dibuja una gráfica falsa
  if (line.length === 0) {
    return (
      <View style={{ backgroundColor: color.surface, borderRadius: radius.card, padding: space[4], gap: space[3] }}>
        {header}
        <Text style={{ color: color.textMuted, fontSize: font.size.md }}>{emptyText}</Text>
      </View>
    );
  }

  const plot = { width, height, pad: { top: 12, right: 56, bottom: 8, left: 36 } };
  const scale = makeScale([line, dots], plot, reference ? [reference.value] : []);
  const xs = line.map((p) => scale.x(p.date));
  const last = line[line.length - 1];
  const sel = selected !== null ? line[selected] : null;
  const pick = (x: number) => setSelected(nearestIndex(xs, x));

  return (
    <View style={{ backgroundColor: color.surface, borderRadius: radius.card, padding: space[4], gap: space[3] }}>
      {header}

      {/* Valor del punto tocado (o el último) */}
      <Text accessibilityLiveRegion="polite" style={{ color: color.text, fontSize: font.size.sm }}>
        {sel ? `${shortDate(sel.date)} · ${fmt(sel.value)} ${unit}` : `${valueLabel}: ${fmt(last.value)} ${unit} (${shortDate(last.date)})`}
      </Text>

      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={`${title}: de ${fmt(line[0].value)} a ${fmt(last.value)} ${unit}, del ${shortDate(line[0].date)} al ${shortDate(last.date)}`}
        onStartShouldSetResponder={() => true}
        onResponderGrant={(e) => pick(e.nativeEvent.locationX)}
        onResponderMove={(e) => pick(e.nativeEvent.locationX)}
      >
        <Svg width={width} height={height}>
          {/* Cuadrícula fina y apagada + marcas del eje Y */}
          {scale.yTicks.map((t) => (
            <Line key={`g${t}`} x1={plot.pad.left} x2={width - plot.pad.right} y1={scale.y(t)} y2={scale.y(t)} stroke={color.border} strokeWidth={1} />
          ))}
          {scale.yTicks.map((t) => (
            <SvgText key={`t${t}`} x={plot.pad.left - 6} y={scale.y(t) + 4} fontSize={font.size.xs} fill={color.textMuted} textAnchor="end">{fmt(t)}</SvgText>
          ))}

          {/* Referencia (meta) */}
          {reference && (
            <>
              <Line x1={plot.pad.left} x2={width - plot.pad.right} y1={scale.y(reference.value)} y2={scale.y(reference.value)} stroke={color.success} strokeWidth={1} />
              <SvgText x={plot.pad.left + 4} y={scale.y(reference.value) - 4} fontSize={font.size.xs} fill={color.textMuted}>{reference.label}</SvgText>
            </>
          )}

          {/* Datos crudos de fondo (de-énfasis) */}
          {dots.map((p, i) => (
            <Circle key={`d${i}`} cx={scale.x(p.date)} cy={scale.y(p.value)} r={4} fill={color.textMuted} stroke={color.surface} strokeWidth={2} />
          ))}

          {/* Serie principal */}
          {line.length > 1 && (
            <Polyline points={line.map((p) => `${scale.x(p.date)},${scale.y(p.value)}`).join(" ")}
              fill="none" stroke={color.accent} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          )}

          {/* Cruz del punto tocado */}
          {sel && <Line x1={scale.x(sel.date)} x2={scale.x(sel.date)} y1={plot.pad.top} y2={height - plot.pad.bottom} stroke={color.textMuted} strokeWidth={1} />}

          {/* Punto final (o el tocado) con anillo + etiqueta del final de la línea */}
          <Circle cx={scale.x((sel ?? last).date)} cy={scale.y((sel ?? last).value)} r={5} fill={color.accent} stroke={color.surface} strokeWidth={2} />
          <SvgText x={scale.x(last.date) + 8} y={scale.y(last.value) + 4} fontSize={font.size.sm} fill={color.text}>{fmt(last.value)}</SvgText>
        </Svg>
      </View>

      {/* Eje X: solo primera y última fecha */}
      <View style={{ flexDirection: "row", justifyContent: "space-between", paddingLeft: plot.pad.left, paddingRight: plot.pad.right }}>
        <Text style={{ color: color.textMuted, fontSize: font.size.xs }}>{shortDate(line[0].date)}</Text>
        {line.length > 1 && <Text style={{ color: color.textMuted, fontSize: font.size.xs }}>{shortDate(last.date)}</Text>}
      </View>

      {/* Vista de tabla (accesibilidad) */}
      <Pressable accessibilityRole="button" onPress={() => setShowTable(!showTable)} style={{ minHeight: touch.minTarget, justifyContent: "center" }}>
        <Text style={{ color: color.accent, fontSize: font.size.sm }}>{showTable ? "Ocultar datos" : "Ver datos"}</Text>
      </Pressable>
      {showTable && (
        <View>
          {[...line].reverse().map((p) => (
            <View key={p.date} style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: space[1], borderBottomWidth: 1, borderBottomColor: color.border }}>
              <Text style={{ color: color.textMuted, fontSize: font.size.sm }}>{shortDate(p.date)}</Text>
              <Text style={{ color: color.text, fontSize: font.size.sm }}>{fmt(p.value)} {unit}</Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}
