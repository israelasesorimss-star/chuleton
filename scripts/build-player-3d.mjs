// ============================================================
// build-player-3d.mjs — Empaqueta el reproductor 3D en UN archivo HTML
// ------------------------------------------------------------
// Entrada:  apps/mobile/player/src/entry.ts (+ three.js)
// Salida:   apps/mobile/src/features/ejercicio-3d/player-html.generated.ts
//           (una plantilla de texto que la app rellena con la URL de
//            Supabase y los colores de los tokens: ver protocol.ts)
// Uso:      node scripts/build-player-3d.mjs           → genera
//           node scripts/build-player-3d.mjs --check   → falla si está desactualizado
// No editar el archivo generado a mano.
// ============================================================
import { build } from "esbuild";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const mobile = join(root, "apps/mobile");
const out = join(mobile, "src/features/ejercicio-3d/player-html.generated.ts");

// 1) Un solo JS (IIFE) minificado con three.js adentro: el WebView no descarga código de internet
const result = await build({
  entryPoints: [join(mobile, "player/src/entry.ts")],
  bundle: true,
  minify: true,
  format: "iife",
  target: ["es2020", "safari15", "chrome100"],
  legalComments: "none", // las licencias completas van en la pantalla Licencias
  write: false,
  absWorkingDir: mobile,
  logLevel: "error",
});
// Que el código nunca cierre la etiqueta <script> antes de tiempo
const js = result.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");

// 2) Plantilla HTML. __ORIGIN__, __BG__ y __CONFIG__ los rellena buildPlayerHtml().
// CSP: solo scripts en línea (los nuestros) y datos del origen de Supabase.
const html = [
  "<!doctype html><html lang=\"es\"><head><meta charset=\"utf-8\">",
  "<meta name=\"viewport\" content=\"width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no\">",
  "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src __ORIGIN__; img-src __ORIGIN__ blob: data:\">",
  "<style>html,body{margin:0;height:100%;overflow:hidden;background:__BG__}canvas{display:block;width:100%;height:100%;touch-action:none}</style>",
  "</head><body><canvas id=\"c\" aria-label=\"Ejercicio en 3D\"></canvas>",
  "<script>window.CHULETON_CONFIG=__CONFIG__;</script>",
  `<script>${js}</script></body></html>`,
].join("");

// 3) Licencias, COPIADAS TAL CUAL de sus archivos (la de gym3d exige viajar con el equipo)
const threeLicense = [join(mobile, "node_modules/three/LICENSE"), join(root, "node_modules/three/LICENSE")].find(existsSync);
if (!threeLicense) throw new Error("No encontré node_modules/three/LICENSE (¿npm install?)");
const licenses = [
  { name: "talktofit-3d-exercises (ejercicios, cuerpos y reproductor)", text: readFileSync(join(mobile, "player/LICENSE-talktofit.txt"), "utf8") },
  { name: "gym3d (máquinas y bancos)", text: readFileSync(join(mobile, "player/LICENSE-gym3d.txt"), "utf8") },
  { name: "three.js (gráficos 3D)", text: readFileSync(threeLicense, "utf8") },
];

const file = `// ARCHIVO GENERADO por scripts/build-player-3d.mjs — no editar a mano.
// Reproductor 3D de talktofit-3d-exercises (MIT) + three.js (MIT), empaquetado.
/* eslint-disable */
export const PLAYER_HTML_TEMPLATE = ${JSON.stringify(html)};

export const LICENSES: { name: string; text: string }[] = ${JSON.stringify(licenses, null, 2)};
`;

if (process.argv.includes("--check")) {
  let current = "";
  try { current = readFileSync(out, "utf8"); } catch { /* no existe */ }
  if (current !== file) {
    console.error("player-html.generated.ts está desactualizado: corre node scripts/build-player-3d.mjs");
    process.exit(1);
  }
  console.log("reproductor 3D al día");
} else {
  writeFileSync(out, file);
  console.log(`reproductor 3D generado (${(file.length / 1024).toFixed(0)} KB)`);
}
