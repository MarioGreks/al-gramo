-- Tickets de compra: el gasto de cada semana. No se guardan las líneas del ticket.
create table receipts (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  household_id uuid not null references households(id) on delete cascade,
  -- Lunes de la semana a la que se apunta (la que se ve en la Lista).
  week_start date not null,
  purchased_on date not null,
  store text not null default '',
  total numeric(10, 2) not null check (total > 0),
  created_by uuid default auth.uid(),
  -- El mismo ticket escaneado dos veces.
  unique (household_id, purchased_on, total)
);
create index receipts_week_idx on receipts(household_id, week_start);

alter table receipts enable row level security;
revoke all on receipts from anon, authenticated;
grant select, insert, delete on receipts to authenticated;
grant all on receipts to service_role;

create policy receipts_select on receipts for select to authenticated
  using (is_household_member(household_id));
create policy receipts_insert on receipts for insert to authenticated
  with check (is_household_member(household_id));
create policy receipts_delete on receipts for delete to authenticated
  using (is_household_member(household_id));

-- Guarda un ticket, suma lo comprado a la despensa y marca lo de la lista, todo o nada.
-- p_pantry tiene el formato de p_items en adjust_pantry; p_items son ids de shopping_items sin marcar.
-- SECURITY INVOKER: se aplica RLS, así que solo funciona en hogares de los que se es miembro.
create or replace function save_receipt(
  p_household uuid, p_week date, p_date date, p_store text, p_total numeric, p_pantry jsonb, p_items uuid[]
)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_checked int;
begin
  insert into receipts (household_id, week_start, purchased_on, store, total)
  values (p_household, p_week, p_date, coalesce(p_store, ''), p_total);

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

revoke execute on function save_receipt(uuid, date, date, text, numeric, jsonb, uuid[]) from public, anon;
grant execute on function save_receipt(uuid, date, date, text, numeric, jsonb, uuid[]) to authenticated;
