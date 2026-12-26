-- Ajuste del menú «Aprovechar lo que hay en casa»: set_menu_prefs acepta también
--   { "pantryFirst": boolean }   (null o ausente = false)
-- El resto de la función es igual que en 20261128000002_preferencias_menu.sql.

create or replace function set_menu_prefs(p_household uuid, p_prefs jsonb)
returns households
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  h public.households;
  k text;
  v jsonb;
  clean jsonb := '{}'::jsonb;
begin
  if auth.uid() is null or not public.is_household_member(p_household) then
    raise exception 'No perteneces a ese hogar.';
  end if;
  if p_prefs is null or jsonb_typeof(p_prefs) <> 'object' then
    raise exception 'Las preferencias deben ser un objeto JSON.';
  end if;
  foreach k in array array['maxPrepWeekday', 'maxPrepWeekend', 'weeklyBudget'] loop
    v := p_prefs -> k;
    if v is null or jsonb_typeof(v) = 'null' then
      clean := clean || jsonb_build_object(k, null);
    elsif jsonb_typeof(v) = 'number' and (v #>> '{}')::numeric > 0 then
      clean := clean || jsonb_build_object(k, v);
    else
      raise exception 'El valor de % debe ser un número mayor que 0 o null.', k;
    end if;
  end loop;
  v := p_prefs -> 'pantryFirst';
  if v is not null and jsonb_typeof(v) not in ('boolean', 'null') then
    raise exception 'El valor de pantryFirst debe ser true, false o null.';
  end if;
  clean := clean || jsonb_build_object('pantryFirst', coalesce(v = 'true'::jsonb, false));

  update public.households set menu_prefs = clean where id = p_household returning * into h;
  return h;
end;
$$;

revoke all on function set_menu_prefs(uuid, jsonb) from public;
grant execute on function set_menu_prefs(uuid, jsonb) to authenticated;
