# Prompts por etapa (copiar y pegar en la IA de código)

> Úsalos **en orden**, uno por sesión o por rama. Cada prompt ya trae alcance, archivos, límites y
> criterios de aceptación para que la IA no invente. No combines dos prompts en uno.
> Antes del primero, la IA debe haber leído `CLAUDE.md`.

## Cómo usarlos

1. Abre la IA de código en la raíz del repo (Claude Code carga `CLAUDE.md` solo; en otras pega primero el
   **Prompt 0**).
2. Pega el prompt de la etapa. Espera el **plan** (sección 7 de `CLAUDE.md`) y apruébalo o corrígelo.
3. Cuando diga "listo", exige la salida real de `bash scripts/verify.sh`.
4. Revisa en el simulador. Si algo no cuadra con el prototipo o la especificación, usa el **Prompt de corrección**.
5. Haz commit y pasa a la siguiente etapa.

Plantilla que siguen todos (útil para escribir prompts nuevos):

```
CONTEXTO: <qué parte del producto y por qué>
LEE PRIMERO: <rutas exactas>
OBJETIVO: <un resultado verificable>
ALCANCE: <lista cerrada de lo que entra>
FUERA DE ALCANCE: <lo que NO se toca>
DATOS: <tablas/columnas de docs/SCHEMA.md y funciones de core a usar>
LÍMITES: <reglas de CLAUDE.md que aplican>
ACEPTACIÓN: <checklist comprobable>
ENTREGA: plan primero; al final verify.sh + resumen.
```

---

## Prompt 0 — Arranque de sesión (para IAs que no cargan CLAUDE.md solas)

```
Lee completo CLAUDE.md, AGENTS.md, docs/DECISIONES.md y docs/SCHEMA.md de este repositorio.
Después responde SOLO con: (1) las 5 reglas que consideras más críticas para no romper el proyecto,
(2) la lista de funciones exportadas por packages/core según el código real (no según memoria),
(3) cualquier contradicción que encuentres entre esos documentos.
No escribas código todavía.
```

## Prompt 1 — Base de la app y autenticación

```
CONTEXTO: Etapa 1 del MVP. La app tiene esqueleto (apps/mobile). Falta dejarla corriendo con sesión.
LEE PRIMERO: CLAUDE.md, apps/mobile/package.json, apps/mobile/app/_layout.tsx, apps/mobile/src/lib/supabase.ts, apps/mobile/src/theme.ts, .env.example
OBJETIVO: La app corre en simulador iOS y emulador Android, con inicio de sesión (Apple, Google, correo) y redirección a onboarding si el perfil no está completo.
ALCANCE: npx expo install --fix; generar apps/mobile/src/lib/database.types.ts con supabase gen types; pantalla de acceso; guard de sesión en _layout; cerrar sesión desde Perfil.
FUERA DE ALCANCE: contenido de onboarding, pagos, salud.
DATOS: tabla profiles (docs/SCHEMA.md). Perfil "completo" = sex, birthdate y height_cm no nulos.
LÍMITES: sección 5.1 y 5.5 de CLAUDE.md. Sesión en expo-secure-store (ya configurado). Sin service_role.
ACEPTACIÓN: login y logout funcionan; usuario sin perfil completo cae en /onboarding; tipos de la base generados, no escritos a mano; verify.sh pasa.
ENTREGA: plan primero; al final verify.sh + resumen.
```

## Prompt 2 — Onboarding completo

```
CONTEXTO: Onboarding de 7 bloques. La estructura está en apps/mobile/app/onboarding/index.tsx y el servidor en supabase/functions/onboarding-complete.
LEE PRIMERO: CLAUDE.md (5.1, 5.2, 7, 8), docs/SCHEMA.md (profiles, consents, health_screenings, health_conditions, body_measurements, targets), packages/core/src/health.ts, supabase/functions/onboarding-complete/index.ts, lienzo del prototipo (pantalla "Datos corporales").
OBJETIVO: El usuario completa los bloques, acepta consentimientos, contesta PAR-Q+ y ve su plan calculado.
ALCANCE: un componente por paso en src/features/onboarding/; validación de rangos según los CHECK de la migración; índice cintura/estatura en vivo con waistToHeight; PAR-Q+ con las 7 claves de PARQ_GENERAL; pantalla de resultado con kcal/macros devueltos por la función; botón al paywall (pantalla vacía por ahora).
FUERA DE ALCANCE: textos legales (usar [TEXTO LEGAL PENDIENTE]), paywall real, preguntas de seguimiento PAR-Q+ detalladas (dejar lista de followUps visible).
DATOS: solo columnas existentes. Las respuestas de los bloques 6 y 7 que no tengan columna se guardan en estado local y se reporta qué columnas faltarían (NO crear migración sin aprobación).
LÍMITES: consentimiento datos_salud ANTES del PAR-Q+; resultado "referir" muestra aviso de valoración médica; cifras solo desde la función/core.
ACEPTACIÓN: flujo completo en simulador; sin consentimiento no avanza; con "referir" aparece el aviso; prueba de componentes para validaciones; verify.sh pasa.
ENTREGA: plan primero (incluye lista de columnas faltantes si las hay); al final verify.sh + resumen.
```

## Prompt 3 — Pantalla Hoy y nutrición

```
CONTEXTO: "Hoy" es la pantalla más usada. Existe una versión base en apps/mobile/app/(tabs)/index.tsx.
LEE PRIMERO: CLAUDE.md, docs/SCHEMA.md (targets, food_logs, foods, recipes, recipe_ingredients, meal_plans, meal_plan_slots, daily_metrics), prototipo "Hoy", supabase/seed.sql.
OBJETIVO: Metas del día, comida en curso según la hora con sus opciones de receta, y registro de comida (del plan y por búsqueda).
ALCANCE: anillo de kcal y barras (proteína, pasos, agua); slot actual desde meal_plan_slots por hora; tarjetas de receta deslizables con "por qué funciona" y etiquetas; registro del plan en un toque; búsqueda en foods (texto en español); regla de la semana desde meal_plans.rules.
FUERA DE ALCANCE: registro por foto, código de barras, generación automática del menú.
DATOS: kcal/macros de un registro = porciones × valores de foods o de recipes; si una receta no tiene macros, mostrar [DATO PENDIENTE], no calcularlos inventando.
LÍMITES: 5.5 (tokens, estados), 6 (no inventar alimentos ni recetas).
ACEPTACIÓN: con el seed, la pantalla muestra la receta de ejemplo; registrar suma a las barras; estados vacío/error/sin conexión; verify.sh pasa.
ENTREGA: plan primero; al final verify.sh + resumen.
```

## Prompt 4 — Entrenar y sesión en vivo

```
CONTEXTO: Programa funcional semanal y registro de series. Prototipo "Sesión en vivo".
LEE PRIMERO: CLAUDE.md, docs/SCHEMA.md (programs, program_sessions, session_exercises, exercises, workout_logs, set_logs, sport_sessions), packages/core/src/strength.ts y health.ts (preMatchCheck).
OBJETIVO: Ver la semana tipo, correr una sesión registrando series y registrar partidos de squash.
ALCANCE: lista de la semana; sesión en vivo con temporizador de descanso, sugerencia de carga = último peso logrado; set_logs con e1rm calculado por e1rm(); funciona sin conexión y sincroniza; registro de squash con preMatchCheck antes de guardar (si ok=false, no se registra el partido y se muestra el mensaje).
FUERA DE ALCANCE: generación automática de programas, ajuste por HRV, videos (usar video_url si existe, si no, marcador).
LÍMITES: 5.2 (squash = alta intensidad; sin pierna pesada al día siguiente: solo mostrar aviso, no reprogramar).
ACEPTACIÓN: sesión completa offline → online sin duplicados; e1rm guardado coincide con core; squash bloqueado con síntomas; verify.sh pasa.
ENTREGA: plan primero; al final verify.sh + resumen.
```

## Prompt 5 — Progreso y check-in semanal

```
CONTEXTO: Gráficas de progreso y el ajuste semanal (supabase/functions/checkin-weekly).
LEE PRIMERO: CLAUDE.md (5.2, 8), packages/core/src/adaptive.ts y su prueba, docs/SCHEMA.md (body_measurements, weekly_checkins, targets, set_logs, daily_metrics), la función checkin-weekly.
OBJETIVO: El usuario registra peso y cintura, ve tendencias y acepta o rechaza el ajuste semanal.
ALCANCE: registro de medida; gráficas de peso tendencial (trendWeight), cintura con índice, 1RM por ejercicio base; tarjeta de check-in con reason y changeKcal; aceptar → weekly_checkins.accepted = true y la meta nueva queda vigente; rechazar → se conserva la anterior; programar el cron (lunes 6:00 America/Mexico_City).
FUERA DE ALCANCE: fotos comparativas con IA, reportes PDF.
LÍMITES: nunca recalcular el ajuste en la app: viene de la función. Si se rechaza, documentar en el plan cómo se revierte la fila de targets.
ACEPTACIÓN: pruebas nuevas en core para los casos borde que encuentres; flujo aceptar/rechazar probado con datos de seed; verify.sh pasa.
ENTREGA: plan primero; al final verify.sh + resumen.
```

## Prompt 6 — Coach IA

```
CONTEXTO: Chat con la IA vía supabase/functions/coach-ai.
LEE PRIMERO: CLAUDE.md (5.3), la función coach-ai completa, docs/SCHEMA.md (ai_conversations).
OBJETIVO: Chat funcional con propuestas de cambio que el usuario aprueba.
ALCANCE: pantalla de chat; hoja de confirmación cuando proposed_changes no es null; aplicar solo cambios de tipo receta/ejercicio alternativo (los de calorías se rechazan en esta etapa y se explica por qué); límite de mensajes por día por usuario en la función.
FUERA DE ALCANCE: coach humano, voz, imágenes.
LÍMITES: no modificar ni debilitar SYSTEM_RULES; no enviar a la IA más contexto del que ya arma la función; nada de salud en logs.
ACEPTACIÓN: prueba de la función con respuestas simuladas (JSON válido, JSON inválido, error 5xx); el usuario puede rechazar una propuesta; verify.sh pasa.
ENTREGA: plan primero; al final verify.sh + resumen.
```

## Prompt 7 — Tienda (fase 1: afiliados)

```
CONTEXTO: Tienda con links de afiliado. Función store-recommendations ya existe.
LEE PRIMERO: CLAUDE.md (5.4), docs/SCHEMA.md (products, product_offers, recommendations), packages/core/src/strength.ts (shouldSuggestProduct), la función store-recommendations.
OBJETIVO: Pestaña Tienda con "Para ti", kits y ficha de producto que abre el link externo.
ALCANCE: listado desde products/product_offers; ficha con sanitary_legends visibles; etiqueta "Patrocinado" si sponsored o kind=vendedor; registrar clicked_at al abrir el link; la recomendación de Hoy aparece solo si la función devuelve "producto".
FUERA DE ALCANCE: carrito, checkout, tienda propia, vendedores.
LÍMITES: nunca compra in-app para productos; sin precios inventados (si price_mxn es null, no mostrar precio); sin promesas de salud en textos.
ACEPTACIÓN: link abre fuera de la app; leyenda visible; clic registrado; verify.sh pasa.
ENTREGA: plan primero; al final verify.sh + resumen.
```

## Prompt 8 — Integración de salud (HealthKit y Health Connect)

```
CONTEXTO: Leer pasos, sueño, FC en reposo, HRV, VO2máx y peso del reloj. El dueño usa Galaxy Watch (llega por Samsung Health → Health Connect).
LEE PRIMERO: CLAUDE.md (4, 5.1), apps/mobile/app.json (permisos ya declarados), docs/SCHEMA.md (daily_metrics, body_measurements).
OBJETIVO: Sincronización diaria a daily_metrics con permiso explícito del usuario.
ALCANCE: proponer la librería exacta para cada plataforma y ESPERAR aprobación antes de instalar; pantalla de permisos con explicación; sincronización al abrir la app y en segundo plano si la plataforma lo permite; upsert por (user_id, day); source = health_kit | health_connect.
FUERA DE ALCANCE: escribir datos al teléfono, Garmin/Whoop/Oura.
LÍMITES: no inventar nombres de paquetes ni de tipos de dato; confirmar en la documentación oficial y citarla en el plan.
ACEPTACIÓN: probado en dispositivo real Android con Galaxy Watch y en iPhone; negar permisos no rompe la app; verify.sh pasa.
ENTREGA: plan primero (con librerías propuestas y fuentes); al final verify.sh + resumen.
```

## Prompt 9 — Suscripciones y paywall

```
CONTEXTO: Cobro de la suscripción con RevenueCat.
LEE PRIMERO: CLAUDE.md (5.4), docs/SCHEMA.md (subscriptions), .env.example.
OBJETIVO: Paywall al final del onboarding, prueba gratis y control de acceso por entitlement.
ALCANCE: configurar react-native-purchases; paywall con planes mensual y anual (precios vienen de la tienda, nunca escritos en código); Edge Function webhooks/revenuecat que actualiza subscriptions (verificar firma con REVENUECAT_WEBHOOK_SECRET); bloquear funciones premium según entitlement.
FUERA DE ALCANCE: decidir precios (el dueño los configura en App Store Connect / Play Console).
LÍMITES: sin precios en código; sin compra in-app de productos físicos.
ACEPTACIÓN: compra en sandbox activa premium; webhook actualiza la tabla; restaurar compras funciona; verify.sh pasa.
ENTREGA: plan primero; al final verify.sh + resumen.
```

## Prompt 10 — Beta y publicación

```
CONTEXTO: Preparar TestFlight / prueba interna y la publicación.
LEE PRIMERO: CLAUDE.md completo, README.md.
OBJETIVO: Build de producción en EAS, beta con 30–50 usuarios y checklist de publicación.
ALCANCE: perfiles de EAS (development, preview, production); Sentry y PostHog sin datos de salud; pantalla Perfil con exportar y borrar cuenta funcionando; checklist de tiendas (capturas, descripción, etiquetas de privacidad de Apple y sección de seguridad de datos de Google) con marcadores donde falten textos del dueño.
FUERA DE ALCANCE: textos legales y de marketing finales.
LÍMITES: no publicar sin aprobación explícita del dueño.
ACEPTACIÓN: build instalable en ambos sistemas; borrar cuenta elimina datos en todas las tablas (prueba SQL); verify.sh pasa.
ENTREGA: plan primero; al final verify.sh + resumen + checklist de pendientes del dueño.
```

---

## Prompt de corrección (cuando algo salió mal)

```
Lo que entregaste no cumple: <qué viste, en qué pantalla o archivo>.
Antes de corregir: (1) explica la causa citando archivo y línea, (2) dime si viola alguna regla de CLAUDE.md,
(3) propón la corrección mínima. No toques nada fuera de esa causa. Al final, verify.sh y resumen.
```

## Prompt de auditoría (cada 2 etapas)

```
Revisa el repositorio contra CLAUDE.md sin modificar nada. Reporta en tabla:
regla | ¿se cumple? | evidencia (archivo:línea) | corrección propuesta.
Revisa en especial: tablas sin RLS, hex fuera de tokens, fórmulas fuera de packages/core,
llamadas directas a la API de Claude desde la app, datos de salud en logs, precios o textos inventados.
```
