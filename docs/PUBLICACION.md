# CHULETÓN — Beta y publicación (Etapa 10)

> Checklist para la beta interna (TestFlight / prueba interna de Google Play, 30–50 personas) y para mandar la app a
> revisión. **Nada se publica sin la aprobación explícita del dueño.**
> Marcadores: `[TEXTO LEGAL PENDIENTE]` (abogado), `[DATO PENDIENTE]` (dueño), `[VALIDAR NUTRIÓLOGO]`, `[VALIDAR ENTRENADOR]`.

---

## 1. Builds de EAS (`apps/mobile/eas.json`)

| Perfil | Para qué | Cómo se instala |
| --- | --- | --- |
| `development` | Desarrollo con recarga en vivo (`expo-dev-client`). Lo necesitan HealthKit, Health Connect, login nativo y compras | Link interno de EAS (iPhone registrado con `eas device:create`) |
| `preview` | Beta interna rápida: APK en Android, build interno en iPhone | Link interno de EAS |
| `production` | TestFlight, prueba interna de Google Play y tiendas. Sube el número de build solo (`autoIncrement`) | TestFlight / Play Console |

La versión de la app (`version` en `app.json`) y el número de build los lleva EAS (`appVersionSource: remote`).

```bash
cd apps/mobile && npx eas-cli login
```

```bash
npx eas-cli build --profile preview --platform all
```

```bash
npx eas-cli build --profile production --platform all
```

Subir a TestFlight y a la prueba interna (solo cuando el dueño lo apruebe):

```bash
npx eas-cli submit --profile production --platform ios
```

```bash
npx eas-cli submit --profile production --platform android
```

Los errores llegan a Sentry con el archivo y la línea reales: `metro.config.js` agrega un Debug ID al bundle y el
plugin de Sentry sube los mapas de código en cada build (si están `SENTRY_ORG`, `SENTRY_PROJECT` y `SENTRY_AUTH_TOKEN`).

### Variables de EAS (por entorno: development / preview / production)

Se cargan en expo.dev → proyecto → Environment variables, o con `eas env:create`. **Nunca** en el repo.

| Variable | Visibilidad | Para qué |
| --- | --- | --- |
| `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Plain text | Supabase (la llave anon es pública; la seguridad es RLS) |
| `EXPO_PUBLIC_REVENUECAT_IOS_KEY`, `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY` | Plain text | Compras |
| `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`, `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`, `EXPO_PUBLIC_GOOGLE_IOS_URL_SCHEME` | Plain text | Login con Google |
| `EXPO_PUBLIC_SENTRY_DSN` | Plain text | Errores (vacío = no se manda nada) |
| `EXPO_PUBLIC_POSTHOG_KEY`, `EXPO_PUBLIC_POSTHOG_HOST` | Plain text | Analítica (vacío = no se manda nada). Host: `https://us.i.posthog.com` o `https://eu.i.posthog.com` según la región de tu proyecto |
| `SENTRY_ORG`, `SENTRY_PROJECT` | Plain text | Subir mapas de código en el build |
| `SENTRY_AUTH_TOKEN` | **Secret** | Token de Sentry para subir mapas de código |

---

## 2. Servidor antes de la beta

- [ ] `supabase db push` (migraciones 0011, 0012 y 0013).
- [ ] Desplegar funciones: `coach-ai`, `weekly-checkin`, `store-recommendations`, `revenuecat-webhook` (`--no-verify-jwt`) y **`delete-account`** (con verificación de JWT, el valor por defecto).
- [ ] Secretos de Vault para el cron del check-in.
- [ ] Prueba de humo con una cuenta de prueba: registrarse → onboarding → Exportar mis datos (llega el JSON) → Borrar mi cuenta → la cuenta ya no entra y no queda nada suyo (consulta de la prueba `99_zz_cuenta_test.sql`, paso 4).

---

## 3. Privacidad: lo que la app manda fuera (base de las etiquetas de las tiendas)

| Destino | Qué se manda | Qué NO se manda nunca |
| --- | --- | --- |
| Supabase (nuestro servidor) | Todos los datos de la cuenta, incluida salud, con consentimiento `datos_salud` | — |
| Anthropic (coach IA, vía `coach-ai`) | Mensaje del usuario + contexto mínimo (objetivo, nivel, meta, último check-in) | Nombre, correo |
| RevenueCat / Apple / Google | Id de usuario (uuid de Supabase) y compras | Datos de salud |
| Sentry | Error técnico, dispositivo, sistema, versión, pantallas visitadas | Usuario, correo, cuerpos de peticiones, capturas de pantalla, datos de salud |
| PostHog | 6 eventos anónimos (`paywall_visto`, `compra_completada`, `plan_gratis_elegido`, `reloj_conectado`, `datos_exportados`, `cuenta_borrada`), pantallas sin ids, abrir/cerrar app | Usuario (sin `identify`), grabación de sesión, cualquier dato de salud |

La lista blanca está en `apps/mobile/src/lib/privacy-filters.ts` y la prueban `privacy-filters.test.ts`.

### 3.1 Apple — App Privacy ("Etiquetas de privacidad")

Propuesta para que la confirme el dueño con su abogado:

| Tipo de dato (App Store Connect) | ¿Se recopila? | Vinculado a la persona | Rastreo | Propósito |
| --- | --- | --- | --- | --- |
| Health & Fitness → Health | Sí (peso, cintura, PAR-Q+, condiciones, datos del reloj) | Sí | No | App Functionality |
| Health & Fitness → Fitness | Sí (entrenamientos, pasos) | Sí | No | App Functionality |
| Contact Info → Email Address | Sí (cuenta) | Sí | No | App Functionality |
| Contact Info → Name | [DATO PENDIENTE] (solo si Apple/Google lo entregan y se guarda) | Sí | No | App Functionality |
| User Content → Other User Content | Sí (mensajes al coach) | Sí | No | App Functionality |
| Identifiers → User ID | Sí | Sí | No | App Functionality |
| Purchases → Purchase History | Sí (RevenueCat) | Sí | No | App Functionality |
| Usage Data → Product Interaction | Sí (PostHog, anónimo) | No | No | Analytics |
| Diagnostics → Crash Data / Performance Data | Sí (Sentry) | No | No | App Functionality |
| Photos | No (los permisos de cámara y fotos se quitaron de `app.json` porque ninguna pantalla los usa; vuelven con la función de fotos de progreso) | — | — | — |

- [ ] App Tracking Transparency: **no aplica** (no hay rastreo entre apps ni publicidad).
- [ ] URL del Aviso de privacidad: [TEXTO LEGAL PENDIENTE]
- [ ] HealthKit: la app solo LEE; las descripciones de permiso están en `app.json` (revisar redacción: [TEXTO LEGAL PENDIENTE]).
- [ ] Borrar cuenta dentro de la app (Apple 5.1.1(v)): **sí**, Perfil → Borrar mi cuenta.

### 3.2 Google Play — Seguridad de los datos (Data safety)

| Categoría (Play Console) | Recopilado | Compartido | Opcional | Propósito |
| --- | --- | --- | --- | --- |
| Salud y ejercicio → Información de salud | Sí | No | No (núcleo de la app) | Funcionalidad |
| Salud y ejercicio → Información de ejercicio | Sí | No | Sí (reloj) | Funcionalidad |
| Información personal → Dirección de correo | Sí | No | No | Administración de la cuenta |
| Información personal → Id. de usuario | Sí | No | No | Funcionalidad, administración de la cuenta |
| Mensajes → Otros mensajes en la app (coach) | Sí | Sí, a Anthropic como proveedor (confirmar con abogado si cuenta como "compartir") [TEXTO LEGAL PENDIENTE] | Sí | Funcionalidad |
| Información financiera → Historial de compras | Sí | No | Sí | Funcionalidad |
| Actividad en la app → Interacciones | Sí (anónimo) | No | No | Analítica |
| Información y rendimiento de la app → Fallas y diagnósticos | Sí | No | No | Analítica |

- [ ] Datos cifrados en tránsito: sí (HTTPS).
- [ ] La persona puede pedir que se borren sus datos: sí (en la app) + página web para pedirlo sin la app:
  `docs/borrar-cuenta.html`. Para publicarla: GitHub → Settings → Pages → rama `main`, carpeta `/docs`. Queda en
  `https://israelasesorimss-star.github.io/chuleton/borrar-cuenta.html`. Antes llena sus marcadores (nombre del
  desarrollador, correo de privacidad, plazos) [DATO PENDIENTE] [TEXTO LEGAL PENDIENTE]
- [ ] Health Connect: formulario de permisos de Health Connect en Play Console (justificar cada uno de los 6 permisos de lectura de `app.json`) [TEXTO LEGAL PENDIENTE]
- [ ] Política de privacidad (URL): [TEXTO LEGAL PENDIENTE]

---

## 4. Ficha de la tienda

| Elemento | Estado |
| --- | --- |
| Nombre | CHULETÓN (confirmar disponibilidad en ambas tiendas) [DATO PENDIENTE] |
| Subtítulo (iOS, 30 caracteres) / descripción corta (Android, 80) | [DATO PENDIENTE] |
| Descripción larga | [DATO PENDIENTE] — sin promesas de salud ni de bajar de peso (CLAUDE.md §5.4) |
| Palabras clave (iOS, 100 caracteres) | [DATO PENDIENTE] |
| Categoría | Salud y forma física (propuesta) |
| Clasificación por edad | Cuestionario de cada tienda; la app pide 16+ (D-23) [DATO PENDIENTE] |
| Ícono 1024×1024 y gráfico destacado de Android 1024×500 | [DATO PENDIENTE] (no hay ícono en `app.json` todavía) |
| Capturas iPhone 6.9" (1320×2868) y Android teléfono | [DATO PENDIENTE] — sugeridas: Hoy, Registrar comida, Entrenar en vivo, Progreso, Coach IA, Tienda |
| URL de soporte y correo de contacto | [DATO PENDIENTE] |
| Cuenta demo para el revisor de Apple (con Premium de prueba) | [DATO PENDIENTE] |
| Notas para el revisor: productos físicos se compran fuera de la app (3.1.3(e)); la app no es dispositivo médico | Redactar con el dueño [TEXTO LEGAL PENDIENTE] |
| Suscripciones: nombres, descripciones, precios y prueba gratis en la tienda | [DATO PENDIENTE] (D-41) |

---

## 5. Beta con 30–50 personas

- [ ] Lista de testers (correos para TestFlight; grupo de Google o lista de correos para la prueba interna de Play) [DATO PENDIENTE]
- [ ] Texto de bienvenida: qué probar y cómo reportar fallas [DATO PENDIENTE]
- [ ] Sentry y PostHog con sus llaves cargadas en el entorno `production` de EAS.
- [ ] Probar en teléfonos reales: login (correo, Apple, Google), onboarding, reloj (iPhone + Galaxy Watch vía Health Connect), compra en sandbox, restaurar, exportar, borrar cuenta.
- [ ] Revisar a la semana: fallas en Sentry y abandono por pantalla en PostHog.

---

## 6. Antes de mandar a revisión (fuera del alcance de la Etapa 10)

- [ ] Textos legales finales: aviso de privacidad, términos, consentimientos, avisos de afiliados [TEXTO LEGAL PENDIENTE]
- [ ] Alimentos y recetas validados [VALIDAR NUTRIÓLOGO]; ejercicios 3D revisados [VALIDAR ENTRENADOR]
- [ ] Links de afiliado reales y kits reales (D-39)
- [ ] Licencia de uso del PAR-Q+
- [ ] RevenueCat: borrar al cliente cuando se borra la cuenta. La REST API v2 pública no muestra un endpoint para borrar clientes (revisado en el cliente oficial `RevenueCat/cli`); confirmar con RevenueCat. Mientras tanto, borrarlo a mano en su panel cuando alguien borre su cuenta [DATO PENDIENTE]
- [ ] **Aprobación explícita del dueño para publicar.**
