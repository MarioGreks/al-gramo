-- Recetas propias del hogar: ingredientes escritos a mano y borrado en cascada de los menús.
-- Es idempotente: se puede ejecutar varias veces.

-- Ingredientes que no están en el catálogo (p. ej. "2 cucharadas de salsa de ostras"); solo se muestran.
alter table recipes add column if not exists extra_ingredients text[] not null default '{}';

-- Al borrar una receta propia, sus comidas desaparecen de los menús.
-- (recipe_ingredients ya tenía on delete cascade y las políticas RLS de recipe_ingredients
-- ya permiten a los miembros insertar, editar y borrar en recetas de su hogar.)
alter table menu_meals drop constraint if exists menu_meals_recipe_id_fkey;
alter table menu_meals
  add constraint menu_meals_recipe_id_fkey foreign key (recipe_id) references recipes(id) on delete cascade;
