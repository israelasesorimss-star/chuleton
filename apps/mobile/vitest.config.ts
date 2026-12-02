// Vitest corre SOLO la lógica pura (*.test.ts). Las pruebas de pantalla
// (*.ui.test.tsx) las corre Jest con el preset de Expo (ver "jest" en package.json).
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: { include: ["src/**/*.test.ts"], exclude: ["**/*.ui.test.tsx", "**/node_modules/**"] },
});
