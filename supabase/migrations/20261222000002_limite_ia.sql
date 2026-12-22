-- Límite diario de uso de la IA (foto y audio de la nevera): 20 usos por usuario y 1000 en
-- total, para que nadie agote la cuota gratuita de Gemini.
-- La tabla no es accesible desde la app: solo la toca use_ai_quota (SECURITY DEFINER).

create table if not exists ai_usage (
  user_id uuid not null,
  day date not null,
  uses int not null,
  primary key (user_id, day)
);
alter table ai_usage enable row level security;
revoke all on ai_usage from anon, authenticated;

-- Apunta un uso del usuario actual. Devuelve false (sin apuntar) si ya no le quedan.
create or replace function use_ai_quota()
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  -- En UTC y no current_date: el cliente puede elegir la zona horaria de su petición y así
  -- borraría los usos de hoy.
  v_day date := (now() at time zone 'utc')::date;
begin
  if v_user is null then
    raise exception 'Tienes que iniciar sesión.';
  end if;

  -- Candado único: el tope total también cuenta los usos de los demás.
  perform pg_advisory_xact_lock(hashtext('use_ai_quota'));

  delete from ai_usage where day < v_day;

  if coalesce((select uses from ai_usage where user_id = v_user and day = v_day), 0) >= 20
     or coalesce((select sum(uses) from ai_usage where day = v_day), 0) >= 1000 then
    return false;
  end if;

  insert into ai_usage as u (user_id, day, uses)
  values (v_user, v_day, 1)
  on conflict (user_id, day) do update set uses = u.uses + 1;
  return true;
end;
$$;

revoke execute on function use_ai_quota() from public, anon;
grant execute on function use_ai_quota() to authenticated;
