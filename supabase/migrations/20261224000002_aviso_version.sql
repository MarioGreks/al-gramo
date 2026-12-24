-- Aviso de que hay una APK que instalar a mano (las OTA solo llegan a su mismo runtimeVersion).
-- Sin filas no hay aviso. La app solo lee; se activa desde el SQL Editor (docs/INSTALAR-APK.md).

create table if not exists app_release (
  -- clave fija: como mucho una fila
  id boolean primary key default true check (id),
  runtime_version text not null,
  version text not null,
  url text not null check (url like 'https://%')
);
alter table app_release enable row level security;
revoke all on app_release from anon, authenticated;
grant select on app_release to authenticated;
grant select, insert, update, delete on app_release to service_role;

drop policy if exists app_release_read on app_release;
create policy app_release_read on app_release for select to authenticated using (true);
