// ============================================================
// use-week.ts — Datos de Entrenar: programa activo, historial y squash
// ------------------------------------------------------------
// - Programa activo con sus sesiones y ejercicios (orden por position)
// - "Hoy" en la zona del usuario y su edad (para el chequeo de squash)
// - ¿Hubo squash ayer? (aviso de pierna pesada)
// - Historial: series de las últimas sesiones → carga sugerida (core)
// SIEMPRE filtrado por el usuario de la sesión (un coach ve a sus clientes por RLS).
// ============================================================
import { useQuery } from "@tanstack/react-query";
import { ageFromBirthdate, localDateIso } from "@chuleton/core";
import { supabase } from "../../lib/supabase";
import { useSessionValue } from "../auth/use-session";
import { addDays } from "../hoy/plan-helpers";
import { lastSessionByExercise } from "./training-helpers";

function must<T>(res: { data: T; error: unknown }): T {
  if (res.error) throw res.error;
  return res.data;
}

export interface PlannedExercise {
  id: string; // session_exercises.id
  exerciseId: string;
  name: string;
  pattern: string;
  cues: string | null;
  videoUrl: string | null;
  model3d: string | null; // id en el catálogo 3D (migración 0009); null = sin animación
  sets: number;
  repsMin: number;
  repsMax: number;
  targetRpe: number | null;
  restSec: number | null;
}

export interface PlannedSession {
  id: string;
  weekday: number; // 1 = lunes
  focus: string;
  isHighIntensity: boolean;
  exercises: PlannedExercise[];
}

export interface WeekData {
  userId: string;
  timeZone: string;
  today: string;
  age: number | null;
  programName: string | null;
  sessions: PlannedSession[];
  squashYesterday: boolean;
}

export const weekKey = (userId: string | undefined) => ["week", userId] as const;

export async function fetchWeek(userId: string, now: Date = new Date()): Promise<WeekData> {
  const profile = must(await supabase.from("profiles").select("timezone, birthdate").eq("id", userId).maybeSingle());
  const timeZone = profile?.timezone ?? "America/Mexico_City";
  const today = localDateIso(timeZone, now);

  const [programRes, squashRes] = await Promise.all([
    supabase.from("programs")
      .select("id, name, program_sessions(id, weekday, focus, is_high_intensity, session_exercises(id, position, sets, reps_min, reps_max, target_rpe, rest_sec, exercises(id, name, pattern, cues, video_url, model_3d)))")
      .eq("user_id", userId).eq("active", true)
      .order("starts_on", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("sport_sessions").select("id").eq("user_id", userId).eq("sport", "squash").eq("played_on", addDays(today, -1)).limit(1),
  ]);
  const program = must(programRes);
  const squash = must(squashRes) ?? [];

  const sessions: PlannedSession[] = (program?.program_sessions ?? [])
    .map((s) => ({
      id: s.id,
      weekday: s.weekday,
      focus: s.focus,
      isHighIntensity: s.is_high_intensity,
      exercises: [...s.session_exercises]
        .sort((a, b) => a.position - b.position)
        .flatMap((se) => (se.exercises ? [{
          id: se.id, exerciseId: se.exercises.id, name: se.exercises.name, pattern: se.exercises.pattern,
          cues: se.exercises.cues, videoUrl: se.exercises.video_url, model3d: se.exercises.model_3d, sets: se.sets, repsMin: se.reps_min, repsMax: se.reps_max,
          targetRpe: se.target_rpe, restSec: se.rest_sec,
        }] : [])),
    }))
    .sort((a, b) => a.weekday - b.weekday);

  return {
    userId, timeZone, today,
    age: profile?.birthdate ? ageFromBirthdate(profile.birthdate, now) : null,
    programName: program?.name ?? null,
    sessions,
    squashYesterday: squash.length > 0,
  };
}

export function useWeek() {
  const userId = useSessionValue()?.user.id;
  return useQuery({ queryKey: weekKey(userId), enabled: !!userId, queryFn: () => fetchWeek(userId!) });
}

/** Series de la última vez de cada ejercicio (para "Última vez" y la carga sugerida). */
export function useTrainingHistory(exerciseIds: string[]) {
  const userId = useSessionValue()?.user.id;
  return useQuery({
    queryKey: ["training-history", userId, [...exerciseIds].sort().join(",")],
    enabled: !!userId && exerciseIds.length > 0,
    queryFn: async () => {
      // Últimas 30 sesiones del usuario, de la más reciente a la más vieja
      const workouts = must(await supabase.from("workout_logs").select("id")
        .eq("user_id", userId!).order("started_at", { ascending: false }).limit(30)) ?? [];
      if (!workouts.length) return new Map();
      const sets = must(await supabase.from("set_logs").select("workout_id, exercise_id, weight_kg, reps")
        .eq("user_id", userId!).in("exercise_id", exerciseIds).in("workout_id", workouts.map((w) => w.id))) ?? [];
      return lastSessionByExercise(
        sets.map((s) => ({ workoutId: s.workout_id, exerciseId: s.exercise_id, weightKg: s.weight_kg === null ? null : Number(s.weight_kg), reps: s.reps })),
        workouts.map((w) => w.id),
      );
    },
  });
}
