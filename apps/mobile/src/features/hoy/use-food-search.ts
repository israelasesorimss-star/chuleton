// ============================================================
// use-food-search.ts — Busca en el catálogo `foods` (texto en español).
// Usa ILIKE (sin distinguir mayúsculas, encuentra palabras a medias:
// "poll" → "Pechuga de pollo"). Limitación conocida: no ignora acentos
// ("atun" no encuentra "Atún"); requiere la extensión unaccent (migración).
// ============================================================
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "../../lib/supabase";

export const MIN_SEARCH_LENGTH = 2;

/** Escapa los comodines de LIKE para que "%" o "_" tecleados se busquen literal. */
export function likePattern(term: string): string {
  return `%${term.trim().replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

/** Espera a que el usuario deje de teclear (evita una consulta por letra). */
export function useDebounced<T>(value: T, ms = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return debounced;
}

export function useFoodSearch(term: string) {
  const q = useDebounced(term.trim());
  return useQuery({
    queryKey: ["food-search", q],
    enabled: q.length >= MIN_SEARCH_LENGTH,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("foods")
        .select("id, name, brand, portion_desc, kcal, protein_g, carbs_g, fat_g")
        .ilike("name", likePattern(q))
        .order("name")
        .limit(30);
      if (error) throw error;
      return data ?? [];
    },
  });
}
