// Pruebas del script que arma los datos 3D (node --test, sin dependencias).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { catalogEs, clipHeader, idsFromSeed } from "./preparar.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");
const tr = JSON.parse(readFileSync(join(root, "scripts/ejercicios-3d/traducciones.json"), "utf8"));

test("lee los 10 ids 3D de la lista del seed", () => {
  const ids = idsFromSeed(readFileSync(join(root, "supabase/seed.sql"), "utf8"));
  assert.equal(ids.length, 10);
  assert.ok(ids.includes("dumbbell-goblet-squat"));
  assert.ok(ids.every((id) => /^[a-z0-9-]+$/.test(id)));
});

test("lee el encabezado de un clip TTF1 y rechaza otros archivos", () => {
  const json = Buffer.from(JSON.stringify({ rig: "body-grip-male" }).padEnd(24, " "));
  const bytes = Buffer.concat([Buffer.from("TTF1"), Buffer.alloc(4), json, Buffer.alloc(16)]);
  bytes.writeUInt32LE(8 + json.length, 4);
  assert.deepEqual(clipHeader(bytes), { rig: "body-grip-male" });
  assert.throws(() => clipHeader(Buffer.from("PNG.............")), /TTF1/);
});

test("traduce músculos y errores; si falta una traducción, falla", () => {
  const entry = { id: "x", name: "X", frames: 10, fps: 30, muscles: [{ name: "Quads", share: 1 }], mistakes: [{ id: "knees", region: "knees", label: "Knees cave in" }] };
  const [out] = catalogEs([entry], tr);
  assert.equal(out.muscles[0].nameEs, "Cuádriceps");
  assert.equal(out.mistakes[0].labelEs, "Las rodillas se van hacia adentro");
  assert.throws(() => catalogEs([{ ...entry, muscles: [{ name: "Neck", share: 1 }] }], tr), /Neck/);
});
