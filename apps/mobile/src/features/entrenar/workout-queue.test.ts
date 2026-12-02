// ============================================================
// Pruebas de la cola sin conexión. Criterio de aceptación de la Etapa 4:
// "sesión completa offline → online sin duplicados".
// Un servidor FALSO guarda filas por id (como un upsert real) y puede
// simular que no hay red o que se pierde la respuesta.
// ============================================================
import { describe, expect, it } from "vitest";
import { e1rm } from "@chuleton/core";
import { createWorkoutQueue, QUEUE_KEY, type KeyValueStore, type SetRow, type WorkoutRow } from "./workout-queue";
import { uuidv4 } from "../../lib/uuid";

function memoryStore(): KeyValueStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: async (k) => data.get(k) ?? null,
    setItem: async (k, v) => { data.set(k, v); },
    removeItem: async (k) => { data.delete(k); },
  };
}

/** Servidor falso: tablas indexadas por id (upsert real) + interruptor de red. */
function fakeServer() {
  const workouts = new Map<string, WorkoutRow>();
  const sets = new Map<string, SetRow>();
  const state = { online: true, loseNextSetResponse: false };
  const offlineError = { name: "TypeError", message: "Network request failed" };
  return {
    workouts, sets, state,
    uploader: {
      upsertWorkout: async (row: WorkoutRow) => {
        if (!state.online) return { error: offlineError };
        workouts.set(row.id, { ...workouts.get(row.id), ...row });
        return { error: null };
      },
      upsertSets: async (rows: SetRow[]) => {
        if (!state.online) return { error: offlineError };
        for (const r of rows) sets.set(r.id, r);
        // Simula: el servidor guardó, pero la respuesta no llegó al teléfono
        if (state.loseNextSetResponse) { state.loseNextSetResponse = false; return { error: offlineError }; }
        return { error: null };
      },
    },
  };
}

const USER = "00000000-0000-0000-0000-00000000000a";
const newWorkout = (): WorkoutRow => ({ id: uuidv4(), user_id: USER, session_id: null, started_at: "2026-12-02T12:00:00Z" });
const newSet = (workout_id: string, n: number, kg: number, reps: number): SetRow => ({
  id: uuidv4(), workout_id, user_id: USER, exercise_id: "ex-press", set_number: n, weight_kg: kg, reps, rpe: 8, e1rm_kg: e1rm(kg, reps),
});

describe("uuidv4", () => {
  it("formato v4 y sin repetirse", () => {
    const ids = new Set(Array.from({ length: 2000 }, uuidv4));
    expect(ids.size).toBe(2000);
    for (const id of [...ids].slice(0, 20)) expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });
});

describe("cola de entrenamientos sin conexión", () => {
  it("sesión completa SIN conexión → al volver la señal se sube sin duplicados", async () => {
    const store = memoryStore();
    const server = fakeServer();
    const q = createWorkoutQueue(store);
    server.state.online = false;

    const w = newWorkout();
    await q.saveWorkout(w);
    const s1 = newSet(w.id, 1, 26, 10);
    const s2 = newSet(w.id, 2, 28, 9);
    await q.addSet(s1);
    expect((await q.sync(server.uploader)).status).toBe("offline"); // intento en el gimnasio sin señal
    await q.addSet(s2);
    await q.saveWorkout({ ...w, ended_at: "2026-12-02T13:00:00Z", session_rpe: 8 });
    expect((await q.sync(server.uploader)).status).toBe("offline");
    expect(server.sets.size).toBe(0);

    server.state.online = true;
    const r = await q.sync(server.uploader);
    expect(r).toEqual({ synced: 2, pendingSets: 0, status: "ok" });
    expect(server.workouts.size).toBe(1);
    expect(server.workouts.get(w.id)?.ended_at).toBe("2026-12-02T13:00:00Z");
    expect(server.sets.size).toBe(2);
    expect(store.data.has(QUEUE_KEY)).toBe(false); // cola vacía

    // Sincronizar otra vez no duplica nada
    await q.sync(server.uploader);
    expect(server.sets.size).toBe(2);
  });

  it("si se pierde la respuesta del servidor, el reintento NO duplica (upsert por id)", async () => {
    const server = fakeServer();
    const q = createWorkoutQueue(memoryStore());
    const w = { ...newWorkout(), ended_at: "2026-12-02T13:00:00Z" };
    await q.saveWorkout(w);
    await q.addSet(newSet(w.id, 1, 28, 9));
    server.state.loseNextSetResponse = true;
    expect((await q.sync(server.uploader)).status).toBe("offline"); // el teléfono cree que falló
    expect((await q.sync(server.uploader)).status).toBe("ok"); // reintenta
    expect(server.sets.size).toBe(1); // sigue habiendo UNA serie
  });

  it("corregir una serie (mismo id) la reemplaza, no agrega otra", async () => {
    const server = fakeServer();
    const q = createWorkoutQueue(memoryStore());
    const w = newWorkout();
    await q.saveWorkout(w);
    const s = newSet(w.id, 1, 28, 9);
    await q.addSet(s);
    await q.addSet({ ...s, reps: 10, e1rm_kg: e1rm(28, 10) });
    const pending = await q.pending();
    expect(pending[w.id].sets).toHaveLength(1);
    expect(pending[w.id].sets[0].reps).toBe(10);
  });

  it("e1rm guardado = el de core", async () => {
    const server = fakeServer();
    const q = createWorkoutQueue(memoryStore());
    const w = { ...newWorkout(), ended_at: "2026-12-02T13:00:00Z" };
    await q.saveWorkout(w);
    await q.addSet(newSet(w.id, 1, 28, 9));
    await q.sync(server.uploader);
    expect([...server.sets.values()][0].e1rm_kg).toBe(e1rm(28, 9));
  });

  it("sesión en curso: lo subido sale de la cola pero la sesión se queda hasta terminar", async () => {
    const server = fakeServer();
    const q = createWorkoutQueue(memoryStore());
    const w = newWorkout();
    await q.saveWorkout(w);
    await q.addSet(newSet(w.id, 1, 26, 10));
    expect(await q.sync(server.uploader)).toEqual({ synced: 1, pendingSets: 0, status: "ok" });
    expect(Object.keys(await q.pending())).toEqual([w.id]); // sigue (falta ended_at)
  });

  it("registrar mientras se sincroniza no pierde la serie (operaciones en fila)", async () => {
    const server = fakeServer();
    const q = createWorkoutQueue(memoryStore());
    const w = newWorkout();
    await q.saveWorkout(w);
    const syncing = q.sync(server.uploader);
    const adding = q.addSet(newSet(w.id, 1, 28, 9));
    await Promise.all([syncing, adding]);
    const after = await q.pending();
    expect(after[w.id].sets.length + server.sets.size).toBe(1);
  });

  it("error que no es de red (ej. permiso) se reporta como error y conserva los datos", async () => {
    const q = createWorkoutQueue(memoryStore());
    const w = newWorkout();
    await q.saveWorkout(w);
    await q.addSet(newSet(w.id, 1, 28, 9));
    const r = await q.sync({
      upsertWorkout: async () => ({ error: { code: "42501", message: "permission denied" } }),
      upsertSets: async () => ({ error: null }),
    });
    expect(r.status).toBe("error");
    expect((await q.pending())[w.id].sets).toHaveLength(1);
  });
});
