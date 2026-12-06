// Cliente de Supabase para la app.
// ANTES DE CORRER: copiar .env.example a .env y poner la URL y la llave ANON
// del proyecto (la llave anon es pública; la llave de servidor NUNCA va en la app).
import { AppState } from "react-native";
import { createClient } from "@supabase/supabase-js";
import * as SecureStore from "expo-secure-store";
// Tipos GENERADOS desde las migraciones (bash scripts/gen-types.sh). No editar a mano.
import type { Database } from "./database.types";

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
// Fallar temprano y con un mensaje claro si falta configurar .env
if (!url || !anonKey) {
  throw new Error("Faltan EXPO_PUBLIC_SUPABASE_URL o EXPO_PUBLIC_SUPABASE_ANON_KEY en apps/mobile/.env");
}

// La sesión se guarda cifrada en el llavero del teléfono
const secureStorage = {
  getItem: (key: string) => SecureStore.getItemAsync(key),
  setItem: (key: string, value: string) => SecureStore.setItemAsync(key, value),
  removeItem: (key: string) => SecureStore.deleteItemAsync(key),
};

export const supabase = createClient<Database>(url, anonKey, {
  auth: { storage: secureStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
});

// En React Native el token solo debe refrescarse con la app en primer plano:
// en segundo plano los temporizadores se pausan y el refresco fallaría.
AppState.addEventListener("change", (state) => {
  if (state === "active") supabase.auth.startAutoRefresh();
  else supabase.auth.stopAutoRefresh();
});
