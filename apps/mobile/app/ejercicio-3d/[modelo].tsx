// ============================================================
// Pantalla "Cómo se hace" — ejercicio en 3D (talktofit-3d-exercises)
// Estructura:
//  1) Volver + nombre del ejercicio (el de nuestra base)
//  2) Reproductor 3D (WebView): arrastra para girar
//  3) Controles: cuerpo, velocidad, forma correcta / errores comunes,
//     músculos que trabajan (tocar uno lo resalta solo a él)
//  4) Aviso [VALIDAR ENTRENADOR] + Licencias
// Estados: cargando · sin conexión · error · sin animación · sin WebGL.
// ============================================================
import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useTheme } from "../../src/theme";
import { isNetworkError } from "../../src/lib/network";
import { ScreenState } from "../../src/components/ScreenState";
import { useSessionValue } from "../../src/features/auth/use-session";
import { Player3D, type PlayerStatus } from "../../src/features/ejercicio-3d/Player3D";
import { isModelId, type Mistake, type Sex } from "../../src/features/ejercicio-3d/protocol";
import { useBodySex, useCatalog3d } from "../../src/features/ejercicio-3d/use-3d";
import { PremiumGate } from "../../src/features/suscripcion/PremiumGate";

// Premium (D-41): sin suscripción se muestra PremiumGate en lugar de la pantalla
export default function Exercise3DScreen() {
  return (
    <PremiumGate feature="Los ejercicios en 3D">
      <Exercise3DContent />
    </PremiumGate>
  );
}

function Exercise3DContent() {
  const { color, font, space, touch } = useTheme();
  const { modelo, nombre } = useLocalSearchParams<{ modelo: string; nombre?: string }>();
  const userId = useSessionValue()?.user.id;
  const catalog = useCatalog3d();
  const bodySex = useBodySex(userId);

  // Lo que el usuario elige (null = aún no eligió → se usa su perfil)
  const [sexChoice, setSexChoice] = useState<Sex | null>(null);
  const [slow, setSlow] = useState(false);
  const [mistake, setMistake] = useState<Mistake | null>(null);
  const [muscle, setMuscle] = useState(0);
  const [status, setStatus] = useState<PlayerStatus>("loading");
  const [attempt, setAttempt] = useState(0); // para reintentar: monta un WebView nuevo

  if (catalog.isPending) return <ScreenState kind="loading" message="Cargando ejercicio…" />;
  if (catalog.isError) {
    const offline = isNetworkError(catalog.error);
    return <ScreenState kind={offline ? "offline" : "error"} message={offline ? undefined : "No pudimos cargar la animación. Intenta de nuevo."} onRetry={() => catalog.refetch()} />;
  }
  const entry = isModelId(modelo) ? catalog.data.find((e) => e.id === modelo) : undefined;
  if (!entry) return <ScreenState kind="empty" message="Este ejercicio todavía no tiene animación 3D." />;

  const sex: Sex = sexChoice ?? bodySex.data ?? "male";
  const title = nombre || entry.name;

  return (
    <View style={{ flex: 1, backgroundColor: color.bg, paddingTop: space[12] }}>
      {/* 1) Encabezado */}
      <View style={{ paddingHorizontal: space[6], gap: space[1] }}>
        <Pressable accessibilityRole="button" onPress={() => router.back()} style={{ minHeight: touch.minTarget, justifyContent: "center", alignSelf: "flex-start" }}>
          <Text style={{ color: color.accent, fontSize: font.size.md }}>‹ Volver</Text>
        </Pressable>
        <Text accessibilityRole="header" style={{ color: color.text, fontSize: font.size.xl, fontWeight: "700" }}>{title}</Text>
        <Text style={{ color: color.textMuted, fontSize: font.size.sm }}>Arrastra para girar el cuerpo.</Text>
      </View>

      {/* 2) Reproductor (o el aviso si este teléfono no puede) */}
      <View style={{ flex: 1, minHeight: 280 }}>
        {status === "error-webgl" ? (
          <ScreenState kind="error" message="Tu teléfono no puede mostrar animaciones 3D." />
        ) : status === "error-load" ? (
          <ScreenState kind="offline" message="No pudimos descargar la animación. Revisa tu internet." onRetry={() => { setStatus("loading"); setAttempt((n) => n + 1); }} />
        ) : (
          <>
            <Player3D key={attempt} modelId={entry.id} sex={sex} opacity={entry.muscles.map((m) => m.share)}
              speed={slow ? 0.5 : 1} mistake={mistake} muscle={muscle} onStatus={setStatus} />
            {status === "loading" && (
              <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}>
                <ScreenState kind="loading" message="Preparando el 3D…" />
              </View>
            )}
          </>
        )}
      </View>

      {/* 3) Controles */}
      <ScrollView style={{ maxHeight: 300 }} contentContainerStyle={{ padding: space[6], gap: space[4] }}>
        <Row label="Cuerpo">
          <Chip label="Hombre" selected={sex === "male"} onPress={() => setSexChoice("male")} />
          <Chip label="Mujer" selected={sex === "female"} onPress={() => setSexChoice("female")} />
        </Row>
        <Row label="Velocidad">
          <Chip label="Normal" selected={!slow} onPress={() => setSlow(false)} />
          <Chip label="Lenta" selected={slow} onPress={() => setSlow(true)} />
        </Row>
        <Row label="Técnica">
          <Chip label="Forma correcta" selected={!mistake} onPress={() => setMistake(null)} />
          {entry.mistakes.map((m) => (
            <Chip key={m.id} label={m.labelEs} warning selected={mistake?.id === m.id}
              onPress={() => setMistake({ id: m.id, region: m.region })} />
          ))}
        </Row>
        <Row label="Músculos que trabajan">
          <Chip label="Todos" selected={muscle === 0} onPress={() => setMuscle(0)} />
          {entry.muscles.map((m, i) => (
            <Chip key={m.name} label={m.nameEs} selected={muscle === i + 1} onPress={() => setMuscle(i + 1)} />
          ))}
        </Row>
        {/* 4) Avisos */}
        <Text style={{ color: color.textMuted, fontSize: font.size.xs }}>
          Animación de referencia hecha por computadora; los colores muestran qué músculos trabajan, no cuánto. [VALIDAR ENTRENADOR]
        </Text>
        <Pressable accessibilityRole="button" onPress={() => router.push("/licencias")} style={{ minHeight: touch.minTarget, justifyContent: "center", alignSelf: "flex-start" }}>
          <Text style={{ color: color.accent, fontSize: font.size.sm }}>Licencias</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  const { color, font, space } = useTheme();
  return (
    <View style={{ gap: space[2] }}>
      <Text style={{ color: color.textMuted, fontSize: font.size.sm }}>{label}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space[2] }}>{children}</View>
    </View>
  );
}

/** Pastilla seleccionable (radio). `warning` = error de técnica (borde ámbar, además del texto). */
function Chip({ label, selected, onPress, warning = false }: { label: string; selected: boolean; onPress: () => void; warning?: boolean }) {
  const { color, font, space, radius, touch } = useTheme();
  const tint = warning ? color.warning : color.accent;
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ checked: selected }} onPress={onPress}
      style={{
        minHeight: touch.minTarget, paddingHorizontal: space[4], borderRadius: radius.pill, justifyContent: "center",
        borderWidth: selected ? 2 : 1, borderColor: selected ? tint : color.border, backgroundColor: color.surface,
      }}>
      <Text style={{ color: color.text, fontSize: font.size.sm, fontWeight: selected ? "700" : "400" }}>{label}</Text>
    </Pressable>
  );
}
