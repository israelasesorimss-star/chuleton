-- =============================================================
-- 0009 · Ejercicios en 3D (talktofit-3d-exercises, MIT)
-- -------------------------------------------------------------
-- 1) exercises.model_3d: id del ejercicio en el catálogo 3D
--    (ej. 'dumbbell-goblet-squat'). Null = sin animación 3D.
--    El CHECK impide ids raros (solo minúsculas, números y guiones):
--    el id viaja a una URL y a un comando del WebView.
-- 2) Bucket PÚBLICO de solo lectura 'ejercicios-3d' en Storage con los
--    clips, cuerpos, equipo y catalog.json (sin datos de usuarios).
--    Nadie puede subir desde la app: no hay políticas de escritura;
--    solo el dueño con el CLI y la llave de servicio (README).
-- =============================================================

alter table public.exercises
  add column model_3d text
  check (model_3d is null or (model_3d ~ '^[a-z0-9-]+$' and length(model_3d) <= 80));

comment on column public.exercises.model_3d is
  'Id en el catálogo 3D (bucket ejercicios-3d/catalog.json). Null = sin 3D.';

-- El bucket solo existe en Supabase (schema storage); en el Postgres de pruebas se omite.
do $$
begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('ejercicios-3d', 'ejercicios-3d', true, 10485760,
            array['application/octet-stream', 'application/json', 'image/jpeg', 'text/plain'])
    on conflict (id) do nothing;
  end if;
end $$;
