-- Versión 1.4.0: valoraciones de recetas, guarnición y receta alternativa en el menú,
-- nuevas raciones de las personas y recalibración de las cantidades de las recetas base.
-- Es idempotente: se puede ejecutar dos veces. Los ajustes de datos (raciones y calibración)
-- se marcan en app_ajustes para no aplicarse nunca dos veces.
-- En una instalación desde cero las migraciones van antes de las semillas: la calibración no
-- toca nada (aún no hay recetas) y las semillas ya traen las cantidades nuevas.

-- Marcas de ajustes de datos ya aplicados. Con RLS y sin políticas: solo la ven los
-- administradores del proyecto (SQL Editor) y service_role.
create table if not exists app_ajustes (
  clave text primary key,
  aplicado_at timestamptz not null default now()
);
alter table app_ajustes enable row level security;

-- Valoraciones: una por receta, hogar y usuario.
create table if not exists recipe_ratings (
  recipe_id uuid not null references recipes(id) on delete cascade,
  household_id uuid not null references households(id) on delete cascade,
  user_id uuid not null default auth.uid(),
  stars smallint not null check (stars between 1 and 5),
  updated_at timestamptz not null default now(),
  primary key (recipe_id, household_id, user_id)
);
create index if not exists recipe_ratings_household_idx on recipe_ratings(household_id);
alter table recipe_ratings enable row level security;
grant select, insert, update, delete on recipe_ratings to authenticated;

drop policy if exists recipe_ratings_select on recipe_ratings;
drop policy if exists recipe_ratings_insert on recipe_ratings;
drop policy if exists recipe_ratings_update on recipe_ratings;
drop policy if exists recipe_ratings_delete on recipe_ratings;
create policy recipe_ratings_select on recipe_ratings for select to authenticated
  using (is_household_member(household_id));
create policy recipe_ratings_insert on recipe_ratings for insert to authenticated
  with check (user_id = auth.uid() and is_household_member(household_id));
create policy recipe_ratings_update on recipe_ratings for update to authenticated
  using (user_id = auth.uid() and is_household_member(household_id))
  with check (user_id = auth.uid() and is_household_member(household_id));
create policy recipe_ratings_delete on recipe_ratings for delete to authenticated
  using (user_id = auth.uid() and is_household_member(household_id));

-- Guarnición y receta alternativa de una comida; y quién come la alternativa.
alter table menu_meals add column if not exists side_recipe_id uuid references recipes(id) on delete set null;
alter table menu_meals add column if not exists alt_recipe_id uuid references recipes(id) on delete set null;
alter table meal_attendance add column if not exists eats_alt boolean not null default false;

-- Raciones: pequeña 1, normal 1.3, grande 1.6 (antes 0.75, 1, 1.3).
do $$
begin
  if exists (select 1 from app_ajustes where clave = 'raciones_1_4') then
    return;
  end if;
  update people set portion_factor = case
    when abs(portion_factor - 0.75) < 0.01 then 1
    when abs(portion_factor - 1) < 0.01 then 1.3
    when abs(portion_factor - 1.3) < 0.01 then 1.6
    else round(portion_factor * 1.3, 2)
  end;
  alter table people alter column portion_factor set default 1.3;
  insert into app_ajustes (clave) values ('raciones_1_4');
end $$;

-- Calibración de las recetas base: x1,2 en aceites y especias, x1,4 en el resto.
-- Redondeo: ud al 0,25; g/ml de 10 o más al múltiplo de 5, y por debajo de 10 a 1 decimal.
do $$
begin
  if exists (select 1 from app_ajustes where clave = 'calibracion_1_4') then
    return;
  end if;
  update recipe_ingredients ri
  set grams_per_serving = case
    when n.unit = 'ud' then greatest(0.25, round(n.x * 4) / 4)
    when n.x >= 10 then round(n.x / 5) * 5
    else greatest(0.1, round(n.x, 1))
  end
  from (
    select r2.recipe_id, r2.ingredient_id, i.unit,
           r2.grams_per_serving * (case when i.aisle = 'aceites_especias' then 1.2 else 1.4 end) as x
    from recipe_ingredients r2
    join recipes r on r.id = r2.recipe_id and r.household_id is null
    join ingredients i on i.id = r2.ingredient_id
  ) n
  where n.recipe_id = ri.recipe_id and n.ingredient_id = ri.ingredient_id;

  -- Después de calibrar, para que no se multiplique.
  insert into recipe_ingredients (recipe_id, ingredient_id, grams_per_serving)
  select r.id, i.id, 30
  from recipes r, ingredients i
  where r.household_id is null and r.title = 'Patatas guisadas con chorizo' and i.slug = 'vino_blanco'
  on conflict do nothing;

  insert into app_ajustes (clave) values ('calibracion_1_4');
end $$;
