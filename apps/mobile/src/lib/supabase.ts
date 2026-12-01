// Cliente de Supabase para la app.
// ANTES DE CORRER: copiar .env.example a .env y poner la URL y la llave ANON
// del proyecto (la llave anon es pública; la llave de servidor NUNCA va en la app).
import { createClient } from "@supabase/supabase-js";
import * as SecureStore from "expo-secure-store";

// La sesión se guarda cifrada en el llavero del teléfono
const secureStorage = {
  getItem: (key: string) => SecureStore.getItemAsync(key),
  setItem: (key: string, value: string) => SecureStore.setItemAsync(key, value),
  removeItem: (key: string) => SecureStore.deleteItemAsync(key),
};

export const supabase = createClient(
  process.env.EXPO_PUBLIC_SUPABASE_URL!,
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!,
  { auth: { storage: secureStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false } },
);
