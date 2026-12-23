-- «Sobras» (Q8): plato sin ingredientes para aprovechar lo que ya hay cocinado.
-- meal_slots va vacío a propósito: el planificador nunca lo elige solo (tampoco en versiones
-- anteriores de la app); la app lo reconoce por su categoría y lo ofrece a mano en cualquier hueco.

insert into recipes (title, description, meal_slots, category, source)
select 'Sobras', 'Hoy no se cocina: se aprovecha lo que ya hay hecho.', '{}', 'sobras', 'base'
where not exists (select 1 from recipes where category = 'sobras' and household_id is null);
