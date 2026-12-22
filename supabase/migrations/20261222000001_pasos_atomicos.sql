-- Pasos atómicos: tachar, cocinar y añadir un plato pasan cada uno en una sola transacción
-- en el servidor, para que un fallo de red no deje la línea tachada (o la comida cocinada)
-- sin ajustar la despensa, ni una comida sin comensales.
-- SECURITY INVOKER: se aplica RLS, así que solo funciona en hogares de los que se es miembro.
-- p_pantry tiene el formato de p_items en adjust_pantry.

-- Tacha o destacha una línea. Devuelve false (sin tocar la despensa) si ya estaba así.
create or replace function check_shopping_item(p_item uuid, p_checked boolean, p_pantry jsonb)
returns boolean
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_household uuid;
begin
  update shopping_items
  set checked = p_checked,
      checked_by = case when p_checked then auth.uid() end,
      checked_at = case when p_checked then now() end
  where id = p_item and checked = not p_checked
  returning household_id into v_household;

  if not found then
    return false;
  end if;
  if p_pantry is not null and p_pantry <> '[]'::jsonb then
    perform adjust_pantry(v_household, p_pantry);
  end if;
  return true;
end;
$$;

grant execute on function check_shopping_item(uuid, boolean, jsonb) to authenticated;

-- Marca una comida como cocinada. Devuelve false (sin descontar) si ya lo estaba.
create or replace function mark_meal_cooked(p_meal uuid, p_pantry jsonb)
returns boolean
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_menu uuid;
begin
  update menu_meals
  set cooked_at = now()
  where id = p_meal and cooked_at is null
  returning menu_id into v_menu;

  if not found then
    return false;
  end if;
  if p_pantry is not null and p_pantry <> '[]'::jsonb then
    perform adjust_pantry((select household_id from menus where id = v_menu), p_pantry);
  end if;
  return true;
end;
$$;

grant execute on function mark_meal_cooked(uuid, jsonb) to authenticated;

-- Añade un plato a un hueco del menú con sus comensales. Devuelve el id de la comida.
create or replace function add_menu_meal(
  p_menu uuid, p_date date, p_slot meal_slot, p_recipe uuid, p_side uuid, p_attendees uuid[]
)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_meal uuid;
begin
  insert into menu_meals (menu_id, date, slot, recipe_id, side_recipe_id)
  values (p_menu, p_date, p_slot, p_recipe, p_side)
  returning id into v_meal;

  -- Sentencia aparte: la política RLS de meal_attendance no ve las filas insertadas en la
  -- misma sentencia.
  insert into meal_attendance (menu_meal_id, person_id)
  select distinct v_meal, a from unnest(p_attendees) as a;

  return v_meal;
end;
$$;

grant execute on function add_menu_meal(uuid, date, meal_slot, uuid, uuid, uuid[]) to authenticated;

-- Como en 20261202000001, pero sin repetir un recordatorio (línea sin producto) que ya
-- está tachado en ese menú.
create or replace function replace_shopping_items(p_household uuid, p_menu uuid, p_rows jsonb)
returns void
language plpgsql
security invoker
set search_path = public
as $$
begin
  if p_rows is null or jsonb_typeof(p_rows) <> 'array' then
    raise exception 'p_rows debe ser una lista JSON';
  end if;

  perform pg_advisory_xact_lock(hashtext(p_menu::text));

  delete from shopping_items
  where household_id = p_household
    and menu_id = p_menu
    and checked = false
    and custom_name is null;

  -- jsonb_to_recordset (y no jsonb_populate_recordset) para que lo no indicado quede en null
  -- y el resto de columnas (id, created_at, checked...) usen su valor por defecto.
  insert into shopping_items
    (household_id, menu_id, ingredient_id, product_id, needed_amount, unit, packages, estimated_price, aisle)
  select p_household, p_menu, r.ingredient_id, r.product_id, r.needed_amount, r.unit,
         r.packages, r.estimated_price, r.aisle
  from jsonb_to_recordset(p_rows) as r(
    ingredient_id uuid, product_id uuid, needed_amount numeric, unit amount_unit,
    packages int, estimated_price numeric, aisle text
  )
  where r.product_id is not null or not exists (
    select 1 from shopping_items s
    where s.household_id = p_household
      and s.menu_id = p_menu
      and s.checked
      and s.product_id is null
      and s.custom_name is null
      and s.ingredient_id = r.ingredient_id
  );
end;
$$;

grant execute on function replace_shopping_items(uuid, uuid, jsonb) to authenticated;
