-- Preferencias del menú compartidas por el hogar (tiempo máximo de preparación y presupuesto).
-- Formato de menu_prefs:
--   { "maxPrepWeekday": number|null, "maxPrepWeekend": number|null, "weeklyBudget": number|null }
-- maxPrepWeekday / maxPrepWeekend: minutos máximos de preparación (lunes-viernes / sábado-domingo).
-- weeklyBudget: euros máximos de la compra semanal. null (o ausente) = sin límite.

alter table households add column if not exists menu_prefs jsonb not null default '{}'::jsonb;

-- La política households_update solo deja actualizar a los administradores. Las preferencias
-- las debe poder cambiar cualquier miembro, sin abrirle el resto de columnas (nombre, código),
-- así que se hace con una función SECURITY DEFINER que comprueba la pertenencia y valida el formato.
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
  update public.households set menu_prefs = clean where id = p_household returning * into h;
  return h;
end;
$$;

revoke all on function set_menu_prefs(uuid, jsonb) from public;
grant execute on function set_menu_prefs(uuid, jsonb) to authenticated;
