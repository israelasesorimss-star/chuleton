// Consulta si el perfil del usuario está completo (decide si va a /onboarding).
// Solo pide las 3 columnas que usa la regla: no traemos datos de más.
import { useQuery } from "@tanstack/react-query";
import { supabase } from "../../lib/supabase";
import { isProfileComplete } from "./profile-status";

/** Llave de la consulta: el onboarding la invalida al terminar para que el guard se actualice. */
export const profileStatusKey = (userId: string | undefined) => ["profile-status", userId] as const;

export function useProfileStatus(userId: string | undefined) {
  return useQuery({
    queryKey: profileStatusKey(userId),
    enabled: !!userId, // sin sesión no hay nada que consultar
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("sex, birthdate, height_cm")
        .eq("id", userId!)
        .maybeSingle(); // null si aún no existe la fila (usuario nuevo)
      if (error) throw error;
      return { complete: isProfileComplete(data) };
    },
  });
}
