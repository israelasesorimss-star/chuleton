// ============================================================
// health-sync.ts — Sincroniza los últimos 7 días del teléfono a la base.
// - Solo corre si el usuario activó la conexión (pantalla /salud).
// - Al abrir la app y al volver a ella, máximo una vez cada 15 min
//   (o cuando el usuario toca "Sincronizar ahora").
// - Una sola llamada: sync_health (migración 0011), que respeta RLS y
//   el consentimiento `datos_salud`.
// - NUNCA se registran valores de salud en logs (CLAUDE.md §5.1).
// Segundo plano: fase 2 (D-40).
// ============================================================
import { useEffect } from "react";
import { AppState } from "react-native";
import * as SecureStore from "expo-secure-store";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "../../lib/supabase";
import { isNetworkError } from "../../lib/network";
import { useSessionValue } from "../auth/use-session";
import { todayKey } from "../hoy/use-today";
import { progressKey } from "../progreso/use-progress";
import { buildDays, deviceTimeZone, lastDays, localMidnight } from "./health-map";
import { getHealthSource } from "./health-source";

export const HEALTH_ENABLED_KEY = "chuleton.health_enabled";
export const HEALTH_LAST_SYNC_KEY = "chuleton.health_last_sync";
export const SYNC_DAYS = 7;
export const MIN_INTERVAL_MS = 15 * 60 * 1000;

export type SyncResult =
  | { status: "ok"; days: number }      // days = días con algún dato
  | { status: "skipped" }               // desactivado o se sincronizó hace poco
  | { status: "unsupported" }           // sin HealthKit / Health Connect
  | { status: "no_consent" }            // falta el consentimiento de datos de salud
  | { status: "offline" }
  | { status: "error" };

export async function isHealthEnabled(): Promise<boolean> {
  return (await SecureStore.getItemAsync(HEALTH_ENABLED_KEY).catch(() => null)) === "1";
}
export async function setHealthEnabled(on: boolean): Promise<void> {
  if (on) await SecureStore.setItemAsync(HEALTH_ENABLED_KEY, "1");
  else await SecureStore.deleteItemAsync(HEALTH_ENABLED_KEY);
}
export async function lastHealthSync(): Promise<Date | null> {
  const v = await SecureStore.getItemAsync(HEALTH_LAST_SYNC_KEY).catch(() => null);
  const d = v ? new Date(v) : null;
  return d && !Number.isNaN(d.getTime()) ? d : null;
}

let running: Promise<SyncResult> | null = null; // evita dos sincronizaciones a la vez

export function syncHealth({ force = false, now = new Date() }: { force?: boolean; now?: Date } = {}): Promise<SyncResult> {
  if (!running) running = doSync(force, now).finally(() => { running = null; });
  return running;
}

async function doSync(force: boolean, now: Date): Promise<SyncResult> {
  const source = getHealthSource();
  if (!source) return { status: "unsupported" };
  if (!(await isHealthEnabled())) return { status: "skipped" };
  const last = await lastHealthSync();
  if (!force && last && now.getTime() - last.getTime() < MIN_INTERVAL_MS) return { status: "skipped" };

  try {
    if ((await source.availability()) !== "available") return { status: "unsupported" };
    const tz = deviceTimeZone();
    const days = lastDays(SYNC_DAYS, tz, now);
    const raw = await source.read(localMidnight(days[0]), now, days);
    const rows = buildDays(raw, days, tz);
    if (rows.length > 0) {
      const { error } = await supabase.rpc("sync_health", { p_source: source.source, p_days: rows });
      if (error) throw error;
    }
    await SecureStore.setItemAsync(HEALTH_LAST_SYNC_KEY, now.toISOString()).catch(() => undefined);
    return { status: "ok", days: rows.length };
  } catch (e) {
    if (isNetworkError(e)) return { status: "offline" };
    const msg = (e as { message?: unknown })?.message;
    if (typeof msg === "string" && msg.includes("consentimiento")) return { status: "no_consent" };
    console.warn("health-sync: no se pudo sincronizar"); // sin datos de salud
    return { status: "error" };
  }
}

/** Montado en las pestañas: sincroniza al abrir y al volver a la app, y refresca Hoy y Progreso. */
export function useHealthAutoSync() {
  const userId = useSessionValue()?.user.id;
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!userId) return;
    const run = () => syncHealth().then((r) => {
      if (r.status === "ok" && r.days > 0) {
        void queryClient.invalidateQueries({ queryKey: todayKey(userId) });
        void queryClient.invalidateQueries({ queryKey: progressKey(userId) });
      }
    });
    void run();
    const sub = AppState.addEventListener("change", (s) => { if (s === "active") void run(); });
    return () => sub.remove();
  }, [userId, queryClient]);
}
