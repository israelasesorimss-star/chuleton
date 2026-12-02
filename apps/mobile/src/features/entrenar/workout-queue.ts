// ============================================================
// workout-queue.ts — Cola de entrenamientos SIN CONEXIÓN (Etapa 4)
// ------------------------------------------------------------
// Flujo: cada cambio (empezar sesión, registrar serie, terminar) se
// guarda PRIMERO en el teléfono y luego se intenta subir.
//   - Sin señal en el gimnasio → todo queda en la cola, nada se pierde.
//   - Al volver la señal → sync() sube lo pendiente.
// Sin duplicados: los ids se generan en el teléfono (uuid.ts) y el
// servidor hace UPSERT por id; repetir un envío solo actualiza la fila.
//
// El almacenamiento se INYECTA (en la app: expo-secure-store, cifrado;
// en pruebas: memoria). Las operaciones se encadenan una tras otra para
// que registrar una serie mientras se sincroniza no pierda datos.
// ============================================================
import type { TablesInsert } from "../../lib/database.types";
import { isNetworkError } from "../../lib/network";

// Filas tal cual las acepta la base (tipos GENERADOS), con id obligatorio
export type WorkoutRow = TablesInsert<"workout_logs"> & { id: string };
export type SetRow = TablesInsert<"set_logs"> & { id: string };

export interface PendingWorkout {
  workout: WorkoutRow;
  sets: SetRow[];
}
type QueueState = Record<string, PendingWorkout>;

export interface KeyValueStore {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

/** Cómo se sube a Supabase (inyectable para probar sin red). */
export interface WorkoutUploader {
  upsertWorkout(row: WorkoutRow): Promise<{ error: unknown }>;
  upsertSets(rows: SetRow[]): Promise<{ error: unknown }>;
}

export type SyncResult = { synced: number; pendingSets: number; status: "ok" | "offline" | "error" };

// Versión en la llave: si cambia el formato, no se mezclan datos viejos
export const QUEUE_KEY = "chuleton.pending_workouts.v1";

export function createWorkoutQueue(store: KeyValueStore) {
  // Cadena de operaciones: cada una espera a la anterior (evita carreras)
  let chain: Promise<unknown> = Promise.resolve();
  const serial = <T>(op: () => Promise<T>): Promise<T> => {
    const next = chain.then(op, op);
    chain = next.catch(() => undefined);
    return next;
  };

  async function read(): Promise<QueueState> {
    const raw = await store.getItem(QUEUE_KEY);
    if (!raw) return {};
    try {
      return JSON.parse(raw) as QueueState;
    } catch {
      return {}; // dato corrupto: mejor empezar limpio que trabar la app
    }
  }
  async function write(state: QueueState): Promise<void> {
    if (Object.keys(state).length === 0) await store.removeItem(QUEUE_KEY);
    else await store.setItem(QUEUE_KEY, JSON.stringify(state));
  }

  return {
    /** Guarda o actualiza la sesión (al empezar y al terminar con ended_at). */
    saveWorkout: (workout: WorkoutRow) =>
      serial(async () => {
        const s = await read();
        s[workout.id] = { workout: { ...s[workout.id]?.workout, ...workout }, sets: s[workout.id]?.sets ?? [] };
        await write(s);
      }),

    /** Guarda una serie (si ya existía con ese id, la reemplaza: corregir no duplica). */
    addSet: (set: SetRow) =>
      serial(async () => {
        const s = await read();
        const entry = s[set.workout_id];
        if (!entry) throw new Error("La sesión de esta serie no está en la cola");
        entry.sets = [...entry.sets.filter((x) => x.id !== set.id), set];
        await write(s);
      }),

    /** Todo lo pendiente (para mostrar "N series por sincronizar"). */
    pending: () => serial(read),

    /**
     * Sube lo pendiente: primero la sesión, luego sus series (las series
     * dependen de la sesión por llave foránea). Lo que sube se quita de la
     * cola; una sesión terminada y sin series pendientes se quita completa.
     * Sin red: se detiene y deja todo para el siguiente intento.
     */
    sync: (uploader: WorkoutUploader): Promise<SyncResult> =>
      serial(async () => {
        const s = await read();
        let synced = 0;
        let status: SyncResult["status"] = "ok";

        for (const [id, entry] of Object.entries(s)) {
          const w = await uploader.upsertWorkout(entry.workout);
          if (w.error) { status = isNetworkError(w.error) ? "offline" : "error"; break; }
          if (entry.sets.length) {
            const r = await uploader.upsertSets(entry.sets);
            if (r.error) { status = isNetworkError(r.error) ? "offline" : "error"; break; }
            synced += entry.sets.length;
            entry.sets = [];
          }
          if (entry.workout.ended_at) delete s[id]; // terminada y subida: fuera de la cola
        }
        await write(s);
        const pendingSets = Object.values(s).reduce((n, e) => n + e.sets.length, 0);
        return { synced, pendingSets, status };
      }),
  };
}

export type WorkoutQueue = ReturnType<typeof createWorkoutQueue>;
