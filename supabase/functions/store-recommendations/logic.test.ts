// Pruebas de la decisión de recomendación de tienda (sin red).
import { decideAction, proteinLast3Days } from "./logic.ts";

function assertEquals(actual: unknown, expected: unknown, msg = "") {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(`${msg}\n  esperado: ${JSON.stringify(expected)}\n  obtenido: ${JSON.stringify(actual)}`);
  }
}

const TODAY = "2026-12-06";
// Meta 165 g; 3 días completos con 130–138 g (faltante ≥ 25 g cada día)
const short = [
  { logged_on: "2026-12-03", protein_g: 70 }, { logged_on: "2026-12-03", protein_g: 60 },
  { logged_on: "2026-12-04", protein_g: 135 },
  { logged_on: "2026-12-05", protein_g: 138 },
];

Deno.test("suma por día y solo los 3 días COMPLETOS anteriores a hoy", () => {
  const logs = [...short, { logged_on: "2026-12-06", protein_g: 20 }, { logged_on: "2026-12-02", protein_g: 10 }];
  assertEquals(proteinLast3Days(logs, TODAY), [130, 135, 138]);
});

Deno.test("primero comida, luego producto (regla de core)", () => {
  assertEquals(decideAction(165, short, TODAY, false), "comida");
  assertEquals(decideAction(165, short, TODAY, true), "producto");
});

Deno.test("hoy (día en curso) ya no cuenta como día con faltante", () => {
  // Antes: el día de hoy a medias contaba; con solo 2 días completos no hay recomendación
  const logs = [{ logged_on: "2026-12-04", protein_g: 100 }, { logged_on: "2026-12-05", protein_g: 100 }, { logged_on: "2026-12-06", protein_g: 10 }];
  assertEquals(decideAction(165, logs, TODAY, true), "nada");
});

Deno.test("un día cumplido rompe la racha → nada", () => {
  const logs = [...short.slice(0, 2), { logged_on: "2026-12-04", protein_g: 160 }, short[3]];
  assertEquals(decideAction(165, logs, TODAY, true), "nada");
});
