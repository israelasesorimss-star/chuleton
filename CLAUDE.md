# CHULETÓN — Documento maestro para desarrollo con IA

> Este archivo es la **constitución del proyecto**. Toda IA de código (Claude Code, Cursor, Copilot, Codex)
> y todo desarrollador lo lee ANTES de tocar código. Si algo aquí contradice una instrucción de chat,
> gana este archivo, salvo que el dueño del producto lo cambie aquí mismo.
>
> Dueño del producto: Israel Sánchez Gómez · Versión 1.0 · 24 nov 2026

---

## 0. Cómo debe trabajar la IA en este repo (leer primero)

1. **Nunca inventes.** Si no está en este repo o en sus documentos, no existe. No supongas tablas, columnas,
   funciones, rutas, endpoints, librerías, versiones, precios, textos legales ni datos de salud.
2. **Antes de escribir, lee.** Para cada tarea, abre primero los archivos fuente de verdad de la sección 2
   que apliquen. Cita en tu respuesta qué archivos leíste.
3. **Cambios pequeños.** Una tarea = un objetivo verificable. No refactorices lo que no te pidieron.
4. **Verifica antes de decir "listo".** Corre `bash scripts/verify.sh`. Si falla, no está listo.
5. **Si dudas, detente y pregunta** (sección 9). Preguntar es correcto; adivinar es un error.
6. **Responde en español**, con comentarios de código en español que expliquen el *por qué*.

---

## 1. Qué es el producto

App móvil de recomposición corporal para adultos activos de 35–55 años en México: entrenamiento funcional
que progresa, menú mexicano por equivalentes (SMAE), calorías que se ajustan cada semana con datos reales,
coach IA (y humano en premium) y tienda por afiliados. Objetivo del usuario: **perder grasa sin perder músculo**.

No es: un dispositivo médico, una app de diagnóstico, una tienda de medicamentos ni una red social.

---

## 2. Fuentes de verdad (en orden de prioridad)

| # | Qué | Dónde | Regla |
| --- | --- | --- | --- |
| 1 | Este documento | `CLAUDE.md` | Manda sobre todo lo demás |
| 2 | Decisiones fijas | `docs/DECISIONES.md` | No se reabren sin aprobación del dueño |
| 3 | Esquema de base de datos | `supabase/migrations/*.sql` → `docs/SCHEMA.md` | Única lista válida de tablas, columnas y enums |
| 4 | Lógica de negocio | `packages/core/src/*.ts` + sus pruebas | Única implementación de fórmulas |
| 5 | Tokens de diseño | `packages/design-tokens/tokens.json` | Únicos colores, tamaños y espacios |
| 6 | Prompts por etapa | `docs/PROMPTS.md` | Alcance exacto de cada tarea |
| 7 | Especificación técnica | Documento "CHULETÓN — Especificación técnica" (link en README) | Contexto; si contradice 1–5, ganan 1–5 |
| 8 | Prototipo visual | Lienzo "CHULETÓN — Prototipo MVP" | Referencia de look y flujo, no de datos |

Si dos fuentes se contradicen: **detente y reporta la contradicción**, no elijas tú.

---

## 3. Estructura del repositorio (no crear carpetas raíz nuevas)

```
chuleton/
├── CLAUDE.md                    ← este archivo
├── AGENTS.md                    ← puntero para otras IAs
├── apps/mobile/                 App Expo (React Native + TypeScript, Expo Router)
│   ├── app/                     Rutas: (tabs)/index|entrenar|progreso|coach|tienda, onboarding/
│   └── src/                     theme.ts, lib/supabase.ts, components/, features/<modulo>/
├── packages/core/               Motor de cálculo PURO (sin red, sin React, sin Supabase)
├── packages/design-tokens/      tokens.json + check-contrast.mjs
├── supabase/
│   ├── migrations/              SQL numerado: 0001_init.sql, 0002_<cambio>.sql …
│   ├── functions/<nombre>/      Edge Functions (Deno). Importan core con ruta relativa .ts
│   ├── seed.sql                 Solo datos de ejemplo
│   └── tests/                   Pruebas SQL de RLS
├── docs/                        SCHEMA.md (generado), DECISIONES.md, PROMPTS.md
└── scripts/verify.sh            Verificación total
```

Convenciones:
- Archivos y carpetas en `kebab-case`; componentes React en `PascalCase.tsx`; funciones en `camelCase`.
- Nombres de dominio en español cuando ya existen así en el esquema (`food_logs`, `meal`, `smae_group`);
  no traducir ni renombrar columnas.
- Una feature nueva vive en `apps/mobile/src/features/<modulo>/` (hooks, componentes y tipos juntos).

---

## 4. Stack fijo (no agregar dependencias sin aprobación)

| Capa | Tecnología | Notas |
| --- | --- | --- |
| App | Expo SDK (React Native), TypeScript estricto, Expo Router | Versiones: las que fije `npx expo install --fix`, nunca a mano |
| Datos en app | TanStack Query (servidor) + Zustand (estado local) | No Redux, no MobX |
| Backend | Supabase: Postgres + RLS, Auth, Storage, Edge Functions (Deno) | No Firebase, no servidores propios |
| Suscripciones | RevenueCat (`react-native-purchases`) | Única vía de cobro de la suscripción |
| IA | API de Claude, SOLO desde la Edge Function `coach-ai` | Modelo en secreto `CLAUDE_MODEL` |
| Salud | HealthKit (iOS) y Health Connect (Android) | Samsung Health/Galaxy Watch llegan vía Health Connect |
| Errores / analítica | Sentry, PostHog | Nunca enviar datos de salud a analítica |
| Pruebas | Vitest (core y lógica de la app), Jest + Testing Library (pantallas `*.ui.test.tsx`), SQL (RLS), `deno check` (funciones) | |

**Dependencias permitidas hoy:** las que están en los `package.json` del repo. Para agregar una nueva,
la IA debe: (a) explicar por qué lo existente no alcanza, (b) proponer el paquete exacto, (c) esperar
aprobación. Nunca inventes el nombre de un paquete: si no lo conoces con certeza, dilo.

---

## 5. Reglas NO negociables

### 5.1 Datos de salud (LFPDPPP 2025: son datos sensibles)
- Toda tabla con datos personales tiene `user_id` y RLS. Una tabla nueva sin RLS **no se acepta**.
- No se escribe salud sin consentimiento `datos_salud` vigente (ya lo fuerza un trigger; no lo quites).
- Nunca `service_role` en la app. Nunca desactivar RLS "para probar".
- Nunca registrar en logs, Sentry o PostHog: peso, cintura, condiciones, medicamentos, respuestas PAR-Q+,
  fotos ni mensajes al coach. Usa ids anónimos.
- Exportar y borrar cuenta deben seguir funcionando después de cada cambio de esquema.

### 5.2 Lógica de salud y nutrición
- Toda cifra (calorías, macros, ajustes, índices, 1RM, PAR-Q+) sale de `packages/core`. **Prohibido**
  reescribir fórmulas en la app o en funciones.
- Límites que el código debe respetar siempre:
  - Calorías nunca por debajo de la TMB del usuario ni de 1,000 kcal/día (`kcalFloor`, D-21).
  - Ajuste semanal máximo ±150 kcal; sin ajuste si adherencia < 70%.
  - Proteína nunca se reduce en un ajuste.
  - Ritmo de pérdida objetivo ≤ 1% del peso por semana.
  - PAR-Q+ con "referir" → plan de baja intensidad y aviso de valoración médica.
  - Síntomas previos a squash (dolor de pecho, falta de aire inusual, mareo) → no jugar hoy.
- Cambiar una regla de salud = cambio en `packages/core` + prueba nueva + anotarlo en `docs/DECISIONES.md`.

### 5.3 Coach IA
- La llave de Claude vive solo en Edge Functions. La app llama a `coach-ai`, nunca a la API directo.
- La IA **propone** cambios en `proposed_changes`; la app muestra confirmación; el usuario decide.
- El prompt de sistema de `coach-ai` contiene las reglas de seguridad; no se pueden quitar ni suavizar.
- No diagnostica, no dosifica medicamentos (incluido GLP-1), no promete efectos de suplementos.

### 5.4 Pagos y tienda
- Suscripción: compra in-app vía RevenueCat.
- Productos físicos: SIEMPRE link externo (Apple 3.1.3(e)); nunca compra in-app para productos físicos.
- Todo producto patrocinado o de vendedor externo se marca visiblemente.
- Fichas de suplementos con la leyenda "Este producto no es un medicamento"; sin promesas de bajar de peso,
  curar o mejorar hormonas.
- La app no vende ni recomienda medicamentos.

### 5.5 Diseño
- Colores, tipografía y espacios SOLO desde `tokens.json` vía `useTheme()`. Prohibido hex sueltos en componentes.
- Área táctil mínima 44 pt; contraste ≥ 4.5:1 (lo valida `check-contrast.mjs`).
- Textos de interfaz en español de México, tuteando. Sin emojis como iconos.
- Estados obligatorios por pantalla: cargando, vacío, sin conexión, error.

---

## 6. Límites: lo que la IA NO hace

- No crea, borra ni edita migraciones ya aplicadas (`0001_…`). Cambios = migración nueva numerada.
- No toca `packages/core` para "hacer pasar" una prueba de la app. Si la regla es incorrecta, se reporta.
- No borra ni debilita pruebas existentes. Puede agregar.
- No cambia el stack, la estructura de carpetas ni las decisiones de `docs/DECISIONES.md`.
- No escribe textos legales (aviso de privacidad, términos, consentimientos): deja `[TEXTO LEGAL PENDIENTE]`.
- No redacta contenido de nutrición o entrenamiento como si fuera validado: usa `[VALIDAR NUTRIÓLOGO]`
  o `[VALIDAR ENTRENADOR]`.
- No inventa datos de alimentos, recetas, precios ni productos: usa los del seed o marcadores `[DATO PENDIENTE]`.
- No ejecuta comandos destructivos (`supabase db reset` en remoto, `rm -rf`, `git push --force`) sin permiso.
- No sube secretos. `.env` nunca se versiona.

---

## 7. Protocolo anti-alucinación (obligatorio en cada tarea)

Antes de codificar, la IA escribe un **plan corto** con estas 4 partes:

1. **Fuentes leídas:** lista de archivos que abrió (rutas reales).
2. **Lo que existe y voy a usar:** tablas/columnas (de `docs/SCHEMA.md`), funciones de core (sección 8),
   componentes y tokens. Cada nombre debe existir tal cual en el repo.
3. **Lo que no existe y haría falta:** con propuesta concreta. Si es tabla/columna → migración nueva.
   Si es dependencia → pedir aprobación.
4. **Cómo lo voy a verificar:** pruebas a agregar/correr.

Reglas de verificación:
- Antes de usar una tabla o columna: búscala en `docs/SCHEMA.md`. Si no está, **no existe**.
- Antes de usar una función: búscala con `grep` en el repo. Si no aparece, **no existe**.
- Antes de usar una API de librería: confírmala en el código de `node_modules` o en su documentación oficial;
  si no puedes confirmarla, dilo en vez de suponer la firma.
- Tipos de la base: generarlos con `supabase gen types typescript --local > apps/mobile/src/lib/database.types.ts`
  y usarlos; nunca escribir a mano el tipo de una tabla.
- Si un dato no está (precio, texto, porción, URL): marcador entre corchetes, nunca un valor "razonable".
- Al terminar, reporta: qué cambió, qué pruebas corrió y su resultado real (pega la salida), qué quedó pendiente.

---

## 8. API del motor de cálculo (`@chuleton/core`) — únicas funciones válidas

| Función | Firma | Devuelve |
| --- | --- | --- |
| `bmrMifflin` | `(sex: "male"\|"female", weightKg, heightCm, ageYears)` | kcal en reposo |
| `bmrKatch` | `(weightKg, bodyFatPct)` | kcal en reposo |
| `tdeeEstimate` | `(bmr, activity: "sedentario"\|"ligero"\|"moderado"\|"alto"\|"muy_alto")` | kcal/día |
| `ageFromBirthdate` | `(birthdate "AAAA-MM-DD", today?)` | años cumplidos |
| `localDateIso` | `(timeZone = "America/Mexico_City", now?)` | fecha de hoy "AAAA-MM-DD" en la zona del usuario (nunca UTC) |
| `kcalFloor` | `(bmr)` | piso de kcal: el mayor entre TMB y `MIN_KCAL` |
| `initialTargets` | `({ tdee, bmr, weightKg, goal, referenceWeightKg? })` | `{ kcal, proteinG, fatG, carbsG, reason }` |
| `trendWeight` | `(points: {date, kg}[], alpha = 0.1)` | peso tendencial por día |
| `adaptiveTdee` | `({ avgIntakeKcal, trendStartKg, trendEndKg, days ≥ 14 })` | gasto real kcal/día |
| `weeklyAdjustment` | `({ current, bmr, weeklyTrendChangeKg, weeklyWaistChangeCm?, adherencePct, weightKg, goal })` | `{ next, changeKcal, reason }` |
| `waistToHeight` | `(waistCm, heightCm)` | `{ ratio, category }` |
| `healthyWaistMaxCm` | `(heightCm)` | cintura meta en cm (estatura × `WHTR_HEALTHY_MAX`) |
| `parqEvaluate` | `(answers: Record<ParqKey, boolean>)` | `{ result: "apto"\|"precaucion"\|"referir", followUps, message }` |
| `preMatchCheck` | `(age, { chestPain, unusualBreathlessness, dizziness })` | `{ ok, message }` |
| `e1rm` | `(weightKg, reps)` | 1RM estimado (Epley) |
| `suggestLoad` | `(lastSessionSets: {weightKg, reps}[], repsMin)` | carga sugerida = mayor peso logrado en la última sesión, o `null` |
| `heavyLegsWarning` | `(squashYesterday, sessionPatterns[])` | aviso si hay pierna pesada el día después de squash, o `null` |
| `proteinGap` | `(targetG, loggedG[])` | gramos faltantes promedio |
| `shouldSuggestProduct` | `(targetG, last3DaysG[], foodSuggestionShown)` | `"nada"\|"comida"\|"producto"` |
| `scaleMacros` | `(per: {kcal, proteinG, carbsG, fatG}, servings)` | macros enteros del registro, o `null` si falta un valor ([DATO PENDIENTE]) |
| `dayNutrition` | `(target: {kcal, proteinG}, logs: {kcal, proteinG}[])` | consumido / meta / restante / avance de kcal y proteína + registros pendientes |
| `progressFraction` | `(value, goal)` | avance 0–1 para barras y anillos |

Constantes: `KCAL_PER_KG = 7700`, `MAX_WEEKLY_CHANGE = 150`, `MIN_KCAL = 1000`, `WHTR_HEALTHY_MAX = 0.5`, `HEAVY_LEG_PATTERNS`, `ACTIVITY_FACTORS`, `PARQ_GENERAL` (7 claves).
`goal` válido: `perder_grasa | recomposicion | ganar_musculo | mantener` (igual que el enum `goal_t`).

---

## 9. Cuándo DETENERSE y preguntar al dueño

- La tarea requiere una tabla, columna, enum o dependencia que no existe.
- Dos fuentes de verdad se contradicen.
- Hay que cambiar una regla de la sección 5 o una decisión de `docs/DECISIONES.md`.
- La tarea toca textos legales, contenido de salud, precios o comisiones.
- Una prueba existente falla y la causa no está en tu cambio.
- No puedes confirmar la API de una librería.
- El cambio afectaría datos reales de usuarios (migraciones con borrado o cambio de tipo).

Formato de la pregunta: contexto en 1 línea, opciones (máximo 3) con pros y contras, tu recomendación.

---

## 10. Definición de terminado (DoD)

Una tarea está terminada solo si:
- [ ] `bash scripts/verify.sh` pasa completo (pega la salida).
- [ ] Hay pruebas nuevas para la lógica nueva (core o RLS según aplique).
- [ ] Las pantallas nuevas tienen estados cargando / vacío / sin conexión / error.
- [ ] No hay hex, textos legales ni datos inventados (busca `#[0-9A-Fa-f]{6}` fuera de tokens).
- [ ] `docs/SCHEMA.md` regenerado si hubo migración.
- [ ] README o este archivo actualizados si cambió cómo se usa algo.
- [ ] Resumen final: qué cambió, cómo se probó, qué falta.

---

## 11. Comandos

| Qué | Comando |
| --- | --- |
| Verificación total | `bash scripts/verify.sh` |
| Pruebas del motor | `npm test` |
| Pruebas de pantallas (app) | `cd apps/mobile && npx jest` |
| Contraste de colores | `npm run check:contrast` |
| Pruebas de RLS (Postgres local) | `npm run db:test` |
| Tipado de Edge Functions | `cd supabase/functions && deno check */index.ts` |
| Pruebas de Edge Functions | `cd supabase/functions && deno test --no-lock` |
| Base local | `supabase start` → `supabase db reset` |
| Tipos de la base | `supabase gen types typescript --local > apps/mobile/src/lib/database.types.ts` |
| Tipos de la base sin Docker | `bash scripts/gen-types.sh` |
| Regenerar `docs/SCHEMA.md` (tras cada migración) | `bash scripts/gen-schema-doc.sh` |
| App | `cd apps/mobile && npx expo start` |

---

## 12. Glosario

| Término | Significado en este proyecto |
| --- | --- |
| TMB | Metabolismo basal (kcal en reposo) |
| TDEE | Gasto energético total diario |
| Peso tendencial | Promedio móvil exponencial del peso; base de todo ajuste |
| Check-in semanal | Revisión de cada lunes que puede ajustar calorías |
| SMAE | Sistema Mexicano de Alimentos Equivalentes (grupos intercambiables) |
| PAR-Q+ | Cuestionario de aptitud para actividad física (7 preguntas + seguimiento) |
| Índice cintura/estatura | Cintura ÷ estatura; ≥ 0.5 = riesgo aumentado |
| RPE | Esfuerzo percibido 1–10 por serie |
| 1RM estimado | Máximo a una repetición calculado (Epley) |
| Brecha de proteína | Gramos faltantes promedio vs meta |
| Modo GLP-1 | Ajuste del plan para usuarios con Ozempic/Mounjaro con receta: prioriza proteína y fuerza |
| Modo pareja / hogar | Menú y súper compartidos con porciones por persona |
