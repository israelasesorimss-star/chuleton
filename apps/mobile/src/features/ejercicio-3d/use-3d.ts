// ============================================================
// use-3d.ts — Datos del visor 3D
// - useCatalog3d: catalog.json del bucket público 'ejercicios-3d'
//   (nombres de músculos y errores ya traducidos; ver
//    scripts/ejercicios-3d/preparar.mjs). Cambia rara vez: se guarda 24 h.
// - useBodySex: el cuerpo por defecto según profiles.sex (sin dato → hombre).
//   El sexo NO sale del teléfono hacia el reproductor: solo elige el archivo.
// ============================================================
import { useQuery } from "@tanstack/react-query";
import { supabase } from "../../lib/supabase";
import { dataBaseUrl, type Sex } from "./protocol";

export interface Catalog3dEntry {
  id: string;
  name: string;
  frames: number;
  fps: number;
  muscles: { name: string; nameEs: string; share: number }[];
  mistakes: { id: string; region: string; label: string; labelEs: string }[];
}

/** URL base de los datos 3D (misma URL del proyecto de Supabase que usa la app). */
export function data3dUrl(): string {
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
  if (!url) throw new Error("Falta EXPO_PUBLIC_SUPABASE_URL en apps/mobile/.env");
  return dataBaseUrl(url);
}

export function useCatalog3d() {
  return useQuery({
    queryKey: ["catalog-3d"],
    staleTime: 24 * 3600 * 1000,
    queryFn: async (): Promise<Catalog3dEntry[]> => {
      const res = await fetch(`${data3dUrl()}/catalog.json`);
      if (!res.ok) throw new Error(`catálogo 3D: ${res.status}`);
      return (await res.json()) as Catalog3dEntry[];
    },
  });
}

export function useBodySex(userId: string | undefined) {
  return useQuery({
    queryKey: ["body-sex", userId],
    enabled: !!userId,
    staleTime: Infinity,
    queryFn: async (): Promise<Sex> => {
      const { data, error } = await supabase.from("profiles").select("sex").eq("id", userId!).maybeSingle();
      if (error) throw error;
      return data?.sex === "female" ? "female" : "male";
    },
  });
}
