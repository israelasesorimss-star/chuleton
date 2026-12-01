// Tema de la app: lee los tokens compartidos y elige modo claro/oscuro del sistema.
import { useColorScheme } from "react-native";
import tokens from "../../../packages/design-tokens/tokens.json";

export type Palette = typeof tokens.color.dark;

export function useTheme() {
  const scheme = useColorScheme();
  // Modo oscuro por defecto: si el sistema no dice nada, usamos oscuro
  const color: Palette = scheme === "light" ? tokens.color.light : tokens.color.dark;
  return { color, font: tokens.font, space: tokens.space, radius: tokens.radius, touch: tokens.touch };
}
