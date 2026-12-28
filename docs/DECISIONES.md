# Decisiones fijas (ADR)

> Cada decisión aquí está **cerrada**. Una IA o desarrollador no la cambia; propone un cambio al dueño
> con contexto, opciones y recomendación. Si se aprueba, se agrega una decisión nueva que reemplaza a la anterior
> (no se borra la vieja: se marca "Reemplazada por D-XX").

| ID | Fecha | Decisión | Por qué | Estado |
| --- | --- | --- | --- | --- |
| D-01 | 2026-11-24 | Usuario objetivo: adultos activos 35–55 años en México | Hueco de mercado: fuerza + nutrición mexicana + tamizaje | Vigente |
| D-02 | 2026-11-24 | Stack: Expo (React Native, TS) + Supabase + RevenueCat | Un código para iOS/Android; Postgres con RLS para datos sensibles | Vigente |
| D-03 | 2026-11-24 | iPhone primero; Android en fase 2 (se cotiza también lanzamiento conjunto) | iOS concentra el gasto en apps; pendiente revisar por Galaxy Watch del dueño | Vigente, en revisión |
| D-04 | 2026-11-24 | Toda lógica de cálculo vive en `packages/core`, compartida app/servidor | Un solo resultado para la misma entrada; probado | Vigente |
| D-05 | 2026-11-24 | Calorías iniciales: Mifflin-St Jeor (Katch-McArdle si hay % grasa) × factor de actividad | Ecuación más usada; se recalibra con datos reales | Vigente |
| D-06 | 2026-11-24 | Ajuste semanal por peso tendencial y cintura; máx. ±150 kcal; nunca bajo TMB; sin ajuste con adherencia < 70% | Seguridad y estabilidad | Vigente |
| D-07 | 2026-11-24 | Proteína por objetivo: 1.8 g/kg perder grasa, 1.7 recomposición, 1.6 ganar músculo, 1.4 mantener (rango ISSN 1.4–2.0) | Conservar músculo en déficit | Vigente |
| D-08 | 2026-11-24 | Tamizaje PAR-Q+ obligatorio antes de entrenar; repetir cada 12 meses | Estándar mínimo de seguridad | Vigente |
| D-09 | 2026-11-24 | Datos de salud = sensibles (LFPDPPP 2025): consentimiento expreso, RLS, exportar/borrar | Ley y confianza | Vigente |
| D-10 | 2026-11-24 | Base de alimentos propia (SMAE + marcas mexicanas), validada por nutriólogo | Precisión local; evitar datos capturados por usuarios | Vigente |
| D-11 | 2026-11-24 | Coach IA con Claude vía Edge Function; propone, el usuario aprueba | Seguridad y control | Vigente |
| D-12 | 2026-11-24 | Coach humano solo en plan premium | Modelo de ingresos | Vigente |
| D-13 | 2026-11-24 | Tienda: fase 1 afiliados, fase 2 marca propia, fase 3 vendedores verificados | Arranque sin inventario | Vigente |
| D-14 | 2026-11-24 | Productos físicos se cobran fuera de la compra in-app | Apple 3.1.3(e) | Vigente |
| D-15 | 2026-11-24 | La app no vende, recomienda ni dosifica medicamentos (incluido GLP-1) | Regulación y seguridad | Vigente |
| D-16 | 2026-11-24 | Posicionamiento: bienestar, no diagnóstico (evitar ser software como dispositivo médico) | Evitar registro COFEPRIS | Vigente |
| D-17 | 2026-11-24 | Identidad visual "brasa y carbón", modo oscuro por defecto | Uso en gimnasio, temprano | Vigente |
| D-18 | 2026-11-24 | Squash cuenta como sesión de alta intensidad, con chequeo de síntomas previo en ≥ 40 años | Riesgo cardiovascular documentado | Vigente |
| D-19 | 2026-12-01 | Expo SDK 58 (React Native 0.88, React 19.3) en lugar del SDK 52 del repo base | El SDK 52 estaba 6 versiones atrás; migrar antes de construir es barato. Versiones fijadas por `expo install` (tabla oficial del SDK) | Vigente |
| D-20 | 2026-12-01 | Login nativo: `expo-apple-authentication` + `@react-native-google-signin/google-signin` con `signInWithIdToken` de Supabase; además correo y contraseña | Experiencia nativa; Apple exige su botón si se ofrece Google en iOS. Requiere *dev build* (no Expo Go) | Vigente |
| D-21 | 2026-12-01 | Piso absoluto de 1,000 kcal/día además de la TMB (`MIN_KCAL`, `kcalFloor` en `packages/core`), en metas iniciales y ajuste semanal | Para personas pequeñas la TMB puede ser < 1,000 (ej. mujer 150 cm/45 kg ≈ 952) y la meta rompía el CHECK de `targets`; se elige el piso más conservador. [VALIDAR NUTRIÓLOGO] | Vigente |
| D-22 | 2026-12-01 | Consentimientos como PRIMER paso del onboarding, antes del objetivo y de cualquier dato de salud | La especificación los ponía al final y `PROMPTS.md` antes del PAR-Q+; peso y cintura ya son datos de salud (LFPDPPP). Decisión del dueño | Vigente |
| D-23 | 2026-12-01 | Edad permitida en el onboarding: 16 a 100 años | Decisión del dueño. 16–17 años: consentimiento de padre/madre/tutor [TEXTO LEGAL PENDIENTE]; fórmulas de calorías y proteína pensadas para adultos [VALIDAR NUTRIÓLOGO] | Vigente, con pendientes |
| D-24 | 2026-12-02 | Las cifras de `recipes` (kcal, proteína, carbohidrato, grasa) son POR PORCIÓN; un registro = porciones × cifras (`scaleMacros`) | Decisión del dueño; formato más común en recetarios. Confirmar con el nutriólogo al capturar las recetas reales | Vigente |
| D-25 | 2026-12-02 | Búsqueda de alimentos sin acentos ni mayúsculas con la función `search_foods` (extensión `unaccent`, migración 0004) | "atun" debe encontrar "Atún"; la búsqueda corre en el servidor con los permisos del usuario (RLS) | Vigente |
| D-26 | 2026-12-02 | `react-native-svg` aprobado para gráficas (Etapa 5) | Librería estándar de Expo para dibujo vectorial; versión fijada por la tabla del SDK 58 | Vigente |
| D-27 | 2026-12-02 | Entrenamiento sin conexión: cola local en `expo-secure-store` (cifrada) + ids UUID generados en el teléfono + upsert por id al sincronizar | Sin dependencias nuevas; reintentar nunca duplica. Límite: si la app se cierra a mitad de sesión, las series quedan guardadas y se suben, pero la pantalla no retoma la sesión (mejora futura) | Vigente |
| D-28 | 2026-12-06 | El cron del check-in procesa a TODOS los usuarios con perfil completo y meta | PROVISIONAL hasta el paywall (Etapa 9): hoy no hay suscripciones y el filtro anterior dejaba el check-in sin usuarios | Reemplazada por D-30 |
| D-29 | 2026-12-06 | Check-in semanal = PROPUESTA en `weekly_checkins`; la meta nueva solo se crea al aceptar (`decide_checkin`, migración 0005). Rechazar no deja nada que revertir | Cumple "el usuario decide" (Etapa 5) y evita metas cambiadas sin consentimiento | Vigente |
| D-30 | 2026-12-06 | El check-in semanal es para TODOS los usuarios (no solo premium) | Decisión del dueño: el ajuste semanal es parte del valor base del producto | Vigente |
| D-31 | 2026-12-06 | Límite del coach IA: 20 mensajes por usuario por día (secreto `COACH_DAILY_LIMIT`), contado en `coach_usage` que el usuario no puede modificar | Controla costo y abuso. Confirmado por el dueño (2026-12-06); puede variar por plan en la Etapa 9 | Vigente |
| D-32 | 2026-12-06 | El coach recibe el historial de la MISMA conversación (últimos 20 mensajes) además del contexto mínimo (objetivo, nivel, meta, último check-in) | Sin historial el chat no recuerda lo que acabas de decir. No se agrega ningún dato de salud nuevo. Confirmado por el dueño (2026-12-06) | Vigente |
| D-33 | 2026-12-06 | coach-ai usa el SDK oficial de Anthropic (`@anthropic-ai/sdk` 1.11.0), salidas estructuradas JSON y respaldo del lado del servidor ante rechazos (`fallbacks: "default"`); modelo por defecto `claude-opus-5-5` (secreto `CLAUDE_MODEL`) | Respuestas siempre en el formato esperado y sin `fetch` a mano; el modelo se cambia sin tocar código | Vigente |
| D-34 | 2026-12-06 | Si el modelo falla, el mensaje NO cuenta para el límite diario: coach-ai lo devuelve con `coach_refund_quota` (solo el servidor puede, migración 0007) | Decisión del dueño: un error nuestro o de Anthropic no debe costarle al usuario | Vigente |
| D-35 | 2026-12-06 | Tienda: el clic se registra con `record_offer_click` (migración 0008), que reutiliza la recomendación de "Para ti" o crea una con `reason = 'tienda'`; `store-recommendations` no duplica recomendaciones de las últimas 24 h y solo cuenta días COMPLETOS (sin el de hoy) en la zona del usuario | Medir clic sin dar permiso de escribir columnas arbitrarias; la base decide "patrocinado", no la app | Vigente |
| D-36 | 2026-12-06 | "Ya se sugirió comida" se guarda en el teléfono (`expo-secure-store`) y vale 7 días; después la regla vuelve a empezar por comida | No hay columna para eso y no es dato de salud; evita migración. Si se quiere entre dispositivos, migración nueva. Texto de la sugerencia: [VALIDAR NUTRIÓLOGO] | Vigente |
| D-37 | 2026-12-06 | Kits de la Tienda: PENDIENTES. No existe modelo de kits en la base; la sección muestra [DATO PENDIENTE] | No inventar tablas (CLAUDE.md §0). Requiere decisión del dueño | Pendiente |
| D-38 | 2026-12-28 | Ejercicios en 3D con talktofit-3d-exercises (MIT, commit `f28f0b3`): reproductor web dentro de `react-native-webview` 14.0.1 (versión de Expo SDK 58); `three` 0.188.0 y `esbuild` solo para empaquetarlo (devDependencies). Datos en el bucket público `ejercicios-3d` (migración 0009) y `exercises.model_3d` | Aprobado por el dueño (opción WebView). Igual en iOS y Android, sin módulo nativo ni subir el mínimo a iOS 18. El HTML va dentro de la app; el WebView solo descarga datos de Supabase (CSP). Movimientos y errores generados por IA: [VALIDAR ENTRENADOR]. Licencias de talktofit, gym3d y three.js visibles en la app | Vigente |
