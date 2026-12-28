// ============================================================
// health-ios.ts — Lectura de HealthKit (solo iPhone).
// Librería: @kingstinct/react-native-healthkit 16.2.0 (aprobada, D-40).
// Tipos usados (confirmados en la librería):
//   HKQuantityTypeIdentifierStepCount (count), RestingHeartRate (count/min),
//   HeartRateVariabilitySDNN (ms), VO2Max (ml/(kg*min)), BodyMass (kg),
//   HKCategoryTypeIdentifierSleepAnalysis (valores asleep*).
// HealthKit NO dice si el usuario negó la lectura: si negó, las consultas
// simplemente regresan vacías (y la app sigue igual).
// ============================================================
import {
  CategoryValueSleepAnalysis,
  isHealthDataAvailableAsync,
  queryCategorySamples,
  queryQuantitySamples,
  queryStatisticsForQuantity,
  requestAuthorization,
} from "@kingstinct/react-native-healthkit";
import type { Interval, RawHealth, Sample } from "./health-map";
import { localMidnight } from "./health-map";
import type { HealthSource } from "./health-source";

const READ = [
  "HKQuantityTypeIdentifierStepCount",
  "HKCategoryTypeIdentifierSleepAnalysis",
  "HKQuantityTypeIdentifierRestingHeartRate",
  "HKQuantityTypeIdentifierHeartRateVariabilitySDNN",
  "HKQuantityTypeIdentifierVO2Max",
  "HKQuantityTypeIdentifierBodyMass",
] as const;

// Etapas que cuentan como dormido (inBed y awake no cuentan)
const ASLEEP = new Set<number>([
  CategoryValueSleepAnalysis.asleepUnspecified,
  CategoryValueSleepAnalysis.asleepCore,
  CategoryValueSleepAnalysis.asleepDeep,
  CategoryValueSleepAnalysis.asleepREM,
]);

function addOneDay(d: Date): Date {
  const n = new Date(d);
  n.setDate(n.getDate() + 1);
  return n;
}

export const healthKitSource: HealthSource = {
  source: "health_kit",
  label: "Salud (Apple)",

  async availability() {
    return (await isHealthDataAvailableAsync()) ? "available" : "unsupported";
  },

  async requestAccess() {
    // Solo lectura: toShare vacío (no pedimos escribir)
    return requestAuthorization({ toRead: READ });
  },

  async read(start, end, days) {
    const filter = { date: { startDate: start, endDate: end } };

    // Pasos: suma por día con estadísticas (HealthKit quita duplicados iPhone/Watch)
    const stepsByDay: Record<string, number> = {};
    for (const day of days) {
      const from = localMidnight(day);
      const res = await queryStatisticsForQuantity("HKQuantityTypeIdentifierStepCount", ["cumulativeSum"], {
        filter: { date: { startDate: from, endDate: addOneDay(from) } }, unit: "count",
      });
      if (res.sumQuantity) stepsByDay[day] = res.sumQuantity.quantity;
    }

    const sleepSamples = await queryCategorySamples("HKCategoryTypeIdentifierSleepAnalysis", { limit: 0, filter });
    const sleep: Interval[] = sleepSamples
      .filter((s) => ASLEEP.has(Number(s.value)))
      .map((s) => ({ start: s.startDate, end: s.endDate }));

    const toSamples = (list: readonly { startDate: Date; quantity: number }[]): Sample[] =>
      list.map((s) => ({ at: s.startDate, value: s.quantity }));

    const [rhr, hrv, vo2, kg] = await Promise.all([
      queryQuantitySamples("HKQuantityTypeIdentifierRestingHeartRate", { limit: 0, filter, unit: "count/min" }),
      queryQuantitySamples("HKQuantityTypeIdentifierHeartRateVariabilitySDNN", { limit: 0, filter, unit: "ms" }),
      queryQuantitySamples("HKQuantityTypeIdentifierVO2Max", { limit: 0, filter, unit: "ml/(kg*min)" }),
      queryQuantitySamples("HKQuantityTypeIdentifierBodyMass", { limit: 0, filter, unit: "kg" }),
    ]);

    return { stepsByDay, sleep, restingHr: toSamples(rhr), hrv: toSamples(hrv), vo2max: toSamples(vo2), weightKg: toSamples(kg) };
  },
};
