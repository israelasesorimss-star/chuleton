// ============================================================
// use-session.ts — Sesión del usuario (estado local con Zustand)
// ------------------------------------------------------------
// 1) useAuthListener(): se monta UNA vez en _layout; lee la sesión
//    guardada y escucha cambios (login, logout, refresco de token).
// 2) useSessionValue() / useSessionReady(): cualquier pantalla lee la sesión.
// Al cerrar sesión se vacía la caché de React Query para que no
// queden datos de salud del usuario anterior en memoria.
// ============================================================
import { useEffect } from "react";
import type { Session } from "@supabase/supabase-js";
import { create } from "zustand";
import { supabase } from "../../lib/supabase";
import { queryClient } from "../../lib/query-client";

interface SessionState {
  session: Session | null;
  /** false mientras leemos la sesión guardada en el llavero (evita parpadeo de pantallas). */
  ready: boolean;
  set: (session: Session | null) => void;
}

const useSessionStore = create<SessionState>((set) => ({
  session: null,
  ready: false,
  set: (session) => set({ session, ready: true }),
}));

// Selectores separados a propósito: en Zustand 5, devolver un objeto nuevo
// ({ session, ready }) en cada render provoca un ciclo infinito de renders.
export const useSessionValue = () => useSessionStore((s) => s.session);
export const useSessionReady = () => useSessionStore((s) => s.ready);

export function useAuthListener() {
  useEffect(() => {
    const setSession = useSessionStore.getState().set;
    // Sesión guardada de una apertura anterior (puede ser null)
    supabase.auth.getSession().then(({ data }) => setSession(data.session));

    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT") queryClient.clear();
      setSession(session);
    });
    return () => data.subscription.unsubscribe();
  }, []);
}
