# Reproductor 3D (talktofit-3d-exercises)

Código del reproductor web de [talktofit-3d-exercises](https://github.com/cihataykas/talktofit-3d-exercises),
licencia MIT ([LICENSE-talktofit.txt](LICENSE-talktofit.txt)), copiado **sin cambios** del commit revisado
`f28f0b3bc43bdb826dd366a48aceba1b00261d20` (`web/src/player/*.ts`).

| Archivo | Origen |
| --- | --- |
| `src/index.ts`, `src/asset.ts`, `src/skin.ts`, `src/paint.ts` | talktofit-3d-exercises, sin modificar |
| `src/entry.ts` | CHULETÓN: conecta el reproductor con la app (mensajes de `src/features/ejercicio-3d/protocol.ts`) |
| `LICENSE-gym3d.txt` | Licencia de las máquinas y bancos (gym3d, MIT). Debe mostrarse en la app: pantalla **Licencias** |

## Cómo se usa

- `node scripts/build-player-3d.mjs` empaqueta todo (con three.js) en
  `src/features/ejercicio-3d/player-html.generated.ts`. Ese archivo se versiona y **no se edita a mano**;
  `verify.sh` falla si no corresponde al código.
- Los datos (clips, cuerpos, equipo) NO van en la app: se suben al bucket público `ejercicios-3d`
  de Supabase con `scripts/ejercicios-3d/preparar.mjs` (ver README raíz, "Ejercicios en 3D").

## Para actualizar a una versión nueva de talktofit

1. Revisar el cambio en su repositorio (licencia y `PROVENANCE.md`).
2. Copiar `web/src/player/*.ts` aquí y cambiar el commit en este archivo y en `scripts/ejercicios-3d/preparar.mjs`.
3. `node scripts/build-player-3d.mjs`, volver a preparar y subir los datos, y correr `bash scripts/verify.sh`.
