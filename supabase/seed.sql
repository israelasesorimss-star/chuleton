-- =============================================================
-- Datos semilla de ejemplo (catálogos). Para desarrollo local.
-- La base real de alimentos debe validarla un nutriólogo(a).
-- =============================================================

-- Ejercicios base del programa funcional
insert into public.exercises (name, pattern, equipment, muscles, level, cues) values
 ('Sentadilla goblet',        'sentadilla', '{mancuerna,kettlebell}', '{cuadriceps,gluteo,core}', 'principiante', 'Pecho arriba, rodillas siguen la punta del pie'),
 ('Peso muerto rumano',       'bisagra',    '{barra,mancuernas}',      '{isquios,gluteo,espalda_baja}', 'intermedio', 'Cadera atrás, espalda neutra'),
 ('Zancada caminando',        'sentadilla', '{mancuernas}',            '{cuadriceps,gluteo}', 'principiante', 'Rodilla trasera cerca del piso'),
 ('Press de banca mancuernas','empuje',     '{mancuernas,banco}',      '{pecho,triceps,hombro}', 'principiante', 'Escápulas juntas'),
 ('Remo con mancuerna',       'jalon',      '{mancuerna,banco}',       '{dorsal,biceps}', 'principiante', 'Codo hacia la cadera'),
 ('Dominada asistida',        'jalon',      '{barra,banda}',           '{dorsal,biceps}', 'intermedio', 'Pecho a la barra'),
 ('Swing con kettlebell',     'metabolico', '{kettlebell}',            '{gluteo,isquios,core}', 'intermedio', 'Empuja con la cadera, no con brazos'),
 ('Paseo del granjero',       'acarreo',    '{mancuernas,kettlebells}','{agarre,core,trapecio}', 'principiante', 'Hombros abajo, pasos cortos'),
 ('Battle rope ondas',        'metabolico', '{cuerda}',                '{hombro,core}', 'principiante', '20 s trabajo / 40 s descanso'),
 ('Plancha',                  'core',       '{}',                      '{core}', 'principiante', 'Glúteo apretado, sin hundir cadera');

-- Animación 3D de cada ejercicio (catálogo talktofit-3d-exercises, migración 0009).
-- scripts/ejercicios-3d/preparar.mjs lee ESTA lista para saber qué archivos subir.
update public.exercises e set model_3d = m.model_3d
from (values
  ('Sentadilla goblet',         'dumbbell-goblet-squat'),
  ('Peso muerto rumano',        'barbell-romanian-deadlift'),
  ('Zancada caminando',         'dumbbell-walking-lunges'),
  ('Press de banca mancuernas', 'dumbbell-bench-press'),
  ('Remo con mancuerna',        'dumbbell-row-unilateral'),
  ('Dominada asistida',         'band-assisted-pull-up'),
  ('Swing con kettlebell',      'kettlebell-swing'),
  ('Paseo del granjero',        'dumbbell-farmer-carry'),
  ('Battle rope ondas',         'battle-ropes'),
  ('Plancha',                   'front-plank-on-elbows')
) as m(name, model_3d)
where e.name = m.name;

-- Alimentos (porciones en CRUDO; valores aproximados de referencia)
insert into public.foods (name, smae_group, portion_desc, portion_g, kcal, protein_g, carbs_g, fat_g, verified) values
 ('Pechuga de pollo sin piel',   'aoa_muy_bajo_grasa', '100 g crudo', 100, 110, 23.0, 0, 1.5, false),
 ('Bistec de res magro',         'aoa_bajo_grasa',     '100 g crudo', 100, 140, 21.0, 0, 6.0, false),
 ('Carne molida de res 90/10',   'aoa_moderado_grasa', '100 g crudo', 100, 176, 20.0, 0, 10.0, false),
 ('Atún en agua drenado',        'aoa_muy_bajo_grasa', '1 lata (140 g)', 140, 150, 33.0, 0, 1.5, false),
 ('Papa cocida',                 'cereales_tuberculos','1 pieza mediana (120 g)', 120, 104, 2.3, 24.0, 0.1, false),
 ('Nopal asado',                 'verduras',           '1 taza (150 g)', 150, 25, 2.0, 5.0, 0.1, false),
 ('Jitomate',                    'verduras',           '1 pieza (100 g)', 100, 18, 0.9, 3.9, 0.2, false),
 ('Aguacate',                    'aceites_grasas',     '1/2 pieza (70 g)', 70, 112, 1.4, 6.0, 10.3, false),
 ('Papaya',                      'frutas',             '1 taza (140 g)', 140, 60, 0.7, 15.0, 0.4, false),
 ('Tortilla de maíz',            'cereales_tuberculos','1 pieza (30 g)', 30, 64, 1.7, 13.0, 0.9, false);

-- Una receta del plan "Reset Hepático 2.0" como ejemplo de formato
with r as (
  insert into public.recipes (title, meal, why_it_works, steps, tags)
  values ('Bistec a la mexicana con nopales', 'desayuno',
          'El desayuno de rancho de siempre, sin picante. El nopal ayuda a ir al baño.',
          'Corta el bistec en tiras y dóralo con spray. Agrega cebolla, jitomate y nopales asados; 5 min más.',
          '{sin_chile,sin_huevo}')
  returning id
)
insert into public.recipe_ingredients (recipe_id, food_id, grams)
select r.id, f.id, g.grams
from r
join (values ('Bistec de res magro', 200), ('Nopal asado', 150), ('Jitomate', 100), ('Aguacate', 70)) as g(name, grams) on true
join public.foods f on f.name = g.name;

-- Productos de tienda (fase 1: afiliados). URLs de ejemplo.
with p as (
  insert into public.products (name, category, description) values
   ('Creatina monohidratada 300 g', 'creatina', 'Apoya el rendimiento en ejercicio de alta intensidad.'),
   ('Proteína de suero 1 kg',       'proteina', 'Ayuda a completar tu meta diaria de proteína.'),
   ('Báscula de cocina digital',    'accesorios', 'Para pesar la carne en crudo las primeras semanas.')
  returning id, name
)
insert into public.product_offers (product_id, kind, url, price_mxn, sponsored)
select p.id, 'afiliado', 'https://example.com/afiliado/' || replace(lower(p.name), ' ', '-'), null, false from p;

-- Kits (migración 0010). EJEMPLO con productos del seed: el contenido real
-- de cada kit lo define el dueño. Sin precio de paquete: cada producto se
-- compra por separado con su propio link externo.
with k as (
  insert into public.kits (slug, name, description, position) values
   ('inicio', 'Kit para empezar (ejemplo)', '[VALIDAR NUTRIÓLOGO] Kit de ejemplo del seed; su contenido real está pendiente.', 1)
  returning id
)
insert into public.kit_items (kit_id, product_id, position, note)
select k.id, p.id, x.pos, x.note
from k
join (values ('Báscula de cocina digital', 1, '[VALIDAR NUTRIÓLOGO]'),
             ('Proteína de suero 1 kg',    2, '[VALIDAR NUTRIÓLOGO]')) as x(name, pos, note) on true
join public.products p on p.name = x.name;
