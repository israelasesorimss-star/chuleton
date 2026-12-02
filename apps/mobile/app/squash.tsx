// Ruta /squash — registrar un partido (con chequeo de síntomas antes de guardar).
import { isNetworkError } from "../src/lib/network";
import { ScreenState } from "../src/components/ScreenState";
import { useWeek } from "../src/features/entrenar/use-week";
import { SquashScreen } from "../src/features/entrenar/SquashScreen";

export default function SquashRoute() {
  const week = useWeek();
  if (week.isPending) return <ScreenState kind="loading" />;
  if (week.isError) return <ScreenState kind={isNetworkError(week.error) ? "offline" : "error"} onRetry={() => week.refetch()} />;
  return <SquashScreen week={week.data} />;
}
