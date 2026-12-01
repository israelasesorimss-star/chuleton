# Instrucciones para agentes de IA (Cursor, Codex, Copilot, otros)

Lee **`CLAUDE.md`** completo antes de cualquier cambio: es el documento maestro de este repositorio
(reglas no negociables, límites, protocolo anti-alucinación, API del motor y definición de terminado).

Resumen mínimo:
1. Solo existen las tablas/columnas de `docs/SCHEMA.md` y las funciones de `packages/core`.
2. Toda cifra de salud o nutrición sale de `packages/core`; nunca reescribas fórmulas.
3. No cambies stack, estructura ni `docs/DECISIONES.md` sin aprobación.
4. Datos faltantes → marcador `[DATO PENDIENTE]`, nunca un valor inventado.
5. Antes de decir "listo": `bash scripts/verify.sh` y pega la salida.
6. Las tareas, una por una, están en `docs/PROMPTS.md`.
