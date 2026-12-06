// ============================================================
// use-progress.ts — Datos de Progreso (Etapa 5)
// ------------------------------------------------------------
// - Peso: pesajes (90 días) + peso tendencial con trendWeight (core)
// - Cintura: medidas + índice cintura/estatura y cintura meta (core)
// - Fuerza: mejor 1RM por ejercicio y día (e1rm ya guardado desde core)
// - Check-in: el más reciente; si no está decidido, se muestra la tarjeta
// Aceptar/rechazar llama a decide_checkin (SQL): la app NUNCA recalcula
// el ajuste (CLAUDE.md §5.2). Siempre filtrado por el usuario de la sesión.
// ============================================================
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { healthyWaistMaxCm, localDateIso, trendWeight, waistToHeight, type WhtrCategory } from "@chuleton/core";
import { supabase } from "../../lib/supabase";
import { useSessionValue } from "../auth/use-session";
import { addDays } from "../hoy/plan-helpers";
import { todayKey } from "../hoy/use-today";
import { bestE1rmByDay, type DatePoint } from "./chart-math";

function must<T>(res: { data: T; error: unknown }): T {
  if (res.error) throw res.error;
  return res.data;
}

export interface PendingCheckin {
  id: string;
  weekStart: string;
  changeKcal: number;
  reason: string | null;
  proposedKcal: number | null;
  currentKcal: number | null;
}

export interface ProgressData {
  userId: string;
  timeZone: string;
  today: string;
  weightRaw: DatePoint[];
  weightTrend: DatePoint[];
  waist: DatePoint[];
  waistIndex: { ratio: number; category: WhtrCategory } | null;
  waistGoalCm: number | null;
  strength: Map<string, { name: string; points: DatePoint[] }>;
  pendingCheckin: PendingCheckin | null;
}

export const progressKey = (userId: string | undefined) => ["progress", userId] as const;

/** Una medida por día (la última capturada) para no dibujar dos puntos en la misma fecha. */
function onePerDay(points: DatePoint[]): DatePoint[] {
  const byDay = new Map<string, number>();
  for (const p of points) byDay.set(p.date, p.value);
  return [...byDay].map(([date, value]) => ({ date, value })).sort((a, b) => a.date.localeCompare(b.date));
}

export async function fetchProgress(userId: string, now: Date = new Date()): Promise<ProgressData> {
  const profile = must(await supabase.from("profiles").select("height_cm, timezone").eq("id", userId).maybeSingle());
  const tz = profile?.timezone ?? "America/Mexico_City";
  const today = localDateIso(tz, now);
  const since = addDays(today, -90);

  const [measRes, checkinRes, targetRes, workoutsRes] = await Promise.all([
    supabase.from("body_measurements").select("measured_on, weight_kg, waist_cm")
      .eq("user_id", userId).gte("measured_on", since).order("measured_on").order("created_at"),
    supabase.from("weekly_checkins").select("id, week_start, accepted, kcal_change, reason_text, proposed_kcal")
      .eq("user_id", userId).order("week_start", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("targets").select("kcal").eq("user_id", userId)
      .order("effective_from", { ascending: false }).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("workout_logs").select("id, started_at").eq("user_id", userId).gte("started_at", `${since}T00:00:00Z`),
  ]);
  const meas = must(measRes) ?? [];
  const checkin = must(checkinRes);
  const target = must(targetRes);
  const workouts = must(workoutsRes) ?? [];

  // Peso: crudo + tendencia (core)
  const weightRaw = onePerDay(meas.filter((m) => m.weight_kg !== null).map((m) => ({ date: m.measured_on, value: Number(m.weight_kg) })));
  const weightTrend = trendWeight(weightRaw.map((p) => ({ date: p.date, kg: p.value }))).map((p) => ({ date: p.date, value: p.kg }));

  // Cintura + índice con la estatura del perfil (core)
  const waist = onePerDay(meas.filter((m) => m.waist_cm !== null).map((m) => ({ date: m.measured_on, value: Number(m.waist_cm) })));
  const height = profile?.height_cm ? Number(profile.height_cm) : null;
  const lastWaist = waist[waist.length - 1];

  // Fuerza: 1RM guardado por serie → mejor por día local
  let strength = new Map<string, { name: string; points: DatePoint[] }>();
  if (workouts.length) {
    const dayOf = new Map(workouts.map((w) => [w.id, localDateIso(tz, new Date(w.started_at))]));
    const sets = must(await supabase.from("set_logs").select("workout_id, exercise_id, e1rm_kg, exercises(name)")
      .eq("user_id", userId).in("workout_id", workouts.map((w) => w.id)).not("e1rm_kg", "is", null)) ?? [];
    strength = bestE1rmByDay(sets.map((s) => ({
      exerciseId: s.exercise_id, exerciseName: s.exercises?.name ?? "[DATO PENDIENTE]",
      date: dayOf.get(s.workout_id) ?? today, e1rmKg: Number(s.e1rm_kg),
    })));
  }

  return {
    userId, timeZone: tz, today, weightRaw, weightTrend, waist,
    waistIndex: height && lastWaist ? waistToHeight(lastWaist.value, height) : null,
    waistGoalCm: height ? healthyWaistMaxCm(height) : null,
    strength,
    pendingCheckin: checkin && checkin.accepted === null ? {
      id: checkin.id, weekStart: checkin.week_start, changeKcal: checkin.kcal_change, reason: checkin.reason_text,
      proposedKcal: checkin.proposed_kcal, currentKcal: target?.kcal ?? null,
    } : null,
  };
}

export function useProgress() {
  const userId = useSessionValue()?.user.id;
  return useQuery({ queryKey: progressKey(userId), enabled: !!userId, queryFn: () => fetchProgress(userId!) });
}

/** Aceptar o rechazar el check-in (en una sola transacción en la base). */
export function useDecideCheckin() {
  const queryClient = useQueryClient();
  const userId = useSessionValue()?.user.id;
  return useMutation({
    mutationFn: async ({ checkinId, accept }: { checkinId: string; accept: boolean }) => {
      const { error } = await supabase.rpc("decide_checkin", { p_checkin: checkinId, p_accept: accept });
      if (error) throw error;
    },
    // La meta nueva (si se aceptó) se refleja en Hoy y en Progreso
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: progressKey(userId) });
      await queryClient.invalidateQueries({ queryKey: todayKey(userId) });
    },
  });
}

export type CheckinRequestResult = { status: "propuesto" | "sin_cambio" | "omitido" | "ya_decidido" | "error"; reason?: string };

/** Pedir el check-in de esta semana (además del cron de los lunes). */
export function useRequestCheckin() {
  const queryClient = useQueryClient();
  const userId = useSessionValue()?.user.id;
  return useMutation({
    mutationFn: async (): Promise<CheckinRequestResult> => {
      const { data, error } = await supabase.functions.invoke<CheckinRequestResult>("checkin-weekly", { body: {} });
      if (error) throw error;
      return data ?? { status: "error" };
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: progressKey(userId) }),
  });
}
