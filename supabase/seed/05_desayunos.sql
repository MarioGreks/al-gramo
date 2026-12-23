-- Semilla 5: 10 desayunos base (texto original). Solo valen para el hueco de desayuno.
-- Se ejecuta después de 01 y de la migración 20261223000001_desayunos.sql, en una consulta aparte.
-- Es idempotente: se puede repetir. No añade ingredientes nuevos. Mismo formato que 04: cantidades
-- por 1 ración (la ración normal las multiplica por 1,3); pasos separados por "|".

create temporary table _r15 (
  title text,
  description text,
  steps text,
  prep_minutes int,
  tags text,
  ingredients text
) on commit drop;

insert into _r15 values
('Tostadas con tomate y aceite',
 'El desayuno de siempre: pan crujiente, tomate rallado y buen aceite.',
 'Tuesta el pan cortado por la mitad.|Ralla el tomate y mézclalo con la sal.|Reparte el tomate sobre el pan y riega con el aceite.',
 10, '{desayuno,sin_lactosa,vegano,rapido}',
 'pan:60 tomate:55 aceite_oliva:7 sal:0.3'),
('Tostadas con tomate y jamón serrano',
 'Pan con tomate y lonchas finas de jamón, salado y contundente.',
 'Tuesta el pan cortado por la mitad.|Ralla el tomate, repártelo sobre el pan y riega con el aceite.|Coloca encima las lonchas de jamón.',
 10, '{desayuno,sin_lactosa,rapido}',
 'pan:60 tomate:50 jamon_serrano:25 aceite_oliva:5'),
('Tostadas de aguacate y huevo',
 'Aguacate aplastado con limón y un huevo a la plancha encima.',
 'Tuesta el pan.|Aplasta el aguacate con un tenedor, el zumo de limón y la sal, y úntalo en el pan.|Haz el huevo a la plancha con el aceite y ponlo encima.',
 15, '{desayuno,sin_lactosa,vegetariano,rapido}',
 'pan_molde:45 aguacate:50 huevo:0.77 limon:0.1 aceite_oliva:3 sal:0.3'),
('Gachas de avena con plátano',
 'Avena cocida en leche hasta quedar cremosa, con plátano y canela.',
 'Calienta la leche con la canela a fuego medio.|Añade la avena y remueve unos 5 minutos, hasta que espese.|Sirve con el plátano en rodajas y la miel.',
 10, '{desayuno,vegetariano,rapido}',
 'avena:35 leche:190 platano:60 miel:6 canela:0.3'),
('Yogur con plátano y nueces',
 'Yogur con fruta, nueces troceadas y un hilo de miel, sin encender el fuego.',
 'Reparte el yogur en cuencos.|Corta el plátano en rodajas y trocea las nueces.|Ponlo todo encima del yogur y termina con la miel.',
 5, '{desayuno,sin_gluten,vegetariano,rapido,frio}',
 'yogur_natural:125 platano:60 nueces:12 miel:8'),
('Tortitas de avena y plátano',
 'Tortitas tiernas sin harina, endulzadas solo con plátano maduro.',
 'Tritura la avena con el plátano, el huevo y la leche.|Calienta una sartén con unas gotas de aceite y echa la masa en montoncitos.|Dales la vuelta cuando salgan burbujas y hazlas un minuto más.',
 20, '{desayuno,vegetariano}',
 'avena:35 platano:75 huevo:0.77 leche:30 aceite_oliva:3'),
('Huevos revueltos con jamón cocido',
 'Huevos jugosos con taquitos de jamón y una tostada al lado.',
 'Bate los huevos con la sal y trocea el jamón.|Calienta el aceite, saltea el jamón un minuto y añade el huevo, removiendo a fuego suave.|Retira cuando aún esté jugoso y sirve con el pan tostado.',
 15, '{desayuno,rapido}',
 'huevo:1.2 jamon_cocido:25 pan_molde:35 aceite_oliva:4 sal:0.3'),
('Tostadas francesas con canela',
 'Pan de molde empapado en leche y huevo, dorado en la sartén.',
 'Bate el huevo con la leche y la canela.|Empapa el pan en la mezcla por los dos lados.|Dora el pan en la sartén con la mantequilla y espolvorea el azúcar.',
 15, '{desayuno,vegetariano,rapido}',
 'pan_molde:55 huevo:0.5 leche:60 mantequilla:5 azucar:6 canela:0.3'),
('Leche con cacao y galletas',
 'Un tazón caliente de leche con cacao y galletas para mojar.',
 'Calienta la leche sin que llegue a hervir.|Disuelve el cacao removiendo bien.|Sirve en tazones con las galletas al lado.',
 5, '{desayuno,vegetariano,rapido}',
 'leche:190 cacao_polvo:10 galletas_maria:30'),
('Macedonia con zumo de naranja',
 'Fruta fresca troceada y bañada en zumo de naranja.',
 'Pela y trocea la manzana, el plátano y el kiwi.|Mézclalos en un cuenco con el zumo de naranja.|Deja reposar 5 minutos en la nevera antes de servir.',
 15, '{desayuno,sin_gluten,sin_lactosa,vegano,rapido,ligero,frio}',
 'manzana:60 platano:50 kiwi:40 zumo_naranja:60');

-- Comprobación: todo slug referenciado debe existir en ingredients.
do $$
declare
  faltan text;
begin
  select string_agg(distinct split_part(tok, ':', 1), ', ') into faltan
  from _r15, regexp_split_to_table(_r15.ingredients, '\s+') as tok
  where not exists (select 1 from ingredients i where i.slug = split_part(tok, ':', 1));
  if faltan is not null then
    raise exception 'Ingredientes inexistentes en las recetas: %', faltan;
  end if;
end $$;

insert into recipes (title, description, steps, prep_minutes, meal_slots, category, tags, source)
select r.title, r.description, string_to_array(r.steps, '|'), r.prep_minutes,
       '{desayuno}'::meal_slot[], 'desayuno', r.tags::text[], 'base'
from _r15 r
where not exists (
  select 1 from recipes x where x.title = r.title and x.household_id is null
);

insert into recipe_ingredients (recipe_id, ingredient_id, grams_per_serving)
select rec.id, i.id, split_part(tok, ':', 2)::numeric
from _r15 r
cross join lateral regexp_split_to_table(r.ingredients, '\s+') as tok
join recipes rec on rec.title = r.title and rec.household_id is null
join ingredients i on i.slug = split_part(tok, ':', 1)
on conflict (recipe_id, ingredient_id) do nothing;
