// ============================================================
// live-session.ts — Estado de la sesión en vivo (Zustand)
// ------------------------------------------------------------
// Cada acción escribe PRIMERO en la cola del teléfono (workout-queue)
// y luego intenta sincronizar: sin señal no se pierde nada.
// El 1RM de cada serie lo calcula e1rm (core) antes de guardarse.
// El descanso guarda la HORA en que termina (no un contador), así
// sigue siendo exacto aunque bloquees el teléfono entre series.
// ============================================================
import { useEffect, useState } from "react";
import { create } from "zustand";
import { e1rm } from "@chuleton/core";
import { uuidv4 } from "../../lib/uuid";
import { refreshPending, syncNow, workoutQueue } from "./sync";
import type { SetInput } from "./training-helpers";

export interface DoneSet extends SetInput {
  id: string;
  setNumber: number;
}

interface LiveState {
  workoutId: string | null;
  sessionId: string | null;
  userId: string | null;
  startedAt: number | null; // ms
  exerciseIndex: number;
  done: Record<string, DoneSet[]>; // por session_exercises.id
  restEndsAt: number | null; // ms
  start: (p: { userId: string; sessionId: string; now?: number }) => Promise<void>;
  logSet: (p: { sessionExerciseId: string; exerciseId: string; input: SetInput; restSec: number | null; now?: number }) => Promise<void>;
  nextExercise: () => void;
  skipRest: () => void;
  finish: (p: { sessionRpe: number | null; now?: number }) => Promise<void>;
}

const EMPTY = { workoutId: null, sessionId: null, userId: null, startedAt: null, exerciseIndex: 0, done: {}, restEndsAt: null };

export const useLiveSession = create<LiveState>((set, get) => ({
  ...EMPTY,

  /** Empieza la sesión (si ya estaba en curso la misma, la retoma). */
  start: async ({ userId, sessionId, now = Date.now() }) => {
    if (get().sessionId === sessionId && get().workoutId) return;
    const workoutId = uuidv4(); // id del teléfono: el upsert no duplica
    set({ ...EMPTY, workoutId, sessionId, userId, startedAt: now });
    await workoutQueue.saveWorkout({ id: workoutId, user_id: userId, session_id: sessionId, started_at: new Date(now).toISOString() });
    void syncNow();
  },

  logSet: async ({ sessionExerciseId, exerciseId, input, restSec, now = Date.now() }) => {
    const { workoutId, userId, done } = get();
    if (!workoutId || !userId) throw new Error("No hay una sesión en curso");
    const prev = done[sessionExerciseId] ?? [];
    const row: DoneSet = { ...input, id: uuidv4(), setNumber: prev.length + 1 };
    // 1RM solo con peso y repeticiones (peso corporal = sin 1RM)
    const e1rmKg = input.weightKg && input.reps ? e1rm(input.weightKg, input.reps) : null;
    await workoutQueue.addSet({
      id: row.id, workout_id: workoutId, user_id: userId, exercise_id: exerciseId, set_number: row.setNumber,
      weight_kg: input.weightKg, reps: input.reps, rpe: input.rpe, e1rm_kg: e1rmKg,
    });
    set({ done: { ...done, [sessionExerciseId]: [...prev, row] }, restEndsAt: restSec ? now + restSec * 1000 : null });
    await refreshPending();
    void syncNow();
  },

  nextExercise: () => set((s) => ({ exerciseIndex: s.exerciseIndex + 1, restEndsAt: null })),
  skipRest: () => set({ restEndsAt: null }),

  /** Termina: guarda ended_at y RPE de la sesión, sincroniza y limpia el estado. */
  finish: async ({ sessionRpe, now = Date.now() }) => {
    const { workoutId, userId, sessionId, startedAt } = get();
    if (!workoutId || !userId || !startedAt) return;
    await workoutQueue.saveWorkout({
      id: workoutId, user_id: userId, session_id: sessionId, started_at: new Date(startedAt).toISOString(),
      ended_at: new Date(now).toISOString(), session_rpe: sessionRpe,
    });
    set({ ...EMPTY });
    await refreshPending();
    void syncNow();
  },
}));

/** Reloj que se actualiza cada segundo (tiempo de sesión y descanso). */
export function useNow(intervalMs = 1000): number {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}
