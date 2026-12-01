-- Rehacer las comidas de un menú de forma atómica: borra las comidas sin cocinar, inserta las
-- nuevas y su asistencia en una sola transacción, para que un fallo de red a mitad no deje la
-- semana vacía o con comidas sin comensales.
-- p_meals = [{"date": "2026-12-14", "slot": "comida", "recipe_id": "<uuid>",
--             "side_recipe_id": "<uuid>|null", "alt_recipe_id": "<uuid>|null",
--             "attendee_ids": ["<uuid>", ...], "alt_attendee_ids": ["<uuid>", ...]}, ...]
-- Se conservan las comidas ya cocinadas: si p_meals trae uno de sus huecos, se ignora.
-- Si un hueco (date, slot) viene repetido, gana el último. Las entradas sin recipe_id se ignoran.
-- eats_alt es true solo para quien está en alt_attendee_ids y la comida tiene alternativa.
-- SECURITY INVOKER: se aplica RLS, así que solo funciona en menús de hogares de los que se es miembro.
-- El candado de aviso por menú (con clave distinta de la de la lista de la compra) hace que
-- una segunda ejecución espere a que acabe la primera.

create or replace function replace_menu_meals(p_menu uuid, p_meals jsonb)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_meals jsonb;
begin
  if p_meals is null or jsonb_typeof(p_meals) <> 'array' then
    raise exception 'p_meals debe ser una lista JSON';
  end if;

  perform pg_advisory_xact_lock(hashtext('menu:' || p_menu::text));

  -- Un solo registro por hueco (el último gana) y sin entradas sin receta.
  select coalesce(jsonb_agg(to_jsonb(e)), '[]'::jsonb) into v_meals
  from (
    select distinct on (r.date, r.slot) r.*
    from jsonb_array_elements(p_meals) with ordinality as j(el, ord)
    cross join lateral jsonb_to_record(j.el) as r(
      date date, slot meal_slot, recipe_id uuid, side_recipe_id uuid, alt_recipe_id uuid,
      attendee_ids jsonb, alt_attendee_ids jsonb
    )
    where r.recipe_id is not null
    order by r.date, r.slot, j.ord desc
  ) e;

  -- La asistencia de estas comidas se borra en cascada.
  delete from menu_meals where menu_id = p_menu and cooked_at is null;

  insert into menu_meals (menu_id, date, slot, recipe_id, side_recipe_id, alt_recipe_id)
  select p_menu, e.date, e.slot, e.recipe_id, e.side_recipe_id, e.alt_recipe_id
  from jsonb_to_recordset(v_meals) as e(
    date date, slot meal_slot, recipe_id uuid, side_recipe_id uuid, alt_recipe_id uuid
  )
  on conflict (menu_id, date, slot) do nothing;

  -- Sentencia aparte: la política RLS de meal_attendance no ve las filas insertadas en la
  -- misma sentencia. Las comidas sin cocinar son justo las recién insertadas.
  insert into meal_attendance (menu_meal_id, person_id, eats_alt)
  select m.id, a.person_id,
         e.alt_recipe_id is not null
           and coalesce(e.alt_attendee_ids, '[]'::jsonb) ? a.person_id::text
  from menu_meals m
  join jsonb_to_recordset(v_meals) as e(
    date date, slot meal_slot, alt_recipe_id uuid, attendee_ids jsonb, alt_attendee_ids jsonb
  ) on e.date = m.date and e.slot = m.slot
  cross join lateral (
    select distinct x::uuid as person_id
    from jsonb_array_elements_text(coalesce(e.attendee_ids, '[]'::jsonb)) x
  ) a
  where m.menu_id = p_menu and m.cooked_at is null;
end;
$$;

grant execute on function replace_menu_meals(uuid, jsonb) to authenticated;
