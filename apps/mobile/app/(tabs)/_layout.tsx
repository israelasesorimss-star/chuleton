// Barra inferior con las 5 pestañas del MVP.
import { Tabs } from "expo-router";
import { useTheme } from "../../src/theme";
import { useHealthAutoSync } from "../../src/features/salud/health-sync";

export default function TabsLayout() {
  const { color } = useTheme();
  useHealthAutoSync(); // lee del reloj al abrir y al volver (solo si el usuario lo conectó)
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: color.accent,
        tabBarInactiveTintColor: color.textMuted,
        tabBarStyle: { backgroundColor: color.surface, borderTopColor: color.border },
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Hoy" }} />
      <Tabs.Screen name="entrenar" options={{ title: "Entrenar" }} />
      <Tabs.Screen name="progreso" options={{ title: "Progreso" }} />
      <Tabs.Screen name="coach" options={{ title: "Coach" }} />
      <Tabs.Screen name="tienda" options={{ title: "Tienda" }} />
    </Tabs>
  );
}
