// Raíz de la navegación: proveedor de datos (React Query) + pila de pantallas.
// Si el usuario no ha terminado el onboarding, lo mandamos ahí primero.
import { Stack } from "expo-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useTheme } from "../src/theme";

const queryClient = new QueryClient();

export default function RootLayout() {
  const { color } = useTheme();
  return (
    <QueryClientProvider client={queryClient}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.bg } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="onboarding/index" options={{ gestureEnabled: false }} />
      </Stack>
    </QueryClientProvider>
  );
}
