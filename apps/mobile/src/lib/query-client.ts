// Una sola instancia de React Query para toda la app.
// Vive aquí (y no dentro de _layout) para poder vaciarla al cerrar sesión:
// así no quedan en memoria datos de salud del usuario anterior.
import { QueryClient } from "@tanstack/react-query";

export const queryClient = new QueryClient();
