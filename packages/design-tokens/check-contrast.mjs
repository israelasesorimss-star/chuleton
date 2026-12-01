// Verifica que los colores de texto cumplan contraste WCAG (≥ 4.5:1) contra su fondo.
// Correr con: node packages/design-tokens/check-contrast.mjs
import { readFileSync } from "node:fs";

const tokens = JSON.parse(readFileSync(new URL("./tokens.json", import.meta.url)));

// Luminancia relativa de un color hex (fórmula WCAG 2.x)
function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const ratio = (a, b) => {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
};

// Pares que deben leerse: [texto, fondo]
const pairs = [
  ["text", "bg"], ["text", "surface"], ["textMuted", "bg"], ["textMuted", "surface"],
  ["accent", "bg"], ["onAccent", "accent"], ["success", "bg"], ["warning", "bg"], ["danger", "bg"],
];

let fails = 0;
for (const mode of ["dark", "light"]) {
  const c = tokens.color[mode];
  for (const [fg, bg] of pairs) {
    const r = ratio(c[fg], c[bg]);
    const ok = r >= 4.5;
    if (!ok) fails++;
    console.log(`${ok ? "OK  " : "FAIL"} ${mode.padEnd(5)} ${fg.padEnd(9)} sobre ${bg.padEnd(7)} ${r.toFixed(2)}:1`);
  }
}
process.exit(fails ? 1 : 0);
