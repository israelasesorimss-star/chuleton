// ============================================================
// health-android.ts — Lectura de Health Connect (solo Android).
// Librería: react-native-health-connect 5.2.0 (aprobada, D-40; la 6.x
// exige React Native 0.89). Galaxy Watch → Samsung Health → Health Connect.
// Registros usados (confirmados en la librería): Steps, SleepSession,
// RestingHeartRate, HeartRateVariabilityRmssd, Vo2Max, Weight.
// Permisos (docs oficiales de Android, declarados en app.json):
//   android.permission.health.READ_STEPS, READ_SLEEP, READ_RESTING_HEART_RATE,
//   READ_HEART_RATE_VARIABILITY, READ_VO2_MAX, READ_WEIGHT.
// ============================================================
import {
  SdkAvailabilityStatus,
  SleepStageType,
  aggregateRecord,
  getSdkStatus,
  initialize,
  openHealthConnectSettings,
  readRecords,
  requestPermission,
} from "react-native-health-connect";
import type { Interval, RawHealth, Sample } from "./health-map";
import { localMidnight } from "./health-map";
import type { HealthSource } from "./health-source";

const RECORDS = ["Steps", "SleepSession", "RestingHeartRate", "HeartRateVariabilityRmssd", "Vo2Max", "Weight"] as const;

// Etapas que cuentan como dormido (despierto / fuera de cama / desconocido no)
const ASLEEP = new Set<number>([SleepStageType.SLEEPING, SleepStageType.LIGHT, SleepStageType.DEEP, SleepStageType.REM]);

let ready = false;
async function ensureInit(): Promise<boolean> {
  if (!ready) ready = await initialize();
  return ready;
}

/** Lee todas las páginas de un tipo de registro en el rango. */
async function readAll<T extends (typeof RECORDS)[number]>(type: T, startTime: string, endTime: string) {
  const out = [];
  let pageToken: string | undefined;
  do {
    const res = await readRecords(type, { timeRangeFilter: { operator: "between", startTime, endTime }, pageToken });
    out.push(...res.records);
    pageToken = res.pageToken || undefined;
  } while (pageToken);
  return out;
}

export const healthConnectSource: HealthSource = {
  source: "health_connect",
  label: "Health Connect",

  async availability() {
    const status = await getSdkStatus();
    if (status === SdkAvailabilityStatus.SDK_AVAILABLE) return "available";
    return "not_installed"; // falta instalar o actualizar Health Connect
  },

  async requestAccess() {
    if (!(await ensureInit())) return false;
    const granted = await requestPermission(RECORDS.map((recordType) => ({ accessType: "read" as const, recordType })));
    return granted.length > 0;
  },

  async read(start, end, days) {
    if (!(await ensureInit())) throw new Error("Health Connect no disponible");
    const startTime = start.toISOString();
    const endTime = end.toISOString();

    // Pasos: total por día con aggregate (Health Connect quita duplicados entre apps)
    const stepsByDay: Record<string, number> = {};
    for (const day of days) {
      const from = localMidnight(day);
      const to = new Date(from); to.setDate(to.getDate() + 1);
      const res = await aggregateRecord({ recordType: "Steps", timeRangeFilter: { operator: "between", startTime: from.toISOString(), endTime: to.toISOString() } });
      if (typeof res.COUNT_TOTAL === "number") stepsByDay[day] = res.COUNT_TOTAL;
    }

    // Sueño: con etapas → solo las de dormido; sin etapas → la sesión completa
    const sessions = await readAll("SleepSession", startTime, endTime);
    const sleep: Interval[] = sessions.flatMap((s) =>
      s.stages && s.stages.length > 0
        ? s.stages.filter((st) => ASLEEP.has(st.stage)).map((st) => ({ start: new Date(st.startTime), end: new Date(st.endTime) }))
        : [{ start: new Date(s.startTime), end: new Date(s.endTime) }],
    );

    const [rhr, hrv, vo2, kg] = await Promise.all([
      readAll("RestingHeartRate", startTime, endTime),
      readAll("HeartRateVariabilityRmssd", startTime, endTime),
      readAll("Vo2Max", startTime, endTime),
      readAll("Weight", startTime, endTime),
    ]);
    const at = (r: { time: string }) => new Date(r.time);
    const restingHr: Sample[] = rhr.map((r) => ({ at: at(r), value: r.beatsPerMinute }));
    const hrvS: Sample[] = hrv.map((r) => ({ at: at(r), value: r.heartRateVariabilityMillis }));
    const vo2S: Sample[] = vo2.map((r) => ({ at: at(r), value: r.vo2MillilitersPerMinuteKilogram }));
    const kgS: Sample[] = kg.map((r) => ({ at: at(r), value: r.weight.inKilograms }));

    return { stepsByDay, sleep, restingHr, hrv: hrvS, vo2max: vo2S, weightKg: kgS };
  },

  openSettings() {
    openHealthConnectSettings();
  },
};
