// ============================================================
// Raíz de la navegación: proveedor de datos (React Query) + guard.
// ------------------------------------------------------------
// El guard decide qué pantallas EXISTEN según el estado:
//   sin sesión                    → solo /acceso
//   con sesión, perfil incompleto → /onboarding y /paywall (+ /perfil para poder salir)
//   con sesión, perfil completo   → pestañas, /registrar-comida, /sesion/[id], /squash, /registrar-medida, /producto/[id], /kit/[id], /ejercicio-3d/[modelo] (+ /perfil, /licencias, /salud, /suscripcion, /borrar-cuenta)
// Usa Stack.Protected de Expo Router: si el usuario está en una
// pantalla que deja de estar permitida, lo redirige solo.
// ============================================================
import { useEffect } from "react";
import { Stack, usePathname } from "expo-router";
import { QueryClientProvider } from "@tanstack/react-query";
import { useTheme } from "../src/theme";
import { queryClient } from "../src/lib/query-client";
import { isNetworkError } from "../src/lib/network";
import { ScreenState } from "../src/components/ScreenState";
import { useAuthListener, useSessionReady, useSessionValue } from "../src/features/auth/use-session";
import { useProfileStatus } from "../src/features/auth/use-profile-status";
import { initTelemetry, trackScreen, wrapRoot } from "../src/lib/telemetry";

// Errores y uso SIN datos de salud (D-42). Sin llaves en .env no manda nada.
initTelemetry();

function RootLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <RootNavigator />
    </QueryClientProvider>
  );
}

export default wrapRoot(RootLayout);

function RootNavigator() {
  const { color } = useTheme();
  const pathname = usePathname();
  useEffect(() => { trackScreen(pathname); }, [pathname]); // pantalla vista, sin ids
  useAuthListener(); // escucha login / logout durante toda la vida de la app
  const ready = useSessionReady();
  const session = useSessionValue();
  const profile = useProfileStatus(session?.user.id);

  // 1) Leyendo la sesión guardada o consultando el perfil → cargando
  if (!ready || (session && profile.isPending)) return <ScreenState kind="loading" />;

  // 2) No pudimos saber si el perfil está completo → sin conexión o error, con reintento
  if (session && profile.isError) {
    return (
      <ScreenState
        kind={isNetworkError(profile.error) ? "offline" : "error"}
        message={isNetworkError(profile.error) ? undefined : "No pudimos cargar tu perfil. Intenta de nuevo."}
        onRetry={() => profile.refetch()}
      />
    );
  }

  const signedIn = !!session;
  const complete = profile.data?.complete === true;

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.bg } }}>
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="acceso" />
      </Stack.Protected>
      <Stack.Protected guard={signedIn && !complete}>
        <Stack.Screen name="onboarding/index" options={{ gestureEnabled: false }} />
        {/* El paywall vive aquí: al completar el perfil deja de estar permitido y el guard manda a pestañas */}
        <Stack.Screen name="paywall" options={{ gestureEnabled: false }} />
      </Stack.Protected>
      <Stack.Protected guard={signedIn && complete}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="registrar-comida" options={{ presentation: "modal" }} />
        <Stack.Screen name="sesion/[id]" options={{ gestureEnabled: false }} />
        <Stack.Screen name="squash" options={{ presentation: "modal" }} />
        <Stack.Screen name="registrar-medida" options={{ presentation: "modal" }} />
        <Stack.Screen name="producto/[id]" />
        <Stack.Screen name="kit/[id]" />
        <Stack.Screen name="ejercicio-3d/[modelo]" options={{ presentation: "modal" }} />
      </Stack.Protected>
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="perfil" options={{ presentation: "modal" }} />
        <Stack.Screen name="licencias" />
        <Stack.Screen name="salud" />
        <Stack.Screen name="suscripcion" />
        <Stack.Screen name="borrar-cuenta" />
      </Stack.Protected>
    </Stack>
  );
}
