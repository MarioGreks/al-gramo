-- Lo que Gemini ha decidido sobre los productos que las reglas no asocian a ningún ingrediente.
-- ingredient_id null = «ninguno»; se guarda para no volver a preguntar.
-- Solo la usa la clave de servicio (tarea diaria y función clasificar-productos).
-- Para volver a preguntar (p. ej. tras añadir ingredientes), borra las filas.

create table if not exists product_classifications (
  supermarket text not null,
  external_id text not null,
  -- nombre preguntado: si el súper lo cambia, se vuelve a preguntar
  name text not null,
  ingredient_id uuid references ingredients(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (supermarket, external_id)
);
alter table product_classifications enable row level security;
revoke all on product_classifications from anon, authenticated;
grant select, insert, update, delete on product_classifications to service_role;
