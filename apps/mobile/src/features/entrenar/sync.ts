// ============================================================
// sync.ts — La cola de entrenamientos conectada al teléfono y a Supabase
// ------------------------------------------------------------
// - Almacenamiento: expo-secure-store (cifrado; ya aprobado). La cola
//   pesa pocos KB (una serie ≈ 200 bytes).
// - Subida: upsert por id en workout_logs y set_logs (sin duplicados).
// - Estado visible: "N series por sincronizar" (Zustand).
// - Reintento automático cuando la app vuelve a primer plano.
// ============================================================
import { useEffect } from "react";
import { AppState } from "react-native";
import * as SecureStore from "expo-secure-store";
import { create } from "zustand";
import { supabase } from "../../lib/supabase";
import { queryClient } from "../../lib/query-client";
import { createWorkoutQueue, type SyncResult, type WorkoutUploader } from "./workout-queue";

export const workoutQueue = createWorkoutQueue({
  getItem: (k) => SecureStore.getItemAsync(k),
  setItem: (k, v) => SecureStore.setItemAsync(k, v),
  removeItem: (k) => SecureStore.deleteItemAsync(k),
});

const uploader: WorkoutUploader = {
  upsertWorkout: async (row) => ({ error: (await supabase.from("workout_logs").upsert(row)).error }),
  upsertSets: async (rows) => ({ error: (await supabase.from("set_logs").upsert(rows)).error }),
};

interface SyncState {
  pendingSets: number;
  status: SyncResult["status"] | "idle" | "syncing";
  set: (s: Partial<Pick<SyncState, "pendingSets" | "status">>) => void;
}
const useSyncStore = create<SyncState>((set) => ({ pendingSets: 0, status: "idle", set: (s) => set(s) }));
export const usePendingSets = () => useSyncStore((s) => s.pendingSets);
export const useSyncStatus = () => useSyncStore((s) => s.status);

/** Recuenta lo pendiente sin intentar subir (al abrir la app o tras registrar una serie). */
export async function refreshPending(): Promise<void> {
  const pending = await workoutQueue.pending();
  useSyncStore.getState().set({ pendingSets: Object.values(pending).reduce((n, e) => n + e.sets.length, 0) });
}

/** Intenta subir lo pendiente. Nunca lanza: el resultado queda en el estado visible. */
export async function syncNow(): Promise<SyncResult> {
  useSyncStore.getState().set({ status: "syncing" });
  try {
    const r = await workoutQueue.sync(uploader);
    useSyncStore.getState().set({ pendingSets: r.pendingSets, status: r.status });
    // Lo subido ya cuenta para la carga sugerida de la próxima sesión
    if (r.synced > 0) await queryClient.invalidateQueries({ queryKey: ["training-history"] });
    return r;
  } catch {
    useSyncStore.getState().set({ status: "error" });
    return { synced: 0, pendingSets: useSyncStore.getState().pendingSets, status: "error" };
  }
}

/** Montar una vez (pantalla Entrenar): sincroniza al abrir y al volver a primer plano. */
export function useAutoSync() {
  useEffect(() => {
    void refreshPending().then(syncNow);
    const sub = AppState.addEventListener("change", (s) => { if (s === "active") void syncNow(); });
    return () => sub.remove();
  }, []);
}
