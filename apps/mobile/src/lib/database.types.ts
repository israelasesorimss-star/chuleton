
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "ai_conversations": {
                  Row: {
                    "created_at": string,"id": string,"messages": NonNullable<Json>,"proposed_changes": Json | null,"summary": string | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"messages"?: NonNullable<Json>,"proposed_changes"?: Json | null,"summary"?: string | null,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"messages"?: NonNullable<Json>,"proposed_changes"?: Json | null,"summary"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"audit_log": {
                  Row: {
                    "action": string,"actor_id": string | null,"at": string,"id": number,"subject_id": string | null,"table_name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"at"?: string,"id"?: never,"subject_id"?: string | null,"table_name": string
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"at"?: string,"id"?: never,"subject_id"?: string | null,"table_name"?: string
                  }
                  Relationships: [
                    
                  ]
                },"body_measurements": {
                  Row: {
                    "body_fat_pct": number | null,"created_at": string,"id": string,"measured_on": string,"muscle_mass_kg": number | null,"photo_front_path": string | null,"photo_side_path": string | null,"source": Database["public"]['Enums']["source_t"],"user_id": string,"waist_cm": number | null,"weight_kg": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "body_fat_pct"?: number | null,"created_at"?: string,"id"?: string,"measured_on": string,"muscle_mass_kg"?: number | null,"photo_front_path"?: string | null,"photo_side_path"?: string | null,"source"?: Database["public"]['Enums']["source_t"],"user_id": string,"waist_cm"?: number | null,"weight_kg"?: number | null
                  }
                  Update: {
                    "body_fat_pct"?: number | null,"created_at"?: string,"id"?: string,"measured_on"?: string,"muscle_mass_kg"?: number | null,"photo_front_path"?: string | null,"photo_side_path"?: string | null,"source"?: Database["public"]['Enums']["source_t"],"user_id"?: string,"waist_cm"?: number | null,"weight_kg"?: number | null
                  }
                  Relationships: [
                    
                  ]
                },"coach_assignments": {
                  Row: {
                    "active": boolean,"client_id": string,"coach_id": string,"since": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"client_id": string,"coach_id": string,"since"?: string
                  }
                  Update: {
                    "active"?: boolean,"client_id"?: string,"coach_id"?: string,"since"?: string
                  }
                  Relationships: [
                    
                  ]
                },"coach_usage": {
                  Row: {
                    "day": string,"messages": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "day": string,"messages"?: number,"user_id": string
                  }
                  Update: {
                    "day"?: string,"messages"?: number,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"consents": {
                  Row: {
                    "accepted_at": string,"id": string,"kind": Database["public"]['Enums']["consent_t"],"revoked_at": string | null,"user_id": string,"version": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_at"?: string,"id"?: string,"kind": Database["public"]['Enums']["consent_t"],"revoked_at"?: string | null,"user_id": string,"version": string
                  }
                  Update: {
                    "accepted_at"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["consent_t"],"revoked_at"?: string | null,"user_id"?: string,"version"?: string
                  }
                  Relationships: [
                    
                  ]
                },"daily_metrics": {
                  Row: {
                    "day": string,"hrv_ms": number | null,"resting_hr": number | null,"sleep_min": number | null,"source": Database["public"]['Enums']["source_t"],"steps": number | null,"updated_at": string,"user_id": string,"vo2max": number | null,"water_ml": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "day": string,"hrv_ms"?: number | null,"resting_hr"?: number | null,"sleep_min"?: number | null,"source"?: Database["public"]['Enums']["source_t"],"steps"?: number | null,"updated_at"?: string,"user_id": string,"vo2max"?: number | null,"water_ml"?: number | null
                  }
                  Update: {
                    "day"?: string,"hrv_ms"?: number | null,"resting_hr"?: number | null,"sleep_min"?: number | null,"source"?: Database["public"]['Enums']["source_t"],"steps"?: number | null,"updated_at"?: string,"user_id"?: string,"vo2max"?: number | null,"water_ml"?: number | null
                  }
                  Relationships: [
                    
                  ]
                },"exercises": {
                  Row: {
                    "cues": string | null,"equipment": (string)[],"id": string,"level": Database["public"]['Enums']["level_t"],"model_3d": string | null,"muscles": (string)[],"name": string,"pattern": string,"video_url": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "cues"?: string | null,"equipment"?: (string)[],"id"?: string,"level"?: Database["public"]['Enums']["level_t"],"model_3d"?: string | null,"muscles"?: (string)[],"name": string,"pattern": string,"video_url"?: string | null
                  }
                  Update: {
                    "cues"?: string | null,"equipment"?: (string)[],"id"?: string,"level"?: Database["public"]['Enums']["level_t"],"model_3d"?: string | null,"muscles"?: (string)[],"name"?: string,"pattern"?: string,"video_url"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"food_logs": {
                  Row: {
                    "carbs_g": number | null,"created_at": string,"fat_g": number | null,"food_id": string | null,"id": string,"kcal": number | null,"logged_on": string,"meal": Database["public"]['Enums']["meal_t"],"method": Database["public"]['Enums']["log_method_t"],"protein_g": number | null,"recipe_id": string | null,"servings": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "carbs_g"?: number | null,"created_at"?: string,"fat_g"?: number | null,"food_id"?: string | null,"id"?: string,"kcal"?: number | null,"logged_on": string,"meal": Database["public"]['Enums']["meal_t"],"method"?: Database["public"]['Enums']["log_method_t"],"protein_g"?: number | null,"recipe_id"?: string | null,"servings"?: number,"user_id": string
                  }
                  Update: {
                    "carbs_g"?: number | null,"created_at"?: string,"fat_g"?: number | null,"food_id"?: string | null,"id"?: string,"kcal"?: number | null,"logged_on"?: string,"meal"?: Database["public"]['Enums']["meal_t"],"method"?: Database["public"]['Enums']["log_method_t"],"protein_g"?: number | null,"recipe_id"?: string | null,"servings"?: number,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "food_logs_food_id_fkey"
      columns: ["food_id"]
isOneToOne: false
      referencedRelation: "foods"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "food_logs_recipe_id_fkey"
      columns: ["recipe_id"]
isOneToOne: false
      referencedRelation: "recipes"
      referencedColumns: ["id"]
    }
                  ]
                },"foods": {
                  Row: {
                    "barcode": string | null,"brand": string | null,"carbs_g": number,"country": string,"created_at": string,"fat_g": number,"fiber_g": number | null,"id": string,"kcal": number,"name": string,"portion_desc": string,"portion_g": number | null,"protein_g": number,"smae_group": Database["public"]['Enums']["smae_group_t"],"verified": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "barcode"?: string | null,"brand"?: string | null,"carbs_g": number,"country"?: string,"created_at"?: string,"fat_g": number,"fiber_g"?: number | null,"id"?: string,"kcal": number,"name": string,"portion_desc": string,"portion_g"?: number | null,"protein_g": number,"smae_group": Database["public"]['Enums']["smae_group_t"],"verified"?: boolean
                  }
                  Update: {
                    "barcode"?: string | null,"brand"?: string | null,"carbs_g"?: number,"country"?: string,"created_at"?: string,"fat_g"?: number,"fiber_g"?: number | null,"id"?: string,"kcal"?: number,"name"?: string,"portion_desc"?: string,"portion_g"?: number | null,"protein_g"?: number,"smae_group"?: Database["public"]['Enums']["smae_group_t"],"verified"?: boolean
                  }
                  Relationships: [
                    
                  ]
                },"health_conditions": {
                  Row: {
                    "condition": string | null,"created_at": string,"id": string,"medication": string | null,"notes": string | null,"user_id": string,"uses_glp1": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "condition"?: string | null,"created_at"?: string,"id"?: string,"medication"?: string | null,"notes"?: string | null,"user_id": string,"uses_glp1"?: boolean
                  }
                  Update: {
                    "condition"?: string | null,"created_at"?: string,"id"?: string,"medication"?: string | null,"notes"?: string | null,"user_id"?: string,"uses_glp1"?: boolean
                  }
                  Relationships: [
                    
                  ]
                },"health_screenings": {
                  Row: {
                    "answers": NonNullable<Json>,"id": string,"result": Database["public"]['Enums']["parq_t"],"taken_at": string,"user_id": string,"valid_until": string
                  }
                  ComputedFields: never
                  Insert: {
                    "answers": NonNullable<Json>,"id"?: string,"result": Database["public"]['Enums']["parq_t"],"taken_at"?: string,"user_id": string,"valid_until"?: string
                  }
                  Update: {
                    "answers"?: NonNullable<Json>,"id"?: string,"result"?: Database["public"]['Enums']["parq_t"],"taken_at"?: string,"user_id"?: string,"valid_until"?: string
                  }
                  Relationships: [
                    
                  ]
                },"household_members": {
                  Row: {
                    "household_id": string,"role": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "household_id": string,"role"?: string,"user_id": string
                  }
                  Update: {
                    "household_id"?: string,"role"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "household_members_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"households": {
                  Row: {
                    "created_at": string,"id": string,"name": string,"owner_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"name": string,"owner_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"name"?: string,"owner_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"kit_items": {
                  Row: {
                    "kit_id": string,"note": string | null,"position": number,"product_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "kit_id": string,"note"?: string | null,"position"?: number,"product_id": string
                  }
                  Update: {
                    "kit_id"?: string,"note"?: string | null,"position"?: number,"product_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "kit_items_kit_id_fkey"
      columns: ["kit_id"]
isOneToOne: false
      referencedRelation: "kits"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "kit_items_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"kits": {
                  Row: {
                    "active": boolean,"created_at": string,"description": string | null,"id": string,"name": string,"position": number,"slug": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"description"?: string | null,"id"?: string,"name": string,"position"?: number,"slug": string
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"description"?: string | null,"id"?: string,"name"?: string,"position"?: number,"slug"?: string
                  }
                  Relationships: [
                    
                  ]
                },"lifestyle_profiles": {
                  Row: {
                    "created_at": string,"devices": (string)[],"family_history": string | null,"food_budget_note": string | null,"food_restrictions": string | null,"meal_times": string | null,"sleep_hours": number | null,"sports": string | null,"stress_1_10": number | null,"updated_at": string,"user_id": string,"usual_daily_steps": number | null,"who_cooks": string | null,"work_type": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"devices"?: (string)[],"family_history"?: string | null,"food_budget_note"?: string | null,"food_restrictions"?: string | null,"meal_times"?: string | null,"sleep_hours"?: number | null,"sports"?: string | null,"stress_1_10"?: number | null,"updated_at"?: string,"user_id": string,"usual_daily_steps"?: number | null,"who_cooks"?: string | null,"work_type"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"devices"?: (string)[],"family_history"?: string | null,"food_budget_note"?: string | null,"food_restrictions"?: string | null,"meal_times"?: string | null,"sleep_hours"?: number | null,"sports"?: string | null,"stress_1_10"?: number | null,"updated_at"?: string,"user_id"?: string,"usual_daily_steps"?: number | null,"who_cooks"?: string | null,"work_type"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"meal_plan_slots": {
                  Row: {
                    "at_time": string | null,"id": string,"meal": Database["public"]['Enums']["meal_t"],"plan_id": string,"recipe_ids": (string)[],"scale_by_user": Json | null
                  }
                  ComputedFields: never
                  Insert: {
                    "at_time"?: string | null,"id"?: string,"meal": Database["public"]['Enums']["meal_t"],"plan_id": string,"recipe_ids"?: (string)[],"scale_by_user"?: Json | null
                  }
                  Update: {
                    "at_time"?: string | null,"id"?: string,"meal"?: Database["public"]['Enums']["meal_t"],"plan_id"?: string,"recipe_ids"?: (string)[],"scale_by_user"?: Json | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "meal_plan_slots_plan_id_fkey"
      columns: ["plan_id"]
isOneToOne: false
      referencedRelation: "meal_plans"
      referencedColumns: ["id"]
    }
                  ]
                },"meal_plans": {
                  Row: {
                    "created_at": string,"household_id": string | null,"id": string,"rules": (string)[],"user_id": string | null,"week_start": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"household_id"?: string | null,"id"?: string,"rules"?: (string)[],"user_id"?: string | null,"week_start": string
                  }
                  Update: {
                    "created_at"?: string,"household_id"?: string | null,"id"?: string,"rules"?: (string)[],"user_id"?: string | null,"week_start"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "meal_plans_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"messages": {
                  Row: {
                    "attachment_path": string | null,"body": string,"created_at": string,"id": string,"sender_id": string | null,"thread_user": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attachment_path"?: string | null,"body": string,"created_at"?: string,"id"?: string,"sender_id"?: string | null,"thread_user": string
                  }
                  Update: {
                    "attachment_path"?: string | null,"body"?: string,"created_at"?: string,"id"?: string,"sender_id"?: string | null,"thread_user"?: string
                  }
                  Relationships: [
                    
                  ]
                },"product_offers": {
                  Row: {
                    "active": boolean,"id": string,"kind": Database["public"]['Enums']["offer_t"],"price_mxn": number | null,"product_id": string,"sponsored": boolean,"url": string,"vendor_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"id"?: string,"kind": Database["public"]['Enums']["offer_t"],"price_mxn"?: number | null,"product_id": string,"sponsored"?: boolean,"url": string,"vendor_id"?: string | null
                  }
                  Update: {
                    "active"?: boolean,"id"?: string,"kind"?: Database["public"]['Enums']["offer_t"],"price_mxn"?: number | null,"product_id"?: string,"sponsored"?: boolean,"url"?: string,"vendor_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "product_offers_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "product_offers_vendor_id_fkey"
      columns: ["vendor_id"]
isOneToOne: false
      referencedRelation: "vendors"
      referencedColumns: ["id"]
    }
                  ]
                },"products": {
                  Row: {
                    "active": boolean,"category": string,"description": string | null,"id": string,"image_path": string | null,"name": string,"sanitary_legends": (string)[]
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"category": string,"description"?: string | null,"id"?: string,"image_path"?: string | null,"name": string,"sanitary_legends"?: (string)[]
                  }
                  Update: {
                    "active"?: boolean,"category"?: string,"description"?: string | null,"id"?: string,"image_path"?: string | null,"name"?: string,"sanitary_legends"?: (string)[]
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "birthdate": string | null,"created_at": string,"display_name": string | null,"goal": Database["public"]['Enums']["goal_t"] | null,"height_cm": number | null,"id": string,"level": Database["public"]['Enums']["level_t"] | null,"role": Database["public"]['Enums']["role_t"],"sex": Database["public"]['Enums']["sex_t"] | null,"timezone": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "birthdate"?: string | null,"created_at"?: string,"display_name"?: string | null,"goal"?: Database["public"]['Enums']["goal_t"] | null,"height_cm"?: number | null,"id": string,"level"?: Database["public"]['Enums']["level_t"] | null,"role"?: Database["public"]['Enums']["role_t"],"sex"?: Database["public"]['Enums']["sex_t"] | null,"timezone"?: string,"updated_at"?: string
                  }
                  Update: {
                    "birthdate"?: string | null,"created_at"?: string,"display_name"?: string | null,"goal"?: Database["public"]['Enums']["goal_t"] | null,"height_cm"?: number | null,"id"?: string,"level"?: Database["public"]['Enums']["level_t"] | null,"role"?: Database["public"]['Enums']["role_t"],"sex"?: Database["public"]['Enums']["sex_t"] | null,"timezone"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"program_sessions": {
                  Row: {
                    "focus": string,"id": string,"is_high_intensity": boolean,"program_id": string,"weekday": number
                  }
                  ComputedFields: never
                  Insert: {
                    "focus": string,"id"?: string,"is_high_intensity"?: boolean,"program_id": string,"weekday": number
                  }
                  Update: {
                    "focus"?: string,"id"?: string,"is_high_intensity"?: boolean,"program_id"?: string,"weekday"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "program_sessions_program_id_fkey"
      columns: ["program_id"]
isOneToOne: false
      referencedRelation: "programs"
      referencedColumns: ["id"]
    }
                  ]
                },"programs": {
                  Row: {
                    "active": boolean,"days_per_week": number,"id": string,"name": string,"starts_on": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"days_per_week": number,"id"?: string,"name": string,"starts_on": string,"user_id": string
                  }
                  Update: {
                    "active"?: boolean,"days_per_week"?: number,"id"?: string,"name"?: string,"starts_on"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"recipe_ingredients": {
                  Row: {
                    "food_id": string,"grams": number,"note": string | null,"recipe_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "food_id": string,"grams": number,"note"?: string | null,"recipe_id": string
                  }
                  Update: {
                    "food_id"?: string,"grams"?: number,"note"?: string | null,"recipe_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "recipe_ingredients_food_id_fkey"
      columns: ["food_id"]
isOneToOne: false
      referencedRelation: "foods"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "recipe_ingredients_recipe_id_fkey"
      columns: ["recipe_id"]
isOneToOne: false
      referencedRelation: "recipes"
      referencedColumns: ["id"]
    }
                  ]
                },"recipes": {
                  Row: {
                    "carbs_g": number | null,"created_at": string,"created_by": string | null,"fat_g": number | null,"id": string,"kcal": number | null,"meal": Database["public"]['Enums']["meal_t"],"protein_g": number | null,"servings": number,"steps": string | null,"tags": (string)[],"title": string,"why_it_works": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "carbs_g"?: number | null,"created_at"?: string,"created_by"?: string | null,"fat_g"?: number | null,"id"?: string,"kcal"?: number | null,"meal": Database["public"]['Enums']["meal_t"],"protein_g"?: number | null,"servings"?: number,"steps"?: string | null,"tags"?: (string)[],"title": string,"why_it_works"?: string | null
                  }
                  Update: {
                    "carbs_g"?: number | null,"created_at"?: string,"created_by"?: string | null,"fat_g"?: number | null,"id"?: string,"kcal"?: number | null,"meal"?: Database["public"]['Enums']["meal_t"],"protein_g"?: number | null,"servings"?: number,"steps"?: string | null,"tags"?: (string)[],"title"?: string,"why_it_works"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"recommendations": {
                  Row: {
                    "clicked_at": string | null,"id": string,"offer_id": string,"order_ref": string | null,"purchased_at": string | null,"reason": string,"shown_at": string,"sponsored": boolean,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "clicked_at"?: string | null,"id"?: string,"offer_id": string,"order_ref"?: string | null,"purchased_at"?: string | null,"reason": string,"shown_at"?: string,"sponsored"?: boolean,"user_id": string
                  }
                  Update: {
                    "clicked_at"?: string | null,"id"?: string,"offer_id"?: string,"order_ref"?: string | null,"purchased_at"?: string | null,"reason"?: string,"shown_at"?: string,"sponsored"?: boolean,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "recommendations_offer_id_fkey"
      columns: ["offer_id"]
isOneToOne: false
      referencedRelation: "product_offers"
      referencedColumns: ["id"]
    }
                  ]
                },"revenuecat_events": {
                  Row: {
                    "id": string,"received_at": string,"type": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id": string,"received_at"?: string,"type": string,"user_id": string
                  }
                  Update: {
                    "id"?: string,"received_at"?: string,"type"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"session_exercises": {
                  Row: {
                    "exercise_id": string,"id": string,"position": number,"reps_max": number,"reps_min": number,"rest_sec": number | null,"session_id": string,"sets": number,"target_rpe": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "exercise_id": string,"id"?: string,"position": number,"reps_max": number,"reps_min": number,"rest_sec"?: number | null,"session_id": string,"sets": number,"target_rpe"?: number | null
                  }
                  Update: {
                    "exercise_id"?: string,"id"?: string,"position"?: number,"reps_max"?: number,"reps_min"?: number,"rest_sec"?: number | null,"session_id"?: string,"sets"?: number,"target_rpe"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "session_exercises_exercise_id_fkey"
      columns: ["exercise_id"]
isOneToOne: false
      referencedRelation: "exercises"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "session_exercises_session_id_fkey"
      columns: ["session_id"]
isOneToOne: false
      referencedRelation: "program_sessions"
      referencedColumns: ["id"]
    }
                  ]
                },"set_logs": {
                  Row: {
                    "e1rm_kg": number | null,"exercise_id": string,"id": string,"reps": number | null,"rpe": number | null,"set_number": number,"user_id": string,"weight_kg": number | null,"workout_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "e1rm_kg"?: number | null,"exercise_id": string,"id"?: string,"reps"?: number | null,"rpe"?: number | null,"set_number": number,"user_id": string,"weight_kg"?: number | null,"workout_id": string
                  }
                  Update: {
                    "e1rm_kg"?: number | null,"exercise_id"?: string,"id"?: string,"reps"?: number | null,"rpe"?: number | null,"set_number"?: number,"user_id"?: string,"weight_kg"?: number | null,"workout_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "set_logs_exercise_id_fkey"
      columns: ["exercise_id"]
isOneToOne: false
      referencedRelation: "exercises"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "set_logs_workout_id_fkey"
      columns: ["workout_id"]
isOneToOne: false
      referencedRelation: "workout_logs"
      referencedColumns: ["id"]
    }
                  ]
                },"sport_sessions": {
                  Row: {
                    "avg_hr": number | null,"duration_min": number,"id": string,"max_hr": number | null,"played_on": string,"precheck_ok": boolean | null,"rpe": number | null,"sport": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "avg_hr"?: number | null,"duration_min": number,"id"?: string,"max_hr"?: number | null,"played_on": string,"precheck_ok"?: boolean | null,"rpe"?: number | null,"sport"?: string,"user_id": string
                  }
                  Update: {
                    "avg_hr"?: number | null,"duration_min"?: number,"id"?: string,"max_hr"?: number | null,"played_on"?: string,"precheck_ok"?: boolean | null,"rpe"?: number | null,"sport"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"subscriptions": {
                  Row: {
                    "entitlement": string,"expires_at": string | null,"product_id": string | null,"status": Database["public"]['Enums']["sub_st_t"],"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "entitlement": string,"expires_at"?: string | null,"product_id"?: string | null,"status": Database["public"]['Enums']["sub_st_t"],"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "entitlement"?: string,"expires_at"?: string | null,"product_id"?: string | null,"status"?: Database["public"]['Enums']["sub_st_t"],"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"targets": {
                  Row: {
                    "carbs_g": number,"created_at": string,"effective_from": string,"fat_g": number,"id": string,"kcal": number,"protein_g": number,"reason_kind": Database["public"]['Enums']["target_why_t"],"reason_text": string | null,"steps": number,"user_id": string,"water_ml": number
                  }
                  ComputedFields: never
                  Insert: {
                    "carbs_g": number,"created_at"?: string,"effective_from": string,"fat_g": number,"id"?: string,"kcal": number,"protein_g": number,"reason_kind": Database["public"]['Enums']["target_why_t"],"reason_text"?: string | null,"steps"?: number,"user_id": string,"water_ml"?: number
                  }
                  Update: {
                    "carbs_g"?: number,"created_at"?: string,"effective_from"?: string,"fat_g"?: number,"id"?: string,"kcal"?: number,"protein_g"?: number,"reason_kind"?: Database["public"]['Enums']["target_why_t"],"reason_text"?: string | null,"steps"?: number,"user_id"?: string,"water_ml"?: number
                  }
                  Relationships: [
                    
                  ]
                },"vendors": {
                  Row: {
                    "commission_pct": number,"created_at": string,"id": string,"legal_name": string,"rfc": string | null,"sanitary_notice": string | null,"status": Database["public"]['Enums']["vendor_st_t"]
                  }
                  ComputedFields: never
                  Insert: {
                    "commission_pct"?: number,"created_at"?: string,"id"?: string,"legal_name": string,"rfc"?: string | null,"sanitary_notice"?: string | null,"status"?: Database["public"]['Enums']["vendor_st_t"]
                  }
                  Update: {
                    "commission_pct"?: number,"created_at"?: string,"id"?: string,"legal_name"?: string,"rfc"?: string | null,"sanitary_notice"?: string | null,"status"?: Database["public"]['Enums']["vendor_st_t"]
                  }
                  Relationships: [
                    
                  ]
                },"weekly_checkins": {
                  Row: {
                    "accepted": boolean | null,"adherence_pct": number | null,"created_at": string,"decided_at": string | null,"energy_1_10": number | null,"id": string,"kcal_change": number,"proposed_carbs_g": number | null,"proposed_fat_g": number | null,"proposed_kcal": number | null,"proposed_protein_g": number | null,"reason_text": string | null,"trend_weight_kg": number | null,"user_id": string,"waist_cm": number | null,"week_start": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted"?: boolean | null,"adherence_pct"?: number | null,"created_at"?: string,"decided_at"?: string | null,"energy_1_10"?: number | null,"id"?: string,"kcal_change"?: number,"proposed_carbs_g"?: number | null,"proposed_fat_g"?: number | null,"proposed_kcal"?: number | null,"proposed_protein_g"?: number | null,"reason_text"?: string | null,"trend_weight_kg"?: number | null,"user_id": string,"waist_cm"?: number | null,"week_start": string
                  }
                  Update: {
                    "accepted"?: boolean | null,"adherence_pct"?: number | null,"created_at"?: string,"decided_at"?: string | null,"energy_1_10"?: number | null,"id"?: string,"kcal_change"?: number,"proposed_carbs_g"?: number | null,"proposed_fat_g"?: number | null,"proposed_kcal"?: number | null,"proposed_protein_g"?: number | null,"reason_text"?: string | null,"trend_weight_kg"?: number | null,"user_id"?: string,"waist_cm"?: number | null,"week_start"?: string
                  }
                  Relationships: [
                    
                  ]
                },"workout_logs": {
                  Row: {
                    "ended_at": string | null,"id": string,"notes": string | null,"session_id": string | null,"session_rpe": number | null,"started_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ended_at"?: string | null,"id"?: string,"notes"?: string | null,"session_id"?: string | null,"session_rpe"?: number | null,"started_at": string,"user_id": string
                  }
                  Update: {
                    "ended_at"?: string | null,"id"?: string,"notes"?: string | null,"session_id"?: string | null,"session_rpe"?: number | null,"started_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "workout_logs_session_id_fkey"
      columns: ["session_id"]
isOneToOne: false
      referencedRelation: "program_sessions"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "apply_coach_proposal":
{ Args: { "p_conversation": string }; Returns: string
                           },
"coach_consume_quota":
{ Args: { "p_limit": number }; Returns: boolean
                           },
"coach_refund_quota":
{ Args: { "p_user": string }; Returns: undefined
                           },
"current_role_name":
{ Args: Record<PropertyKey, never>; Returns: Database["public"]['Enums']["role_t"]
                           },
"dearmor":
{ Args: { "": string }; Returns: string
                           },
"decide_checkin":
{ Args: { "p_accept": boolean,"p_checkin": string }; Returns: string
                           },
"export_my_data":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"f_unaccent":
{ Args: { "": string }; Returns: string
                           },
"gen_random_uuid":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"gen_salt":
{ Args: { "": string }; Returns: string
                           },
"has_health_consent":
{ Args: { "target_user": string }; Returns: boolean
                           },
"is_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_coach_of":
{ Args: { "target_user": string }; Returns: boolean
                           },
"is_household_member":
{ Args: { "hh": string }; Returns: boolean
                           },
"is_household_owner":
{ Args: { "hh": string }; Returns: boolean
                           },
"is_premium":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"pgp_armor_headers":
{ Args: { "": string }; Returns: Record<string, unknown>[]
                           },
"record_kit_click":
{ Args: { "p_kit": string,"p_offer": string }; Returns: string
                           },
"record_offer_click":
{ Args: { "p_offer": string,"p_recommendation"?: string }; Returns: string
                           },
"revenuecat_apply":
{ Args: { "p_entitlement": string,"p_event_id": string,"p_event_type": string,"p_expires": string,"p_product": string,"p_read_at": string,"p_status": Database["public"]['Enums']["sub_st_t"],"p_user": string }; Returns: string
                           },
"search_foods":
{ Args: { "max_rows"?: number,"q": string }; Returns: {
              "barcode": string | null,
"brand": string | null,
"carbs_g": number,
"country": string,
"created_at": string,
"fat_g": number,
"fiber_g": number | null,
"id": string,
"kcal": number,
"name": string,
"portion_desc": string,
"portion_g": number | null,
"protein_g": number,
"smae_group": Database["public"]['Enums']["smae_group_t"],
"verified": boolean
            }[]
                          SetofOptions: {
        from: "*"
        to: "foods"
        isOneToOne: false
        isSetofReturn: true
      } },
"sync_health":
{ Args: { "p_days": Json,"p_source": Database["public"]['Enums']["source_t"] }; Returns: number
                           }
          }
          Enums: {
            "consent_t": "privacidad"|"datos_salud"|"marketing"|"terminos","goal_t": "perder_grasa"|"recomposicion"|"ganar_musculo"|"mantener","level_t": "principiante"|"intermedio"|"avanzado","log_method_t": "busqueda"|"foto"|"plan"|"codigo_barras","meal_t": "desayuno"|"comida"|"cena"|"colacion","offer_t": "afiliado"|"propio"|"vendedor","parq_t": "apto"|"precaucion"|"referir","role_t": "user"|"coach"|"admin","sex_t": "male"|"female","smae_group_t": "verduras"|"frutas"|"cereales_tuberculos"|"leguminosas"|"aoa_muy_bajo_grasa"|"aoa_bajo_grasa"|"aoa_moderado_grasa"|"aoa_alto_grasa"|"leche"|"aceites_grasas"|"azucares"|"libres"|"otros","source_t": "manual"|"bascula"|"health_kit"|"health_connect"|"coach","sub_st_t": "trial"|"active"|"grace"|"expired"|"cancelled","target_why_t": "inicial"|"ajuste_semanal"|"coach"|"manual","vendor_st_t": "pendiente"|"verificado"|"suspendido"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            "consent_t": ["privacidad", "datos_salud", "marketing", "terminos"],"goal_t": ["perder_grasa", "recomposicion", "ganar_musculo", "mantener"],"level_t": ["principiante", "intermedio", "avanzado"],"log_method_t": ["busqueda", "foto", "plan", "codigo_barras"],"meal_t": ["desayuno", "comida", "cena", "colacion"],"offer_t": ["afiliado", "propio", "vendedor"],"parq_t": ["apto", "precaucion", "referir"],"role_t": ["user", "coach", "admin"],"sex_t": ["male", "female"],"smae_group_t": ["verduras", "frutas", "cereales_tuberculos", "leguminosas", "aoa_muy_bajo_grasa", "aoa_bajo_grasa", "aoa_moderado_grasa", "aoa_alto_grasa", "leche", "aceites_grasas", "azucares", "libres", "otros"],"source_t": ["manual", "bascula", "health_kit", "health_connect", "coach"],"sub_st_t": ["trial", "active", "grace", "expired", "cancelled"],"target_why_t": ["inicial", "ajuste_semanal", "coach", "manual"],"vendor_st_t": ["pendiente", "verificado", "suspendido"]
          }
        }
} as const
