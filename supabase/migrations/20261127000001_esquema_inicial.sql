-- Al Gramo: esquema inicial (tablas, seguridad por hogar, RPC y tiempo real).
-- Identificadores en inglés, comentarios en español.

-- gen_random_uuid() es nativa desde PostgreSQL 13: no hace falta pgcrypto.

-- ---------------------------------------------------------------- tipos
create type meal_slot as enum ('comida', 'cena');
create type recipe_source as enum ('base', 'ia', 'hogar');
create type amount_unit as enum ('g', 'ml', 'ud');

-- ---------------------------------------------------------------- hogares
create table households (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null,
  invite_code text not null unique
);

create table household_members (
  household_id uuid not null references households(id) on delete cascade,
  user_id uuid not null,
  role text not null default 'miembro' check (role in ('admin', 'miembro')),
  created_at timestamptz not null default now(),
  primary key (household_id, user_id)
);
create index household_members_user_idx on household_members(user_id);

create table people (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  household_id uuid not null references households(id) on delete cascade,
  name text not null,
  -- ración: pequeña 1, normal 1.3, grande 1.6 (el default lo cambia la migración 20261203000001)
  portion_factor numeric not null default 1 check (portion_factor > 0),
  allergens text[] not null default '{}',
  disliked_ingredient_ids uuid[] not null default '{}',
  is_active boolean not null default true
);
create index people_household_idx on people(household_id);

-- ---------------------------------------------------------------- catálogo
create table supermarkets (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  slug text not null unique,
  name text not null
);

insert into supermarkets (slug, name) values
  ('mercadona', 'Mercadona'),
  ('carrefour', 'Carrefour'),
  ('dia', 'Dia'),
  ('lidl', 'Lidl'),
  ('alcampo', 'Alcampo')
on conflict (slug) do nothing;

create table ingredients (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  slug text not null unique,
  name text not null,
  category text not null,
  aisle text not null,
  unit amount_unit not null default 'g',
  -- gramos que pesa una unidad (p. ej. huevo = 60), solo si unit = 'ud'
  grams_per_unit numeric,
  -- alérgenos UE en slug: gluten, crustaceos, huevo, pescado, cacahuete, soja,
  -- lactosa, frutos_secos, apio, mostaza, sesamo, sulfitos, altramuces, moluscos
  allergens text[] not null default '{}'
);

create table products (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  supermarket_id uuid not null references supermarkets(id),
  external_id text not null,
  name text not null,
  brand text,
  package_amount numeric,
  package_unit amount_unit,
  price numeric,
  -- €/kg, €/l o €/ud según package_unit
  unit_price numeric,
  ingredient_id uuid references ingredients(id) on delete set null,
  category_path text,
  image_url text,
  is_active boolean not null default true,
  updated_at timestamptz not null default now(),
  unique (supermarket_id, external_id)
);
create index products_ingredient_idx on products(ingredient_id);

create table preferred_products (
  household_id uuid not null references households(id) on delete cascade,
  ingredient_id uuid not null references ingredients(id) on delete cascade,
  product_id uuid not null references products(id) on delete cascade,
  primary key (household_id, ingredient_id)
);

-- ---------------------------------------------------------------- recetas
create table recipes (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  title text not null,
  description text,
  steps text[] not null default '{}',
  base_servings int not null default 1 check (base_servings > 0),
  prep_minutes int,
  meal_slots meal_slot[] not null default '{comida,cena}',
  category text,
  tags text[] not null default '{}',
  photo_url text,
  photo_credit text,
  source recipe_source not null default 'base',
  -- null en recetas base
  household_id uuid references households(id) on delete cascade
);
create index recipes_household_idx on recipes(household_id);

create table recipe_ingredients (
  recipe_id uuid not null references recipes(id) on delete cascade,
  ingredient_id uuid not null references ingredients(id),
  -- cantidad por ración, en la unidad del ingrediente (g, ml o ud)
  grams_per_serving numeric not null check (grams_per_serving > 0),
  optional boolean not null default false,
  primary key (recipe_id, ingredient_id)
);
create index recipe_ingredients_ingredient_idx on recipe_ingredients(ingredient_id);

-- ---------------------------------------------------------------- menús
create table menus (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  household_id uuid not null references households(id) on delete cascade,
  week_start date not null,
  supermarket_id uuid references supermarkets(id),
  unique (household_id, week_start)
);

create table menu_meals (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  menu_id uuid not null references menus(id) on delete cascade,
  date date not null,
  slot meal_slot not null,
  recipe_id uuid not null references recipes(id),
  cooked_at timestamptz,
  unique (menu_id, date, slot)
);

create table meal_attendance (
  menu_meal_id uuid not null references menu_meals(id) on delete cascade,
  person_id uuid not null references people(id) on delete cascade,
  primary key (menu_meal_id, person_id)
);

-- ---------------------------------------------------------------- compra y despensa
create table shopping_items (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  household_id uuid not null references households(id) on delete cascade,
  menu_id uuid references menus(id) on delete cascade,
  ingredient_id uuid references ingredients(id),
  custom_name text,
  product_id uuid references products(id),
  needed_amount numeric,
  unit amount_unit,
  packages int,
  estimated_price numeric,
  aisle text,
  checked boolean not null default false,
  checked_by uuid,
  checked_at timestamptz
);
create index shopping_items_household_idx on shopping_items(household_id);

create table pantry_items (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  household_id uuid not null references households(id) on delete cascade,
  ingredient_id uuid not null references ingredients(id),
  amount numeric not null default 0,
  unit amount_unit not null default 'g',
  updated_at timestamptz not null default now(),
  unique (household_id, ingredient_id)
);

-- básicos fijos (leche, pan, fruta...)
create table household_staples (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  household_id uuid not null references households(id) on delete cascade,
  ingredient_id uuid not null references ingredients(id),
  weekly_amount numeric not null,
  unique (household_id, ingredient_id)
);

-- ---------------------------------------------------------------- seguridad
create or replace function is_household_member(hid uuid)
returns boolean
language sql
security definer
stable
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.household_members m
    where m.household_id = hid and m.user_id = auth.uid()
  );
$$;

create or replace function is_household_admin(hid uuid)
returns boolean
language sql
security definer
stable
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.household_members m
    where m.household_id = hid and m.user_id = auth.uid() and m.role = 'admin'
  );
$$;

alter table households enable row level security;
alter table household_members enable row level security;
alter table people enable row level security;
alter table supermarkets enable row level security;
alter table ingredients enable row level security;
alter table products enable row level security;
alter table preferred_products enable row level security;
alter table recipes enable row level security;
alter table recipe_ingredients enable row level security;
alter table menus enable row level security;
alter table menu_meals enable row level security;
alter table meal_attendance enable row level security;
alter table shopping_items enable row level security;
alter table pantry_items enable row level security;
alter table household_staples enable row level security;

-- Permisos de tabla (RLS decide después qué filas).
grant usage on schema public to anon, authenticated;
revoke all on all tables in schema public from anon;
revoke all on supermarkets, ingredients, products from authenticated;
grant select on supermarkets, ingredients, products to authenticated;
grant select, insert, update, delete on
  people, preferred_products, recipes, recipe_ingredients, menus, menu_meals,
  meal_attendance, shopping_items, pantry_items, household_staples to authenticated;
-- hogares y miembros: se crean solo por RPC
grant select, update on households to authenticated;
grant select, delete on household_members to authenticated;
-- Los conectores de supermercados usan service_role (se salta RLS, pero necesita
-- permisos de tabla si el proyecto no los concede automáticamente).
grant all on all tables in schema public to service_role;

-- Catálogo: solo lectura para usuarios autenticados.
create policy supermarkets_select on supermarkets for select to authenticated using (true);
create policy ingredients_select on ingredients for select to authenticated using (true);
create policy products_select on products for select to authenticated using (true);

-- Hogares.
create policy households_select on households for select to authenticated
  using (is_household_member(id));
create policy households_update on households for update to authenticated
  using (is_household_admin(id)) with check (is_household_admin(id));

create policy members_select on household_members for select to authenticated
  using (is_household_member(household_id));
-- Cada uno puede salir del hogar; un admin puede expulsar.
create policy members_delete on household_members for delete to authenticated
  using (user_id = auth.uid() or is_household_admin(household_id));

-- Tablas con household_id directo: CRUD solo para miembros.
do $$
declare
  t text;
begin
  foreach t in array array[
    'people', 'preferred_products', 'menus', 'shopping_items',
    'pantry_items', 'household_staples'
  ] loop
    execute format('create policy %I on %I for select to authenticated using (is_household_member(household_id))', t || '_select', t);
    execute format('create policy %I on %I for insert to authenticated with check (is_household_member(household_id))', t || '_insert', t);
    execute format('create policy %I on %I for update to authenticated using (is_household_member(household_id)) with check (is_household_member(household_id))', t || '_update', t);
    execute format('create policy %I on %I for delete to authenticated using (is_household_member(household_id))', t || '_delete', t);
  end loop;
end $$;

-- Recetas: las base (household_id null) las ve cualquiera; las del hogar, sus miembros.
create policy recipes_select on recipes for select to authenticated
  using (household_id is null or is_household_member(household_id));
create policy recipes_insert on recipes for insert to authenticated
  with check (household_id is not null and is_household_member(household_id));
create policy recipes_update on recipes for update to authenticated
  using (household_id is not null and is_household_member(household_id))
  with check (household_id is not null and is_household_member(household_id));
create policy recipes_delete on recipes for delete to authenticated
  using (household_id is not null and is_household_member(household_id));

-- Ingredientes de receta: a través de la receta padre.
create policy recipe_ingredients_select on recipe_ingredients for select to authenticated
  using (exists (select 1 from recipes r where r.id = recipe_id
    and (r.household_id is null or is_household_member(r.household_id))));
create policy recipe_ingredients_insert on recipe_ingredients for insert to authenticated
  with check (exists (select 1 from recipes r where r.id = recipe_id
    and r.household_id is not null and is_household_member(r.household_id)));
create policy recipe_ingredients_update on recipe_ingredients for update to authenticated
  using (exists (select 1 from recipes r where r.id = recipe_id
    and r.household_id is not null and is_household_member(r.household_id)))
  with check (exists (select 1 from recipes r where r.id = recipe_id
    and r.household_id is not null and is_household_member(r.household_id)));
create policy recipe_ingredients_delete on recipe_ingredients for delete to authenticated
  using (exists (select 1 from recipes r where r.id = recipe_id
    and r.household_id is not null and is_household_member(r.household_id)));

-- Comidas del menú: a través de menus.
create policy menu_meals_select on menu_meals for select to authenticated
  using (exists (select 1 from menus m where m.id = menu_id and is_household_member(m.household_id)));
create policy menu_meals_insert on menu_meals for insert to authenticated
  with check (exists (select 1 from menus m where m.id = menu_id and is_household_member(m.household_id)));
create policy menu_meals_update on menu_meals for update to authenticated
  using (exists (select 1 from menus m where m.id = menu_id and is_household_member(m.household_id)))
  with check (exists (select 1 from menus m where m.id = menu_id and is_household_member(m.household_id)));
create policy menu_meals_delete on menu_meals for delete to authenticated
  using (exists (select 1 from menus m where m.id = menu_id and is_household_member(m.household_id)));

-- Asistencia: a través de menu_meals -> menus.
create policy meal_attendance_select on meal_attendance for select to authenticated
  using (exists (select 1 from menu_meals mm join menus m on m.id = mm.menu_id
    where mm.id = menu_meal_id and is_household_member(m.household_id)));
create policy meal_attendance_insert on meal_attendance for insert to authenticated
  with check (exists (select 1 from menu_meals mm join menus m on m.id = mm.menu_id
    where mm.id = menu_meal_id and is_household_member(m.household_id)));
create policy meal_attendance_update on meal_attendance for update to authenticated
  using (exists (select 1 from menu_meals mm join menus m on m.id = mm.menu_id
    where mm.id = menu_meal_id and is_household_member(m.household_id)))
  with check (exists (select 1 from menu_meals mm join menus m on m.id = mm.menu_id
    where mm.id = menu_meal_id and is_household_member(m.household_id)));
create policy meal_attendance_delete on meal_attendance for delete to authenticated
  using (exists (select 1 from menu_meals mm join menus m on m.id = mm.menu_id
    where mm.id = menu_meal_id and is_household_member(m.household_id)));

-- ---------------------------------------------------------------- RPC
-- Código de invitación: 6 caracteres sin ambiguos (sin 0, O, 1, I).
create or replace function generate_invite_code()
returns text
language plpgsql
volatile
set search_path = public, pg_temp
as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  code text;
begin
  loop
    code := '';
    for i in 1..6 loop
      code := code || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from public.households where invite_code = code);
  end loop;
  return code;
end;
$$;

create or replace function create_household(p_name text)
returns households
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  uid uuid := auth.uid();
  h public.households;
begin
  if uid is null then
    raise exception 'Debes iniciar sesión para crear un hogar.';
  end if;
  if p_name is null or btrim(p_name) = '' then
    raise exception 'El hogar necesita un nombre.';
  end if;
  insert into public.households (name, invite_code)
    values (btrim(p_name), public.generate_invite_code())
    returning * into h;
  insert into public.household_members (household_id, user_id, role)
    values (h.id, uid, 'admin');
  return h;
end;
$$;

create or replace function join_household(p_code text)
returns households
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  uid uuid := auth.uid();
  h public.households;
begin
  if uid is null then
    raise exception 'Debes iniciar sesión para unirte a un hogar.';
  end if;
  select * into h from public.households
    where invite_code = upper(btrim(coalesce(p_code, '')));
  if not found then
    raise exception 'No existe ningún hogar con ese código de invitación.';
  end if;
  insert into public.household_members (household_id, user_id, role)
    values (h.id, uid, 'miembro')
    on conflict (household_id, user_id) do nothing;
  return h;
end;
$$;

create or replace function regenerate_invite_code(hid uuid)
returns households
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  h public.households;
begin
  if not public.is_household_admin(hid) then
    raise exception 'Solo un administrador del hogar puede regenerar el código.';
  end if;
  update public.households set invite_code = public.generate_invite_code()
    where id = hid returning * into h;
  return h;
end;
$$;

revoke all on function generate_invite_code() from public;
revoke all on function create_household(text), join_household(text), regenerate_invite_code(uuid) from public;
grant execute on function is_household_member(uuid), is_household_admin(uuid) to authenticated;
grant execute on function create_household(text), join_household(text), regenerate_invite_code(uuid) to authenticated;

-- ---------------------------------------------------------------- tiempo real
do $$
declare
  t text;
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
  foreach t in array array['shopping_items', 'pantry_items', 'menu_meals', 'meal_attendance'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
