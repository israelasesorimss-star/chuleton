// ============================================================
// delete-account · lógica pura (probada sin red en logic.test.ts)
// ------------------------------------------------------------
// Borra la cuenta del usuario QUE LLAMA (nunca un id del cuerpo):
//   auth.users → todo lo suyo se va en cascada (migración 0013,
//   prueba 99_zz_cuenta_test.sql). audit_log se conserva (D-42).
// Exige { confirm: "BORRAR" } para que un toque accidental no borre nada.
// La suscripción de la TIENDA no se cancela aquí: Apple y Google solo
// dejan cancelarla al usuario; la app lo avisa antes.
// ============================================================

export const CONFIRM_WORD = "BORRAR";

export interface DeleteDeps {
  /** Usuario del token (null = sin sesión). */
  getUserId(): Promise<string | null>;
  /** Borra al usuario en auth.users (llave de servicio). */
  deleteUser(userId: string): Promise<void>;
  /** Borra al cliente en el sistema de cobro, si está configurado (ver index.ts). */
  deleteBillingCustomer?: (userId: string) => Promise<void>;
}

export interface HttpResult { status: number; body: Record<string, unknown> }

export async function handleDelete(rawBody: unknown, deps: DeleteDeps): Promise<HttpResult> {
  const userId = await deps.getUserId();
  if (!userId) return { status: 401, body: { error: "Tu sesión expiró. Vuelve a entrar." } };
  const confirm = (rawBody as { confirm?: unknown } | null)?.confirm;
  if (confirm !== CONFIRM_WORD) return { status: 400, body: { error: `Escribe ${CONFIRM_WORD} para confirmar.` } };

  // 1) Cobro primero: si falla, no se borra nada y el usuario puede reintentar
  if (deps.deleteBillingCustomer) {
    try {
      await deps.deleteBillingCustomer(userId);
    } catch {
      console.error("delete-account: no se pudo borrar el cliente de cobro");
      return { status: 502, body: { error: "No pudimos borrar tu cuenta. Intenta en unos minutos." } };
    }
  }
  // 2) La cuenta (y en cascada todos sus datos)
  try {
    await deps.deleteUser(userId);
  } catch {
    console.error("delete-account: no se pudo borrar el usuario");
    return { status: 500, body: { error: "No pudimos borrar tu cuenta. Intenta en unos minutos." } };
  }
  return { status: 200, body: { ok: true } };
}
