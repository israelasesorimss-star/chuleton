// ============================================================
// entry.ts — Punto de entrada del reproductor 3D dentro del WebView.
// (Código propio de CHULETÓN; el resto de esta carpeta es de
//  talktofit-3d-exercises, MIT — ver ../README.md.)
// ------------------------------------------------------------
// 1) Crea el reproductor sobre el <canvas id="c">.
// 2) Expone window.chuletonPlayer(cmd) para los comandos de la app.
// 3) Avisa a la app con postMessage: ready / loaded / error.
// Los mensajes NO llevan datos del usuario (solo el estado del 3D).
// ============================================================
import { ExercisePlayer } from "./index";
import type { PlayerCommand, PlayerEvent } from "../../src/features/ejercicio-3d/protocol";

interface Config { data: string; accent: string; background: string }

declare global {
  interface Window {
    CHULETON_CONFIG: Config;
    ReactNativeWebView?: { postMessage(message: string): void };
    chuletonPlayer?: (cmd: PlayerCommand) => Promise<void>;
  }
}

const send = (event: PlayerEvent) => window.ReactNativeWebView?.postMessage(JSON.stringify(event));

function start() {
  const cfg = window.CHULETON_CONFIG;
  const canvas = document.getElementById("c") as HTMLCanvasElement;
  let player: ExercisePlayer;
  try {
    player = new ExercisePlayer(canvas, { data: cfg.data, accent: cfg.accent, background: cfg.background });
  } catch {
    // Sin WebGL (teléfono muy viejo o desactivado): la app muestra un aviso
    send({ type: "error", reason: "webgl" });
    return;
  }

  window.chuletonPlayer = async (cmd: PlayerCommand) => {
    try {
      switch (cmd.type) {
        case "load": {
          const ok = await player.load(cmd.id, cmd.sex, cmd.opacity);
          if (ok) send({ type: "loaded", frames: player.frames }); // false = lo canceló otra carga
          break;
        }
        case "speed": player.speed = cmd.value; break;
        case "compare": player.compare(cmd.mistake, cmd.wrong); break;
        case "select": player.select(cmd.muscle); break;
        case "play": player.play(); break;
        case "pause": player.pause(); break;
      }
    } catch {
      send({ type: "error", reason: cmd.type === "load" ? "load" : "unknown" });
    }
  };
  send({ type: "ready" });
}

start();
