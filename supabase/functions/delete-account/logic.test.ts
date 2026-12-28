// Pruebas de borrar cuenta (sin red). Correr: cd supabase/functions && deno test --no-lock
import { type DeleteDeps, handleDelete } from "./logic.ts";

function assertEquals(actual: unknown, expected: unknown, msg = "") {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(`${msg}\n  esperado: ${JSON.stringify(expected)}\n  obtenido: ${JSON.stringify(actual)}`);
  }
}

function fakeDeps(over: Partial<DeleteDeps> = {}) {
  const deleted: string[] = [];
  const deps: DeleteDeps = {
    getUserId: async () => "u1",
    deleteUser: async (id) => { deleted.push(id); },
    ...over,
  };
  return { deps, deleted };
}

Deno.test("sin sesión → 401 y no borra nada", async () => {
  const { deps, deleted } = fakeDeps({ getUserId: async () => null });
  assertEquals((await handleDelete({ confirm: "BORRAR" }, deps)).status, 401);
  assertEquals(deleted, []);
});

Deno.test("sin la palabra de confirmación → 400 y no borra nada", async () => {
  const { deps, deleted } = fakeDeps();
  for (const body of [null, {}, { confirm: "borrar" }, { confirm: true }]) {
    assertEquals((await handleDelete(body, deps)).status, 400);
  }
  assertEquals(deleted, []);
});

Deno.test("borra SOLO al usuario del token, aunque el cuerpo traiga otro id", async () => {
  const { deps, deleted } = fakeDeps();
  const r = await handleDelete({ confirm: "BORRAR", userId: "otro" }, deps);
  assertEquals([r.status, deleted], [200, ["u1"]]);
});

Deno.test("si falla el cobro, no se borra la cuenta; si falla el borrado → 500", async () => {
  const a = fakeDeps({ deleteBillingCustomer: async () => { throw new Error("x"); } });
  assertEquals((await handleDelete({ confirm: "BORRAR" }, a.deps)).status, 502);
  assertEquals(a.deleted, []);
  const b = fakeDeps({ deleteUser: async () => { throw new Error("x"); } });
  assertEquals((await handleDelete({ confirm: "BORRAR" }, b.deps)).status, 500);
});
