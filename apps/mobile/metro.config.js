// ============================================================
// metro.config.js — Empaquetador de la app.
// Es la configuración estándar de Expo + Sentry: agrega un "Debug ID"
// al bundle y a sus mapas de código, para que los errores en Sentry
// muestren el archivo y la línea reales (no el código compilado).
// Privacidad (D-42): sin anotar componentes (pondría textos de la
// pantalla en los eventos), sin repetición de sesión ni widget web,
// y sin leer opciones de un archivo: todo se configura en telemetry.ts.
// ============================================================
const { getSentryExpoConfig } = require("@sentry/react-native/metro");

module.exports = getSentryExpoConfig(__dirname, {
  annotateReactComponents: false,
  includeWebReplay: false,
  includeWebFeedback: false,
  optionsFile: false,
});
