// Ruta /registrar-medida — peso, cintura y % de grasa de hoy (se abre desde Progreso).
import { isNetworkError } from "../src/lib/network";
import { ScreenState } from "../src/components/ScreenState";
import { useProgress } from "../src/features/progreso/use-progress";
import { MeasurementScreen } from "../src/features/progreso/MeasurementScreen";

export default function RegistrarMedidaRoute() {
  const progress = useProgress(); // de aquí sale la zona horaria para la fecha de hoy
  if (progress.isPending) return <ScreenState kind="loading" />;
  if (progress.isError) return <ScreenState kind={isNetworkError(progress.error) ? "offline" : "error"} onRetry={() => progress.refetch()} />;
  return <MeasurementScreen timeZone={progress.data.timeZone} />;
}
