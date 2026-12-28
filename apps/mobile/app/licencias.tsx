// ============================================================
// Licencias de terceros (contenido 3D).
// Los textos se copian TAL CUAL de sus archivos LICENSE al generar el
// reproductor (scripts/build-player-3d.mjs): no se redactan aquí.
// La licencia de gym3d exige acompañar a sus modelos dentro de la app.
// ============================================================
import { Pressable, ScrollView, Text, View } from "react-native";
import { router } from "expo-router";
import { useTheme } from "../src/theme";
import { LICENSES } from "../src/features/ejercicio-3d/player-html.generated";

export default function Licencias() {
  const { color, font, space, radius, touch } = useTheme();
  return (
    <ScrollView style={{ backgroundColor: color.bg }} contentContainerStyle={{ padding: space[6], paddingTop: space[12], gap: space[4] }}>
      <Pressable accessibilityRole="button" onPress={() => router.back()} style={{ minHeight: touch.minTarget, justifyContent: "center", alignSelf: "flex-start" }}>
        <Text style={{ color: color.accent, fontSize: font.size.md }}>‹ Volver</Text>
      </Pressable>
      <Text accessibilityRole="header" style={{ color: color.text, fontSize: font.size.xxl, fontWeight: "700" }}>Licencias</Text>
      {LICENSES.map((l) => (
        <View key={l.name} style={{ backgroundColor: color.surface, borderRadius: radius.card, padding: space[4], gap: space[2] }}>
          <Text style={{ color: color.text, fontSize: font.size.md, fontWeight: "700" }}>{l.name}</Text>
          <Text style={{ color: color.textMuted, fontSize: font.size.xs }}>{l.text}</Text>
        </View>
      ))}
    </ScrollView>
  );
}
