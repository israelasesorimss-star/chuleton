// ============================================================
// Player3D — el reproductor 3D dentro de un WebView
// ------------------------------------------------------------
// - El HTML va DENTRO de la app (player-html.generated.ts): el WebView
//   no descarga código, solo los datos del bucket de Supabase.
// - Seguridad: la CSP del HTML y onShouldStartLoadWithRequest impiden
//   navegar o pedir datos a cualquier otro sitio.
// - La app manda comandos (protocol.ts) cuando cambia lo que el usuario
//   eligió; el reproductor responde ready / loaded / error.
// ============================================================
import { useEffect, useMemo, useRef, useState } from "react";
import { WebView as RNWebView, type WebViewMessageEvent } from "react-native-webview";
import { useTheme } from "../../theme";
import { PLAYER_HTML_TEMPLATE } from "./player-html.generated";
import { buildPlayerHtml, commandScript, originOf, parseEvent, type Mistake, type PlayerCommand, type Sex } from "./protocol";
import { data3dUrl } from "./use-3d";

// Los tipos de react-native-webview 14 declaran `WebView<P = undefined>` y
// `props & undefined` es `never` en TypeScript estricto: se fija P = {}.
const WebView = RNWebView<{}>;
type WebView = RNWebView<{}>;

export type PlayerStatus = "loading" | "loaded" | "error-webgl" | "error-load";

interface Props {
  modelId: string;
  sex: Sex;
  opacity: number[];
  speed: number;
  mistake: Mistake | null;
  muscle: number; // 0 = todos
  onStatus: (s: PlayerStatus) => void;
}

export function Player3D({ modelId, sex, opacity, speed, mistake, muscle, onStatus }: Props) {
  const { color } = useTheme();
  const ref = useRef<WebView>(null);
  const [ready, setReady] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const dataUrl = data3dUrl();
  const origin = originOf(dataUrl)!;
  const baseUrl = `${origin}/`;
  // Colores SOLO de tokens (accent para los músculos que trabajan, bg de fondo)
  const html = useMemo(() => buildPlayerHtml(PLAYER_HTML_TEMPLATE, { dataUrl, accent: color.accent, background: color.bg }), [dataUrl, color.accent, color.bg]);

  const send = (cmd: PlayerCommand) => ref.current?.injectJavaScript(commandScript(cmd));

  // Cargar (o recargar al cambiar de cuerpo). Lo demás se reaplica al terminar.
  useEffect(() => {
    if (!ready) return;
    setLoaded(false);
    onStatus("loading");
    send({ type: "load", id: modelId, sex, opacity });
  }, [ready, modelId, sex]);
  useEffect(() => { if (loaded) send({ type: "speed", value: speed }); }, [loaded, speed]);
  useEffect(() => { if (loaded) send({ type: "compare", mistake, wrong: true }); }, [loaded, mistake]);
  useEffect(() => { if (loaded) send({ type: "select", muscle }); }, [loaded, muscle]);

  function onMessage(e: WebViewMessageEvent) {
    const ev = parseEvent(e.nativeEvent.data);
    if (!ev) return;
    if (ev.type === "ready") setReady(true);
    else if (ev.type === "loaded") { setLoaded(true); onStatus("loaded"); }
    else onStatus(ev.reason === "webgl" ? "error-webgl" : "error-load");
  }

  return (
    <WebView
      ref={ref}
      testID="player-3d"
      source={{ html, baseUrl }}
      originWhitelist={[origin, "about:*"]}
      // Nunca salir del reproductor: ni links, ni ventanas nuevas
      onShouldStartLoadWithRequest={(r: { url: string }) => r.url === baseUrl || r.url.startsWith("about:")}
      setSupportMultipleWindows={false}
      javaScriptEnabled
      domStorageEnabled={false}
      mixedContentMode="never"
      allowsInlineMediaPlayback={false}
      onMessage={onMessage}
      onError={() => onStatus("error-load")}
      style={{ flex: 1, backgroundColor: color.bg }}
      accessibilityLabel="Animación 3D del ejercicio. Arrastra para girar el cuerpo."
    />
  );
}
