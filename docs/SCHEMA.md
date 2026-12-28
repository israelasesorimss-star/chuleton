# Referencia del esquema (generada de la base real)

> Generado automáticamente desde `supabase/migrations/`. NO editar a mano.
> Si una tabla o columna no aparece aquí, NO existe. Para cambiarla: nueva migración + regenerar este archivo.

## `ai_conversations`

| Columna | Tipo | Nulo | Default |
| --- | --- | --- | --- |
| `id` | uuid | no | gen_random_uuid() |
| `user_id` | uuid | no |  |
| `messages` | jsonb | no | '[]'::jsonb |
| `summary` | text | sí |  |
| `proposed_changes` | jsonb | sí |  |
| `created_at` | timestamp with time zone | no | now() |
| `updated_at` | timestamp with time zone | no | now() |

## `audit_log`

| Columna | Tipo | Nulo | Default |
| --- | --- | --- | --- |
| `id` | bigint | no |  |
| `actor_id` | uuid | sí |  |
| `subject_id` | uuid | sí |  |
| `table_name` | text | no |  |
| `action` | text | no |  |
| `at` | timestamp with time zone | no | now() |

## `body_measurements`

| Columna | Tipo | Nulo | Default |
| --- | --- | --- | --- |
| `id` | uuid | no | gen_random_uuid() |
| `user_id` | uuid | no |  |
| `measured_on` | date | no |  |
| `weight_kg` | numeric | sí |  |
| `waist_cm` | numeric | sí |  |
| `body_fat_pct` | numeric | sí |  |
| `muscle_mass_kg` | numeric | sí |  |
| `photo_front_path` | text | sí |  |
| `photo_side_path` | text | sí |  |
| `source` | source_t | no | 'manual'::source_t |
| `created_at` | timestamp with time zone | no | now() |

## `coach_assignments`

| Columna | Tipo | Nulo | Default |
| --- | --- | --- | --- |
| `coach_id` | uuid | no |  |
| `client_id` | uuid | no |  |
| `active` | boolean | no | true |
| `since` | date | no | CURRENT_DATE |

## `coach_usage`

| Columna | Tipo | Nulo | Default |
| --- | --- | --- | --- |
| `user_id` | uuid | no |  |
| `day` | date | no |  |
| `messages` | integer | no | 0 |

## `consents`

| Columna | Tipo | Nulo | Default |
| --- | --- | --- | --- |
| `id` | uuid | no | gen_random_uuid() |
| `user_id` | uuid | no |  |
| `kind` | consent_t | no |  |
| `version` | text | no |  |
| `accepted_at` | timestamp with time zone | no | now() |
| `revoked_at` | timestamp with time zone | sí |  |

## `daily_metrics`

| Columna | Tipo | Nulo | Default |
| --- | --- | --- | --- |
| `user_id` | uuid | no |  |
| `day` | date | no |  |
| `steps` | integer | sí |  |
| `sleep_min` | integer | sí |  |
| `resting_hr` | integer | sí |  |
| `hrv_ms` | numeric | sí |  |
| `vo2max` | numeric | sí |  |
| `water_ml` | integer | sí |  |
| `source` | source_t | no | 'health_kit'::source_t |
| `updated_at` | timestamp with time zone | no | now() |

## `exercises`

| Columna | Tipo | Nulo | Default |
| --- | --- | --- | --- |
| `id` | uuid | no | gen_random_uuid() |
| `name` | text | no |  |
| `pattern` | text | no |  |
| `equipment` | _text | no | '{}'::text[] |
| `muscles` | _text | no | '{}'::text[] |
| `level` | level_t | no | 'principiante'::level_t |
| `video_url` | text | sí |  |
| `cues` | text | sí |  |
| `model_3d` | text | sí |  |

## `food_logs`

| Columna | Tipo | Nulo | Default |
| --- | --- | --- | --- |
| `id` | uuid | no | gen_random_uuid() |
| `user_id` | uuid | no |  |
| `logged_on` | date | no |  |
| `meal` | meal_t | no |  |
| `food_id` | uuid | sí |  |
| `recipe_id` | uuid | sí |  |
| `servings` | numeric | no | 1 |
| `method` | log_method_t | no | 'busqueda'::log_method_t |
| `kcal` | integer | sí |  |
| `protein_g` | integer | sí |  |
| `carbs_g` | integer | sí |  |
| `fat_g` | integer | sí |  |
| `created_at` | timestamp with time zone | no | now() |

## `foods`

| Columna | Tipo | Nulo | Default |
| --- | --- | --- | --- |
| `id` | uuid | no | gen_random_uuid() |
| `name` | text | no |  |
| `brand` | text | sí |  |
| `barcode` | text | sí |  |
| `smae_group` | smae_group_t | no |  |
| `portion_desc` | text | no |  |
| `portion_g` | numeric | sí |  |
| `kcal` | numeric | no |  |
| `protein_g` | numeric | no |  |
| `carbs_g` | numeric | no |  |
| `fat_g` | numeric | no |  |
| `fiber_g` | numeric | sí |  |
| `country` | text | no | 'MX'::text |
| `verified` | boolean | no | false |
| `created_at` | timestamp with time zone | no | now() |

## `health_conditions`

| Columna | Tipo | Nulo | Default |
| --- | --- | --- | --- |
| `id` | uuid | no | gen_random_uuid() |
| `user_id` | uuid | no |  |
| `condition` | text | sí |  |
| `medication` | text | sí |  |
| `uses_glp1` | boolean | no | false |
| `notes` | text | sí |  |
| `created_at` | timestamp with time zone | no | now() |

## `health_screenings`

| Columna | Tipo | Nulo | Default |
| --- | --- | --- | --- |
| `id` | uuid | no | gen_random_uuid() |
| `user_id` | uuid | no |  |
| `answers` | jsonb | no |  |
| `result` | parq_t | no |  |
| `taken_at` | timestamp with time zone | no | now() |
| `valid_until` | date | no | (CURRENT_DATE + 365) |

## `household_members`

| Columna | Tipo | Nulo | Default |
| --- | --- | --- | --- |
| `household_id` | uuid | no |  |
| `user_id` | uuid | no |  |
| `role` | text | no | 'miembro'::text |

## `households`

| Columna | Tipo | Nulo | Default |
| --- | --- | --- | --- |
| `id` | uuid | no | gen_random_uuid() |
| `name` | text | no |  |
| `owner_id` | uuid | no |  |
| `created_at` | timestamp with time zone | no | now() |

## `kit_items`

| Columna | Tipo | Nulo | Default |
| --- | --- | --- | --- |
| `kit_id` | uuid | no |  |
| `product_id` | uuid | no |  |
| `position` | integer | no | 0 |
| `note` | text | sí |  |

## `kits`

| Columna | Tipo | Nulo | Default |
| --- | --- | --- | --- |
| `id` | uuid | no | gen_random_uuid() |
| `slug` | text | no |  |
| `name` | text | no |  |
| `description` | text | sí |  |
| `position` | integer | no | 0 |
| `active` | boolean | no | true |
| `created_at` | timestamp with time zone | no | now() |

## `lifestyle_profiles`

| Columna | Tipo | Nulo | Default |
| --- | --- | --- | --- |
| `user_id` | uuid | no |  |
| `family_history` | text | sí |  |
| `sports` | text | sí |  |
| `usual_daily_steps` | integer | sí |  |
| `work_type` | text | sí |  |
| `meal_times` | text | sí |  |
| `who_cooks` | text | sí |  |
| `food_restrictions` | text | sí |  |
| `food_budget_note` | text | sí |  |
| `sleep_hours` | numeric | sí |  |
| `stress_1_10` | integer | sí |  |
| `devices` | _text | no | '{}'::text[] |
| `created_at` | timestamp with time zone | no | now() |
| `updated_at` | timestamp with time zone | no | now() |

## `meal_plan_slots`

| Columna | Tipo | Nulo | Default |
| --- | --- | --- | --- |
| `id` | uuid | no | gen_random_uuid() |
| `plan_id` | uuid | no |  |
| `meal` | meal_t | no |  |
| `at_time` | time without time zone | sí |  |
| `recipe_ids` | _uuid | no | '{}'::uuid[] |
| `scale_by_user` | jsonb | sí |  |

## `meal_plans`

| Columna | Tipo | Nulo | Default |
| --- | --- | --- | --- |
| `id` | uuid | no | gen_random_uuid() |
| `user_id` | uuid | sí |  |
| `household_id` | uuid | sí |  |
| `week_start` | date | no |  |
| `rules` | _text | no | '{}'::text[] |
| `created_at` | timestamp with time zone | no | now() |

## `messages`

| Columna | Tipo | Nulo | Default |
| --- | --- | --- | --- |
| `id` | uuid | no | gen_random_uuid() |
| `thread_user` | uuid | no |  |
| `sender_id` | uuid | no |  |
| `body` | text | no |  |
| `attachment_path` | text | sí |  |
| `created_at` | timestamp with time zone | no | now() |

## `product_offers`

| Columna | Tipo | Nulo | Default |
| --- | --- | --- | --- |
| `id` | uuid | no | gen_random_uuid() |
| `product_id` | uuid | no |  |
| `kind` | offer_t | no |  |
| `vendor_id` | uuid | sí |  |
| `url` | text | no |  |
| `price_mxn` | numeric | sí |  |
| `sponsored` | boolean | no | false |
| `active` | boolean | no | true |

## `products`

| Columna | Tipo | Nulo | Default |
| --- | --- | --- | --- |
| `id` | uuid | no | gen_random_uuid() |
| `name` | text | no |  |
| `category` | text | no |  |
| `description` | text | sí |  |
| `sanitary_legends` | _text | no | '{"Este producto no es un medicamento"}'… |
| `image_path` | text | sí |  |
| `active` | boolean | no | true |

## `profiles`

| Columna | Tipo | Nulo | Default |
| --- | --- | --- | --- |
| `id` | uuid | no |  |
| `display_name` | text | sí |  |
| `sex` | sex_t | sí |  |
| `birthdate` | date | sí |  |
| `height_cm` | numeric | sí |  |
| `goal` | goal_t | sí | 'recomposicion'::goal_t |
| `level` | level_t | sí | 'intermedio'::level_t |
| `role` | role_t | no | 'user'::role_t |
| `timezone` | text | no | 'America/Mexico_City'::text |
| `created_at` | timestamp with time zone | no | now() |
| `updated_at` | timestamp with time zone | no | now() |

## `program_sessions`

| Columna | Tipo | Nulo | Default |
| --- | --- | --- | --- |
| `id` | uuid | no | gen_random_uuid() |
| `program_id` | uuid | no |  |
| `weekday` | integer | no |  |
| `focus` | text | no |  |
| `is_high_intensity` | boolean | no | false |

## `programs`

| Columna | Tipo | Nulo | Default |
| --- | --- | --- | --- |
| `id` | uuid | no | gen_random_uuid() |
| `user_id` | uuid | no |  |
| `name` | text | no |  |
| `days_per_week` | integer | no |  |
| `starts_on` | date | no |  |
| `active` | boolean | no | true |

## `recipe_ingredients`

| Columna | Tipo | Nulo | Default |
| --- | --- | --- | --- |
| `recipe_id` | uuid | no |  |
| `food_id` | uuid | no |  |
| `grams` | numeric | no |  |
| `note` | text | sí |  |

## `recipes`

| Columna | Tipo | Nulo | Default |
| --- | --- | --- | --- |
| `id` | uuid | no | gen_random_uuid() |
| `title` | text | no |  |
| `meal` | meal_t | no |  |
| `servings` | integer | no | 1 |
| `why_it_works` | text | sí |  |
| `steps` | text | sí |  |
| `tags` | _text | no | '{}'::text[] |
| `kcal` | integer | sí |  |
| `protein_g` | integer | sí |  |
| `carbs_g` | integer | sí |  |
| `fat_g` | integer | sí |  |
| `created_by` | uuid | sí |  |
| `created_at` | timestamp with time zone | no | now() |

## `recommendations`

| Columna | Tipo | Nulo | Default |
| --- | --- | --- | --- |
| `id` | uuid | no | gen_random_uuid() |
| `user_id` | uuid | no |  |
| `offer_id` | uuid | no |  |
| `reason` | text | no |  |
| `sponsored` | boolean | no | false |
| `shown_at` | timestamp with time zone | no | now() |
| `clicked_at` | timestamp with time zone | sí |  |
| `purchased_at` | timestamp with time zone | sí |  |
| `order_ref` | text | sí |  |

## `revenuecat_events`

| Columna | Tipo | Nulo | Default |
| --- | --- | --- | --- |
| `id` | text | no |  |
| `user_id` | uuid | no |  |
| `type` | text | no |  |
| `received_at` | timestamp with time zone | no | now() |

## `session_exercises`

| Columna | Tipo | Nulo | Default |
| --- | --- | --- | --- |
| `id` | uuid | no | gen_random_uuid() |
| `session_id` | uuid | no |  |
| `exercise_id` | uuid | no |  |
| `position` | integer | no |  |
| `sets` | integer | no |  |
| `reps_min` | integer | no |  |
| `reps_max` | integer | no |  |
| `target_rpe` | numeric | sí |  |
| `rest_sec` | integer | sí |  |

## `set_logs`

| Columna | Tipo | Nulo | Default |
| --- | --- | --- | --- |
| `id` | uuid | no | gen_random_uuid() |
| `workout_id` | uuid | no |  |
| `user_id` | uuid | no |  |
| `exercise_id` | uuid | no |  |
| `set_number` | integer | no |  |
| `weight_kg` | numeric | sí |  |
| `reps` | integer | sí |  |
| `rpe` | numeric | sí |  |
| `e1rm_kg` | numeric | sí |  |

## `sport_sessions`

| Columna | Tipo | Nulo | Default |
| --- | --- | --- | --- |
| `id` | uuid | no | gen_random_uuid() |
| `user_id` | uuid | no |  |
| `sport` | text | no | 'squash'::text |
| `played_on` | date | no |  |
| `duration_min` | integer | no |  |
| `avg_hr` | integer | sí |  |
| `max_hr` | integer | sí |  |
| `rpe` | numeric | sí |  |
| `precheck_ok` | boolean | sí |  |

## `subscriptions`

| Columna | Tipo | Nulo | Default |
| --- | --- | --- | --- |
| `user_id` | uuid | no |  |
| `entitlement` | text | no |  |
| `product_id` | text | sí |  |
| `status` | sub_st_t | no |  |
| `expires_at` | timestamp with time zone | sí |  |
| `updated_at` | timestamp with time zone | no | now() |

## `targets`

| Columna | Tipo | Nulo | Default |
| --- | --- | --- | --- |
| `id` | uuid | no | gen_random_uuid() |
| `user_id` | uuid | no |  |
| `effective_from` | date | no |  |
| `kcal` | integer | no |  |
| `protein_g` | integer | no |  |
| `carbs_g` | integer | no |  |
| `fat_g` | integer | no |  |
| `steps` | integer | no | 8000 |
| `water_ml` | integer | no | 2500 |
| `reason_kind` | target_why_t | no |  |
| `reason_text` | text | sí |  |
| `created_at` | timestamp with time zone | no | now() |

## `vendors`

| Columna | Tipo | Nulo | Default |
| --- | --- | --- | --- |
| `id` | uuid | no | gen_random_uuid() |
| `legal_name` | text | no |  |
| `rfc` | text | sí |  |
| `sanitary_notice` | text | sí |  |
| `status` | vendor_st_t | no | 'pendiente'::vendor_st_t |
| `commission_pct` | numeric | no | 15 |
| `created_at` | timestamp with time zone | no | now() |

## `weekly_checkins`

| Columna | Tipo | Nulo | Default |
| --- | --- | --- | --- |
| `id` | uuid | no | gen_random_uuid() |
| `user_id` | uuid | no |  |
| `week_start` | date | no |  |
| `trend_weight_kg` | numeric | sí |  |
| `waist_cm` | numeric | sí |  |
| `adherence_pct` | integer | sí |  |
| `energy_1_10` | integer | sí |  |
| `kcal_change` | integer | no | 0 |
| `accepted` | boolean | sí |  |
| `created_at` | timestamp with time zone | no | now() |
| `proposed_kcal` | integer | sí |  |
| `proposed_protein_g` | integer | sí |  |
| `proposed_carbs_g` | integer | sí |  |
| `proposed_fat_g` | integer | sí |  |
| `reason_text` | text | sí |  |
| `decided_at` | timestamp with time zone | sí |  |

## `workout_logs`

| Columna | Tipo | Nulo | Default |
| --- | --- | --- | --- |
| `id` | uuid | no | gen_random_uuid() |
| `user_id` | uuid | no |  |
| `session_id` | uuid | sí |  |
| `started_at` | timestamp with time zone | no |  |
| `ended_at` | timestamp with time zone | sí |  |
| `session_rpe` | numeric | sí |  |
| `notes` | text | sí |  |

## Enums

- `consent_t`: privacidad, datos_salud, marketing, terminos
- `goal_t`: perder_grasa, recomposicion, ganar_musculo, mantener
- `level_t`: principiante, intermedio, avanzado
- `log_method_t`: busqueda, foto, plan, codigo_barras
- `meal_t`: desayuno, comida, cena, colacion
- `offer_t`: afiliado, propio, vendedor
- `parq_t`: apto, precaucion, referir
- `role_t`: user, coach, admin
- `sex_t`: male, female
- `smae_group_t`: verduras, frutas, cereales_tuberculos, leguminosas, aoa_muy_bajo_grasa, aoa_bajo_grasa, aoa_moderado_grasa, aoa_alto_grasa, leche, aceites_grasas, azucares, libres, otros
- `source_t`: manual, bascula, health_kit, health_connect, coach
- `sub_st_t`: trial, active, grace, expired, cancelled
- `target_why_t`: inicial, ajuste_semanal, coach, manual
- `vendor_st_t`: pendiente, verificado, suspendido
