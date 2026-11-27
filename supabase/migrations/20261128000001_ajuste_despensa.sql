-- Ajuste atómico de la despensa: suma o resta cantidades en el servidor, para que dos
-- móviles que actualizan a la vez no se pisen.
-- p_items = [{"ingredient_id": "<uuid>", "delta": 250, "unit": "g"}, ...]
-- SECURITY INVOKER: se aplica RLS, así que solo funciona en hogares de los que se es miembro.
-- Cada ingrediente se ajusta con un único INSERT ... ON CONFLICT DO UPDATE (atómico por fila:
-- la cantidad nueva se calcula con la fila ya bloqueada, nunca con una lectura anterior).
-- Los ingredientes se procesan ordenados por id para evitar bloqueos cruzados entre móviles.

create or replace function adjust_pantry(p_household uuid, p_items jsonb)
returns setof pantry_items
language plpgsql
security invoker
set search_path = public
as $$
declare
  r record;
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' then
    raise exception 'p_items debe ser una lista JSON';
  end if;

  for r in
    -- Varias líneas del mismo ingrediente se suman antes (ON CONFLICT no admite duplicados).
    select (x->>'ingredient_id')::uuid as ingredient_id,
           sum((x->>'delta')::numeric) as delta,
           coalesce((array_agg((x->>'unit')::amount_unit))[1], 'g') as unit
    from jsonb_array_elements(p_items) x
    group by 1
    order by 1
  loop
    return query
      insert into pantry_items as p (household_id, ingredient_id, amount, unit, updated_at)
      values (p_household, r.ingredient_id, greatest(0, r.delta), r.unit, now())
      on conflict (household_id, ingredient_id) do update
        set amount = greatest(0, p.amount + r.delta),
            updated_at = now()
      returning p.*;
  end loop;
end;
$$;

grant execute on function adjust_pantry(uuid, jsonb) to authenticated;
