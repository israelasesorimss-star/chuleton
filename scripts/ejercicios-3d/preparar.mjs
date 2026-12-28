// ============================================================
// preparar.mjs — Arma la carpeta que se sube al bucket 'ejercicios-3d'
// ------------------------------------------------------------
// Toma SOLO los ejercicios que usa la app (los model_3d del seed) de
// una copia local de talktofit-3d-exercises (MIT) y copia lo que cada
// clip necesita: el clip (hombre y mujer), su cuerpo (rig), su equipo
// y las texturas. Agrega los nombres en español (traducciones.json).
//
// Uso:
//   node scripts/ejercicios-3d/preparar.mjs --upstream /ruta/talktofit --out /ruta/salida
// Luego se sube con el CLI de Supabase (ver README, sección Ejercicios 3D).
// Falla (y no copia nada a medias) si falta un ejercicio o una traducción.
// ============================================================
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/** Commit revisado de talktofit-3d-exercises (PROVENANCE: ver docs/DECISIONES.md D-38). */
export const UPSTREAM_COMMIT = "f28f0b3bc43bdb826dd366a48aceba1b00261d20";
const SAFE = /^[A-Za-z0-9_-]+$/; // nombres de archivo permitidos (sin rutas)
const root = join(dirname(fileURLToPath(import.meta.url)), "../..");

/** Lee los ids 3D de la lista del seed (una sola fuente de verdad). */
export function idsFromSeed(sql) {
  const block = /update public\.exercises e set model_3d[\s\S]*?\) as m\(name, model_3d\)/.exec(sql);
  if (!block) throw new Error("No encontré la lista model_3d en supabase/seed.sql");
  return [...block[0].matchAll(/\(\s*'[^']+',\s*'([a-z0-9-]+)'\s*\)/g)].map((m) => m[1]);
}

/** Lee el encabezado JSON de un clip TTF1 (formato en docs/FORMAT.md de talktofit). */
export function clipHeader(bytes) {
  if (bytes.length < 16 || bytes.toString("latin1", 0, 4) !== "TTF1") throw new Error("No es un clip TTF1");
  const start = bytes.readUInt32LE(4);
  return JSON.parse(bytes.toString("utf8", 8, start));
}

/** Catálogo reducido con textos en español; lanza error si falta alguna traducción. */
export function catalogEs(entries, tr) {
  const missing = [];
  const out = entries.map((e) => ({
    id: e.id,
    name: e.name,
    frames: e.frames,
    fps: e.fps,
    muscles: e.muscles.map((m) => {
      if (!tr.musculos[m.name]) missing.push(`músculo "${m.name}"`);
      return { name: m.name, nameEs: tr.musculos[m.name] ?? m.name, share: m.share };
    }),
    mistakes: e.mistakes.map((m) => {
      if (!tr.errores[m.label]) missing.push(`error "${m.label}"`);
      return { id: m.id, region: m.region, label: m.label, labelEs: tr.errores[m.label] ?? m.label };
    }),
  }));
  if (missing.length) throw new Error(`Faltan traducciones en traducciones.json: ${[...new Set(missing)].join(", ")}`);
  return out;
}

function main() {
  const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : undefined; };
  const upstream = arg("--upstream");
  const out = arg("--out");
  if (!upstream || !out) throw new Error("Uso: --upstream <copia de talktofit> --out <carpeta de salida>");

  // Avisar si la copia no está en el commit revisado (los clips podrían haber cambiado)
  try {
    const head = execFileSync("git", ["-C", upstream, "rev-parse", "HEAD"], { encoding: "utf8" }).trim();
    if (head !== UPSTREAM_COMMIT) console.warn(`AVISO: la copia está en ${head}, el commit revisado es ${UPSTREAM_COMMIT}`);
  } catch { console.warn("AVISO: no pude leer el commit de la copia (¿no es un repo git?)"); }

  const ids = idsFromSeed(readFileSync(join(root, "supabase/seed.sql"), "utf8"));
  const tr = JSON.parse(readFileSync(join(root, "scripts/ejercicios-3d/traducciones.json"), "utf8"));
  const all = new Map(JSON.parse(readFileSync(join(upstream, "data/catalog.json"), "utf8")).map((e) => [e.id, e]));
  const entries = ids.map((id) => {
    const e = all.get(id);
    if (!e) throw new Error(`"${id}" no existe en el catálogo de talktofit`);
    return e;
  });
  const catalog = catalogEs(entries, tr); // valida traducciones ANTES de copiar

  // Lista de archivos: clips + lo que piden sus encabezados
  const files = new Set(["skins/male.jpg", "skins/female.jpg"]);
  for (const id of ids) {
    for (const sex of ["male", "female"]) {
      const clip = `clips/${id}-${sex}.bin`;
      files.add(clip);
      const h = clipHeader(readFileSync(join(upstream, "data", clip)));
      const shared = [["rigs", h.rig], ["equipment", h.prop], ["equipment", h.stationary],
        ...(h.pieces ?? []).map((p) => ["equipment", p[0]]), ...(h.rigid ?? []).map((r) => ["equipment", r])];
      for (const [folder, name] of shared) {
        if (!name) continue;
        if (!SAFE.test(name)) throw new Error(`Nombre de archivo inesperado en ${clip}: ${name}`);
        files.add(`${folder}/${name}.json`);
        files.add(`${folder}/${name}.bin`);
      }
    }
  }

  rmSync(out, { recursive: true, force: true });
  for (const f of files) {
    mkdirSync(join(out, dirname(f)), { recursive: true });
    copyFileSync(join(upstream, "data", f), join(out, f));
  }
  writeFileSync(join(out, "catalog.json"), JSON.stringify(catalog));
  // Las licencias viajan con los archivos (lo exige la de gym3d)
  copyFileSync(join(upstream, "LICENSE"), join(out, "LICENSE-talktofit.txt"));
  if (existsSync(join(upstream, "data/equipment/gym3d-LICENSE.txt"))) {
    copyFileSync(join(upstream, "data/equipment/gym3d-LICENSE.txt"), join(out, "LICENSE-gym3d.txt"));
  }
  console.log(`Listo: ${ids.length} ejercicios, ${files.size + 1} archivos en ${out}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try { main(); } catch (e) { console.error(`ERROR: ${e.message}`); process.exit(1); }
}
