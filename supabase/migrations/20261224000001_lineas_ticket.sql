-- Lo comprado en cada ticket, con lo pagado: se ve en la pantalla de gasto.
alter table receipts add column lines jsonb not null default '[]'
  check (case when jsonb_typeof(lines) = 'array' then jsonb_array_length(lines) <= 200 else false end);

-- p_lines: [{ name, quantity, kg, unitPrice, price }] con los importes del ticket.
-- Tiene valor por defecto: la app ya instalada sigue llamando con 7 parámetros.
drop function save_receipt(uuid, date, date, text, numeric, jsonb, uuid[]);

create function save_receipt(
  p_household uuid, p_week date, p_date date, p_store text, p_total numeric, p_pantry jsonb, p_items uuid[],
  p_lines jsonb default '[]'
)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_checked int;
begin
  insert into receipts (household_id, week_start, purchased_on, store, total, lines)
  values (p_household, p_week, p_date, coalesce(p_store, ''), p_total, coalesce(p_lines, '[]'));

  update shopping_items
  set checked = true, checked_by = auth.uid(), checked_at = now()
  where household_id = p_household and id = any(p_items) and not checked;
  get diagnostics v_checked = row_count;
  -- Otro móvil marcó algo mientras se revisaba el ticket: su compra ya está en la despensa.
  if v_checked <> coalesce(cardinality(p_items), 0) then
    raise exception 'La lista ha cambiado mientras revisabas el ticket. Repásalo y vuelve a guardar.';
  end if;

  if p_pantry is not null and p_pantry <> '[]'::jsonb then
    perform adjust_pantry(p_household, p_pantry);
  end if;
end;
$$;

revoke execute on function save_receipt(uuid, date, date, text, numeric, jsonb, uuid[], jsonb) from public, anon;
grant execute on function save_receipt(uuid, date, date, text, numeric, jsonb, uuid[], jsonb) to authenticated;
