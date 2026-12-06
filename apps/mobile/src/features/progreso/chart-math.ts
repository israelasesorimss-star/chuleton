// ============================================================
// chart-math.ts — Geometría PURA de las gráficas de Progreso
// (escalas, marcas del eje, punto más cercano al dedo). Sin React.
// No calcula cifras de salud: esas vienen de core (trendWeight,
// waistToHeight, e1rm). Aquí solo se convierten datos a píxeles.
// ============================================================

export interface DatePoint {
  date: string; // "AAAA-MM-DD"
  value: number;
}

export interface Plot {
  width: number;
  height: number;
  pad: { top: number; right: number; bottom: number; left: number };
}

const dayNumber = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / 864e5;

/** Marcas "redondas" del eje Y (paso 1, 2, 2.5 o 5 × 10^n) que cubren [min, max]. */
export function niceTicks(min: number, max: number, count = 4): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return [];
  if (min === max) { min -= 1; max += 1; } // una sola medida: rango de ±1 para que se vea
  const raw = (max - min) / Math.max(1, count - 1);
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? 10 * mag;
  const start = Math.floor(min / step) * step;
  const ticks: number[] = [];
  for (let v = start; v <= max + step * 1e-9; v += step) ticks.push(Math.round(v * 1000) / 1000);
  if (ticks[ticks.length - 1] < max) ticks.push(Math.round((ticks[ticks.length - 1] + step) * 1000) / 1000);
  return ticks;
}

export interface Scale {
  x: (date: string) => number;
  y: (value: number) => number;
  yTicks: number[];
}

/** Escalas para todas las series juntas (mismo eje: nunca doble eje Y). */
export function makeScale(series: DatePoint[][], plot: Plot, extraValues: number[] = []): Scale {
  const all = series.flat();
  const days = all.map((p) => dayNumber(p.date));
  const values = [...all.map((p) => p.value), ...extraValues];
  const d0 = Math.min(...days), d1 = Math.max(...days);
  const yTicks = niceTicks(Math.min(...values), Math.max(...values));
  const y0 = yTicks[0], y1 = yTicks[yTicks.length - 1];
  const innerW = plot.width - plot.pad.left - plot.pad.right;
  const innerH = plot.height - plot.pad.top - plot.pad.bottom;
  return {
    // Un solo día: el punto va al centro
    x: (date) => plot.pad.left + (d1 === d0 ? innerW / 2 : ((dayNumber(date) - d0) / (d1 - d0)) * innerW),
    y: (value) => plot.pad.top + (1 - (value - y0) / (y1 - y0)) * innerH,
    yTicks,
  };
}

/** Índice del punto más cercano (en X) a donde tocó el dedo. */
export function nearestIndex(xs: number[], touchX: number): number {
  let best = 0;
  for (let i = 1; i < xs.length; i++) if (Math.abs(xs[i] - touchX) < Math.abs(xs[best] - touchX)) best = i;
  return best;
}

/** "30 nov" — etiqueta corta de fecha en español. */
export function shortDate(iso: string): string {
  return new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${iso}T12:00:00Z`)).replace(".", "");
}

export interface E1rmRow {
  exerciseId: string;
  exerciseName: string;
  date: string; // día local de la sesión
  e1rmKg: number;
}

/** Mejor 1RM estimado por ejercicio y por día (el valor ya viene de core: set_logs.e1rm_kg). */
export function bestE1rmByDay(rows: E1rmRow[]): Map<string, { name: string; points: DatePoint[] }> {
  const out = new Map<string, { name: string; byDay: Map<string, number> }>();
  for (const r of rows) {
    const e = out.get(r.exerciseId) ?? { name: r.exerciseName, byDay: new Map() };
    e.byDay.set(r.date, Math.max(e.byDay.get(r.date) ?? 0, r.e1rmKg));
    out.set(r.exerciseId, e);
  }
  return new Map([...out].map(([id, e]) => [id, {
    name: e.name,
    points: [...e.byDay].map(([date, value]) => ({ date, value })).sort((a, b) => a.date.localeCompare(b.date)),
  }]));
}
