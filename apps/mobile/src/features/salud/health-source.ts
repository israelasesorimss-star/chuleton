// ============================================================
// health-source.ts — Interfaz común para leer salud del teléfono.
// - iPhone: HealthKit (@kingstinct/react-native-healthkit)
// - Android: Health Connect (react-native-health-connect); los datos del
//   Galaxy Watch llegan ahí vía Samsung Health.
// Cada adaptador se carga con require() SOLO en su plataforma, para que
// el módulo nativo de la otra nunca se inicialice.
// SOLO LECTURA: la app nunca escribe en Salud / Health Connect.
// ============================================================
import { Platform } from "react-native";
import type { RawHealth } from "./health-map";

/** available = se puede pedir permiso; not_installed = Android sin Health Connect (o desactualizado); unsupported = no hay (iPad, web). */
export type Availability = "available" | "not_installed" | "unsupported";

export interface HealthSource {
  /** Valor de source_t que se guarda en la base. */
  source: "health_kit" | "health_connect";
  /** Nombre que ve el usuario. */
  label: string;
  availability(): Promise<Availability>;
  /** Muestra el diálogo de permisos del sistema. true = el usuario dio al menos uno (en iPhone no se puede saber: true si se mostró). */
  requestAccess(): Promise<boolean>;
  /** Lee entre `start` y `end`; `days` son los "AAAA-MM-DD" del rango (zona del teléfono). */
  read(start: Date, end: Date, days: string[]): Promise<RawHealth>;
  /** Abre la configuración donde el usuario puede quitar permisos (si la plataforma lo permite). */
  openSettings?(): void;
}

export function getHealthSource(): HealthSource | null {
  if (Platform.OS === "ios") return (require("./health-ios") as typeof import("./health-ios")).healthKitSource;
  if (Platform.OS === "android") return (require("./health-android") as typeof import("./health-android")).healthConnectSource;
  return null;
}
