# CHULETÓN — repositorio base

App móvil de recomposición corporal para adultos activos en México: entrenamiento funcional,
nutrición mexicana por equivalentes, ajuste semanal de calorías, coach IA + humano y tienda.

**Antes de tocar código lee `CLAUDE.md`** (documento maestro: reglas, límites, protocolo anti-alucinación).
Las tareas paso a paso están en `docs/PROMPTS.md`; las decisiones cerradas en `docs/DECISIONES.md`;
el esquema real en `docs/SCHEMA.md`. Verificación total: `bash scripts/verify.sh`.

Especificación completa: https://claude.ai/artifact/PTgGhc9DacY3N6tSZQpiJG · Prototipo: https://claude.ai/artifact/G3Dt8kaN5QHY3J14Pn7ndW

## Qué hay aquí

```
chuleton/
├── apps/mobile/                 App Expo (React Native + TypeScript, Expo Router)
│   ├── app/(tabs)/              Hoy · Entrenar · Progreso · Coach · Tienda
│   ├── app/onboarding/          Flujo de 7 bloques (estructura)
│   └── src/                     Tema (tokens) y cliente Supabase
├── CLAUDE.md / AGENTS.md      Documento maestro para IA y desarrolladores
├── docs/                      SCHEMA.md (generado), DECISIONES.md, PROMPTS.md
├── scripts/verify.sh          Verificación total (pruebas + reglas del documento maestro)
├── packages/core/               Motor de cálculo compartido (app + servidor) — CON PRUEBAS
│   ├── src/energy.ts            TMB (Mifflin, Katch), TDEE, edad
│   ├── src/targets.ts           Metas iniciales: kcal, proteína, grasa, carbs
│   ├── src/adaptive.ts          Peso tendencial, TDEE adaptativo, ajuste semanal
│   ├── src/health.ts            Cintura/estatura, PAR-Q+, chequeo previo a squash
│   └── src/strength.ts          1RM estimado, brecha de proteína, regla de tienda
├── packages/design-tokens/      Colores, tipografía, espaciado + verificador de contraste
└── supabase/
    ├── migrations/              0001_init (32 tablas, RLS, consentimiento) · 0002 fix RLS · 0003 estilo de vida · 0004 búsqueda sin acentos · 0005 check-in propuesto + cron · 0006 coach (límite diario, aplicar propuestas) · 0007 reembolso del coach
    ├── seed.sql                 Ejercicios, alimentos, receta y productos de ejemplo
    ├── seed-dev-plan.sql        Plan semanal de prueba para un usuario local (solo desarrollo)
    ├── seed-dev-program.sql     Programa de entrenamiento de prueba (solo desarrollo)
    ├── functions/               onboarding-complete · checkin-weekly · coach-ai · store-recommendations
    └── tests/                   Pruebas de seguridad (RLS) en Postgres local
```

## Estado verificado

| Pieza | Estado |
| --- | --- |
| Motor de cálculo | 47 pruebas pasan; tipado estricto sin errores |
| Base de datos | Migraciones 0001–0013 + seed corren en Postgres 16 (UTF-8); 89 pruebas (RLS, onboarding, estilo de vida, Hoy, búsqueda, Entrenar, check-in, coach, suscripciones, datos del reloj, ejercicios 3D, kits, tienda, exportar y borrar cuenta) pasan |
| Tokens de diseño | 18 combinaciones de color cumplen contraste ≥ 4.5:1 |
| Edge Functions | 6 funciones (incluye el webhook de RevenueCat y borrar cuenta); `deno check` + 41 pruebas `deno test` (check-in, coach, webhook de RevenueCat, borrar cuenta y recomendaciones de tienda con respuestas simuladas); coach-ai con el SDK oficial de Anthropic. Falta probarlas con `supabase functions serve` y una llave real |
| App móvil | SDK 58; acceso, onboarding, Hoy, Entrenar, Progreso, Coach IA (chat con propuestas que el usuario aplica o rechaza), Tienda (afiliados y kits, compra siempre fuera de la app) ejercicios en 3D (WebView) y datos del reloj (HealthKit / Health Connect, solo lectura) suscripción (paywall con RevenueCat, Premium = Coach IA y Entrenar), exportar y borrar cuenta, y Sentry / PostHog sin datos de salud; tipado + 95 pruebas de lógica + 96 de pantallas; bundle iOS/Android arma. Falta probar en teléfono real con Supabase real (los datos del reloj necesitan development build) |

## Cómo arrancar (para el desarrollador)

1. Instalar Node 20+, Supabase CLI y Expo (EAS CLI).
2. `npm install` en la raíz.
3. `npm test` (motor) · `npm run check:contrast` (colores) · `npm run db:test` (base de datos).
   Tipos de la base: `supabase gen types typescript --local > apps/mobile/src/lib/database.types.ts`
   (con Docker) o `bash scripts/gen-types.sh` (sin Docker: Postgres local + CLI de Supabase).
   Tras cada migración: `bash scripts/gen-schema-doc.sh` regenera `docs/SCHEMA.md`.
4. `supabase start` → `supabase db reset` (aplica migración + seed).
   Para ver la pantalla Hoy con datos: regístrate en la app local, termina el onboarding y corre
   `psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" -v email='tu@correo.com' -f supabase/seed-dev-plan.sql`
   (crea tu plan de la semana con las recetas de ejemplo; solo desarrollo).
   Para Entrenar: igual con `-f supabase/seed-dev-program.sql` (programa de ejemplo de 2 sesiones).
5. Copiar la sección "App móvil" de `.env.example` a `apps/mobile/.env` y llenar URL, llave anon e IDs de Google.
6. `cd apps/mobile && npx expo install --fix && npx expo run:ios` (o `run:android`). El login nativo de Apple/Google
   necesita un *dev build*; no funciona en Expo Go.
7. Secretos del servidor: `supabase secrets set ANTHROPIC_API_KEY=... CLAUDE_MODEL=claude-opus-5-5 COACH_DAILY_LIMIT=20`.
   La llave se crea en console.anthropic.com (API Keys) y SOLO va en los secretos de Supabase, nunca en la app ni en el repo.
8. Programar el check-in semanal (lunes 6:00 hora de México = 12:00 UTC). La migración `0005` crea el cron
   si el proyecto tiene `pg_cron` y `pg_net`. Solo falta guardar en **Vault** (SQL Editor de Supabase) la URL del
   proyecto y la llave de servicio, que NUNCA van en el repositorio:
   `select vault.create_secret('https://TU-PROYECTO.supabase.co', 'project_url');`
   `select vault.create_secret('TU_SERVICE_ROLE_KEY', 'service_role_key');`
   Revisar con `select * from cron.job;` (debe aparecer `checkin-weekly-lunes-6am-mx`).

## Ejercicios en 3D (talktofit-3d-exercises)

La sesión en vivo muestra "Ver cómo se hace (3D)" en los ejercicios con `exercises.model_3d`. El reproductor va
dentro de la app; los datos (~11 MB para los 10 ejercicios del seed) viven en el bucket público `ejercicios-3d`
(migración 0009). Para subirlos (una vez, y cada vez que cambie la lista `model_3d` de `supabase/seed.sql`):

```bash
git clone https://github.com/cihataykas/talktofit-3d-exercises.git /tmp/talktofit
```

```bash
git -C /tmp/talktofit checkout f28f0b3bc43bdb826dd366a48aceba1b00261d20
```

```bash
node scripts/ejercicios-3d/preparar.mjs --upstream /tmp/talktofit --out /tmp/ejercicios-3d
```

```bash
supabase storage cp -r /tmp/ejercicios-3d ss:///ejercicios-3d --remote --jobs 4
```

(La subida usa tu sesión del CLI de Supabase: nunca pongas la llave de servicio en el repo. Revisa la ruta destino
con `supabase storage cp --help` si tu versión del CLI difiere.) Para agregar un ejercicio: su id del catálogo de
talktofit en la lista `model_3d` del seed, las traducciones que falten en `scripts/ejercicios-3d/traducciones.json`,
y volver a preparar y subir. Más detalle en `apps/mobile/player/README.md`.

## Datos del reloj (HealthKit / Health Connect)

En Perfil › "Datos del reloj" el usuario conecta Salud (iPhone) o Health Connect (Android; el Galaxy Watch llega por
Samsung Health). La app **solo lee** pasos, sueño, FC en reposo, HRV, VO2máx y peso, y sincroniza los últimos 7 días al
abrirla. Negar permisos no rompe nada. Estas librerías son módulos nativos: **no funcionan en Expo Go**, necesitas un
build instalable (perfil `preview` de `apps/mobile/eas.json`; antes, carga `EXPO_PUBLIC_SUPABASE_URL` y
`EXPO_PUBLIC_SUPABASE_ANON_KEY` en las variables de EAS del proyecto):

```bash
cd apps/mobile && npx eas build --profile preview --platform android
```

```bash
cd apps/mobile && npx eas build --profile preview --platform ios
```

(iPhone requiere cuenta de Apple Developer y que el App ID tenga HealthKit activado. En Android, el teléfono necesita
Health Connect instalado y Samsung Health configurado para compartir con Health Connect.) Prueba de aceptación:
conectar, negar permisos, volver a conectar, revisar que los pasos aparezcan en Hoy y el peso en Progreso.

## Suscripción (RevenueCat)

Plan gratis real + **Premium** (Coach IA y Entrenar), D-41. Precios y prueba gratis los defines **en la tienda**; la app
solo muestra lo que la tienda manda. Para activarlo:

1. App Store Connect y Play Console: crea las suscripciones mensual y anual (con su prueba gratis como oferta
   introductoria).
2. RevenueCat: proyecto con las dos apps, entitlement con identificador `premium`, y una *offering* "current" con los
   paquetes mensual y anual. Pon las llaves públicas en `apps/mobile/.env` (`EXPO_PUBLIC_REVENUECAT_IOS_KEY`,
   `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY`) y en las variables de EAS.
3. Secretos del servidor (valor de Authorization: uno largo al azar; llave secreta **v2**):

```bash
supabase secrets set REVENUECAT_WEBHOOK_SECRET=... REVENUECAT_PROJECT_ID=proj... REVENUECAT_SECRET_API_KEY=sk_...
```

```bash
supabase functions deploy revenuecat-webhook --no-verify-jwt
```

4. RevenueCat → Integrations → Webhooks: URL `https://TU-PROYECTO.supabase.co/functions/v1/revenuecat-webhook` y el
   mismo valor de Authorization. Manda el evento de prueba (debe responder 200).
5. Prueba de aceptación en sandbox: comprar activa Premium, la fila aparece en `subscriptions`, "Restaurar compras"
   funciona en un teléfono nuevo, y al vencer se bloquean Coach y Entrenar.

En desarrollo **sin** llaves de RevenueCat la app no bloquea pantallas (para poder probarla), pero `coach-ai` sí exige
suscripción: para probar el coach, inserta una fila en `subscriptions` desde el SQL editor.

## Beta y publicación

Perfiles de EAS, variables, etiquetas de privacidad de Apple, seguridad de datos de Google y ficha de la tienda:
**[docs/PUBLICACION.md](docs/PUBLICACION.md)**. Exportar y borrar cuenta están en Perfil (D-42); para que borrar
funcione hay que desplegar la función:

```bash
supabase functions deploy delete-account
```

Sentry y PostHog solo se activan si pones `EXPO_PUBLIC_SENTRY_DSN` / `EXPO_PUBLIC_POSTHOG_KEY` y
`EXPO_PUBLIC_POSTHOG_HOST`; lo que pueden recibir está en una lista blanca (`apps/mobile/src/lib/privacy-filters.ts`).

Página pública para pedir el borrado sin la app (la pide Google Play): `docs/borrar-cuenta.html`, se publica con
GitHub Pages (ver `docs/PUBLICACION.md` §3.2).

## Antes de producción

- Reemplazar alimentos y recetas de ejemplo por la base validada por nutriólogo(a).
- Ejercicios 3D: que un entrenador revise las animaciones, los errores de técnica y su traducción ([VALIDAR ENTRENADOR]).
- Licencia de uso del PAR-Q+.
- Aviso de privacidad, términos y textos de consentimiento revisados por abogado.
- Probar los datos del reloj en iPhone y en Android con Galaxy Watch (ver "Datos del reloj").
- Configurar RevenueCat y probar compras en sandbox (ver "Suscripción").
- Pagos de productos físicos SIEMPRE fuera de la compra in-app (Apple 3.1.3(e)).
- Tienda: reemplazar las URLs `example.com` del seed por los links de afiliado reales; aviso de enlaces de afiliado
  [TEXTO LEGAL PENDIENTE]; definir el contenido real de los kits (D-39, el seed trae uno de ejemplo); revisar con abogado/COFEPRIS la descripción de la creatina del seed
  ("Apoya el rendimiento…"), que es una declaración de beneficio.
