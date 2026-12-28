// ============================================================
// Ruta /sesion/[id] — sesión en vivo de una sesión del programa.
// Toma la sesión de los datos de la semana (ya en caché si vienes de
// Entrenar, así sirve aunque se vaya la señal a la mitad).
// ============================================================
import { useLocalSearchParams } from "expo-router";
import { isNetworkError } from "../../src/lib/network";
import { ScreenState } from "../../src/components/ScreenState";
import { useTrainingHistory, useWeek } from "../../src/features/entrenar/use-week";
import { LiveSessionScreen } from "../../src/features/entrenar/LiveSessionScreen";
import { PremiumGate } from "../../src/features/suscripcion/PremiumGate";

// Premium (D-41): sin suscripción se muestra PremiumGate en lugar de la pantalla
export default function SesionRoute() {
  return (
    <PremiumGate feature="Entrenar">
      <SesionScreen />
    </PremiumGate>
  );
}

function SesionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const week = useWeek();
  const session = week.data?.sessions.find((s) => s.id === id);
  const history = useTrainingHistory(session?.exercises.map((e) => e.exerciseId) ?? []);

  if (week.isPending) return <ScreenState kind="loading" />;
  if (week.isError) return <ScreenState kind={isNetworkError(week.error) ? "offline" : "error"} onRetry={() => week.refetch()} />;
  if (!session) return <ScreenState kind="empty" message="No encontramos esta sesión en tu programa." />;
  // Sin historial (o sin señal para traerlo) la sesión funciona igual: solo no hay carga sugerida
  if (history.isPending && history.fetchStatus === "fetching") return <ScreenState kind="loading" />;
  return <LiveSessionScreen session={session} userId={week.data!.userId} history={history.data ?? new Map()} />;
}
