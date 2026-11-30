-- Rehacer la lista de la compra de forma atómica: borra las líneas de ingrediente sin tachar
-- del menú y inserta las nuevas en una sola transacción, para que dos ejecuciones cruzadas
-- (botón «Rehacer» + recálculo automático, o dos móviles) no dupliquen líneas y un fallo de
-- red no deje la lista vacía.
-- p_rows = [{"ingredient_id": "<uuid>", "product_id": "<uuid>", "needed_amount": 250,
--            "unit": "g", "packages": 1, "estimated_price": 1.5, "aisle": "Lácteos"}, ...]
-- Se conservan las líneas tachadas y las sueltas (custom_name). household_id y menu_id se
-- fuerzan a los parámetros, se ponga lo que se ponga en las filas.
-- SECURITY INVOKER: se aplica RLS, así que solo funciona en hogares de los que se es miembro.
-- El candado de aviso por menú hace que una segunda ejecución espere a que acabe la primera
-- (y vea ya sus filas) en vez de borrar y insertar a la vez.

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
  );
end;
$$;

grant execute on function replace_shopping_items(uuid, uuid, jsonb) to authenticated;
