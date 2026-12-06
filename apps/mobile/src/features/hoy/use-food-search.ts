// ============================================================
// use-food-search.ts — Busca en el catálogo `foods` (texto en español).
// Llama a la función search_foods (migración 0004): ignora acentos y
// mayúsculas y encuentra palabras a medias ("atun" → "Atún en agua",
// "poll" → "Pechuga de pollo"). Los comodines se escapan en el servidor.
// ============================================================
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "../../lib/supabase";

export const MIN_SEARCH_LENGTH = 2;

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
      const { data, error } = await supabase.rpc("search_foods", { q, max_rows: 30 });
      if (error) throw error;
      return data ?? [];
    },
  });
}
