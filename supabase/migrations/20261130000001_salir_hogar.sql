-- Salir de un hogar. Si no queda nadie se borra el hogar entero (la cascada borra sus datos);
-- si quedan miembros pero ningún admin, el más antiguo pasa a admin.
create or replace function leave_household(hid uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'Debes iniciar sesión para salir de un hogar.';
  end if;
  if not exists (select 1 from public.household_members where household_id = hid and user_id = uid) then
    raise exception 'No perteneces a ese hogar.';
  end if;

  delete from public.household_members where household_id = hid and user_id = uid;

  if not exists (select 1 from public.household_members where household_id = hid) then
    delete from public.households where id = hid;
  elsif not exists (select 1 from public.household_members where household_id = hid and role = 'admin') then
    update public.household_members set role = 'admin'
    where household_id = hid
      and user_id = (
        select user_id from public.household_members
        where household_id = hid order by created_at, user_id limit 1
      );
  end if;
end;
$$;

revoke all on function leave_household(uuid) from public;
grant execute on function leave_household(uuid) to authenticated;
