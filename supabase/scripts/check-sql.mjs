// Comprobación local del SQL de Al Gramo en un Postgres en memoria (PGlite).
// Uso: npm run check (desde la carpeta supabase)
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const leer = (ruta) => readFileSync(join(raiz, ruta), 'utf8');

const UE14 = [
  'gluten', 'crustaceos', 'huevo', 'pescado', 'cacahuete', 'soja', 'lactosa',
  'frutos_secos', 'apio', 'mostaza', 'sesamo', 'sulfitos', 'altramuces', 'moluscos',
];
const USUARIO_A = '11111111-1111-4111-8111-111111111111';
const USUARIO_B = '22222222-2222-4222-8222-222222222222';

const resultados = [];
function registrar(nombre, ok, detalle = '') {
  resultados.push({ nombre, ok });
  console.log(`${ok ? 'OK   ' : 'FALLO'} ${nombre}${detalle ? ' - ' + detalle : ''}`);
}

const db = new PGlite();

// Lo mínimo que Supabase da hecho.
async function prepararSupabase() {
  await db.exec(`
    create role anon nologin;
    create role authenticated nologin;
    create role service_role nologin bypassrls;
    create schema auth;
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
    $$;
    grant usage on schema auth to anon, authenticated, service_role;
    grant execute on function auth.uid() to anon, authenticated, service_role;
    grant all on schema public to anon, authenticated, service_role;
  `);
}

async function aplicar(ruta) {
  try {
    await db.exec(leer(ruta));
    registrar(`Aplicar ${ruta}`, true);
  } catch (e) {
    registrar(`Aplicar ${ruta}`, false, e.message);
    console.error(`\nNo se pudo aplicar ${ruta}: ${e.message}`);
    process.exit(1);
  }
}

async function comoUsuario(uid, fn) {
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [uid]);
  await db.exec('set role authenticated');
  try {
    return await fn();
  } finally {
    await db.exec('reset role');
    await db.exec(`select set_config('request.jwt.claim.sub', '', false)`);
  }
}

async function comprobar(nombre, fn) {
  try {
    const r = await fn();
    registrar(nombre, r === true || r === undefined, typeof r === 'string' ? r : '');
  } catch (e) {
    registrar(nombre, false, e.message);
  }
}

async function falla(fn) {
  try {
    await fn();
    return null;
  } catch (e) {
    return e.message;
  }
}

const cuenta = async (sql, params) => Number((await db.query(sql, params)).rows[0].n);

await prepararSupabase();
await aplicar('migrations/20261127000001_esquema_inicial.sql');
await aplicar('seed/01_ingredientes.sql');
await aplicar('seed/02_recetas.sql');

// ---------------------------------------------------------------- datos
await comprobar('Al menos 140 ingredientes', async () => {
  const n = await cuenta('select count(*) n from ingredients');
  return n >= 140 || `solo ${n}`;
});
await comprobar('Al menos 48 recetas base', async () => {
  const n = await cuenta('select count(*) n from recipes');
  return n >= 48 || `solo ${n}`;
});
await comprobar('Toda receta tiene al menos 3 ingredientes', async () => {
  const r = await db.query(`
    select r.title from recipes r
    left join recipe_ingredients ri on ri.recipe_id = r.id
    group by r.id, r.title having count(ri.ingredient_id) < 3`);
  return r.rows.length === 0 || 'con menos de 3: ' + r.rows.map((x) => x.title).join(', ');
});
await comprobar('Ningún recipe_ingredients con ingrediente nulo', async () => {
  return (await cuenta('select count(*) n from recipe_ingredients where ingredient_id is null')) === 0;
});
await comprobar('Alérgenos solo de la lista de 14 de la UE', async () => {
  const r = await db.query(
    `select distinct a from ingredients, unnest(allergens) a where a <> all($1::text[])`,
    [UE14],
  );
  return r.rows.length === 0 || 'inválidos: ' + r.rows.map((x) => x.a).join(', ');
});
await comprobar('Pasillos solo del conjunto fijo', async () => {
  const r = await db.query(`select distinct aisle from ingredients where aisle <> all($1::text[])`, [[
    'fruta_verdura', 'carne', 'pescado', 'charcuteria_quesos', 'lacteos_huevos', 'panaderia',
    'despensa', 'conservas', 'congelados', 'aceites_especias', 'bebidas',
  ]]);
  return r.rows.length === 0 || 'inválidos: ' + r.rows.map((x) => x.aisle).join(', ');
});
await comprobar('Recetas base con 3-7 pasos, sin foto y con franja', async () => {
  const r = await db.query(`select title from recipes where
    coalesce(array_length(steps,1),0) not between 3 and 7 or photo_url is not null
    or photo_credit is not null or household_id is not null or cardinality(meal_slots) = 0`);
  return r.rows.length === 0 || r.rows.map((x) => x.title).join(', ');
});
await comprobar('Etiquetas sin_gluten / sin_lactosa coherentes con los alérgenos', async () => {
  const r = await db.query(`
    select distinct r.title from recipes r
    join recipe_ingredients ri on ri.recipe_id = r.id
    join ingredients i on i.id = ri.ingredient_id
    where ('sin_gluten' = any(r.tags) and 'gluten' = any(i.allergens))
       or ('sin_lactosa' = any(r.tags) and 'lactosa' = any(i.allergens))`);
  return r.rows.length === 0 || 'incoherentes: ' + r.rows.map((x) => x.title).join(', ');
});
await comprobar('Ingredientes en "ud" con grams_per_unit', async () => {
  const r = await db.query(`select slug from ingredients where unit = 'ud' and grams_per_unit is null`);
  return r.rows.length === 0 || r.rows.map((x) => x.slug).join(', ');
});
await comprobar('Supermercados insertados (5)', async () => (await cuenta('select count(*) n from supermarkets')) === 5);
await comprobar('Publicación realtime con 4 tablas', async () => {
  const n = await cuenta(`select count(*) n from pg_publication_tables where pubname = 'supabase_realtime'`);
  return n === 4 || `hay ${n}`;
});
await comprobar('RLS activado en todas las tablas de public', async () => {
  const r = await db.query(`select relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity`);
  return r.rows.length === 0 || 'sin RLS: ' + r.rows.map((x) => x.relname).join(', ');
});

// ---------------------------------------------------------------- RLS
let hogar;
await comprobar('A crea hogar con create_household (código de 6 sin ambiguos)', async () => {
  hogar = await comoUsuario(USUARIO_A, async () =>
    (await db.query(`select * from create_household('Hogar de prueba')`)).rows[0]);
  return /^[A-HJ-NP-Z2-9]{6}$/.test(hogar.invite_code) || `código ${hogar.invite_code}`;
});
await comprobar('A ve su hogar y es admin', async () => {
  return comoUsuario(USUARIO_A, async () => {
    const h = await cuenta('select count(*) n from households');
    const m = await db.query('select role from household_members');
    return (h === 1 && m.rows.length === 1 && m.rows[0].role === 'admin') || 'no ve su hogar';
  });
});
await comprobar('A crea una persona en su hogar', async () => {
  await comoUsuario(USUARIO_A, () =>
    db.query(`insert into people (household_id, name) values ($1, 'Persona 1')`, [hogar.id]));
});
await comprobar('B no ve el hogar ni sus personas', async () => {
  return comoUsuario(USUARIO_B, async () => {
    const h = await cuenta('select count(*) n from households');
    const p = await cuenta('select count(*) n from people');
    const m = await cuenta('select count(*) n from household_members');
    return (h === 0 && p === 0 && m === 0) || `ve ${h} hogares, ${p} personas, ${m} miembros`;
  });
});
await comprobar('B no puede insertar personas en el hogar de A', async () => {
  const err = await comoUsuario(USUARIO_B, () =>
    falla(() => db.query(`insert into people (household_id, name) values ($1, 'Intruso')`, [hogar.id])));
  return err !== null || 'B pudo insertar';
});
await comprobar('join_household con código inexistente da error en español', async () => {
  const err = await comoUsuario(USUARIO_B, () => falla(() => db.query(`select * from join_household('ZZZZZZ')`)));
  return (err && err.includes('No existe ningún hogar')) || `error: ${err}`;
});
await comprobar('B se une con el código en minúsculas y ya lo ve', async () => {
  return comoUsuario(USUARIO_B, async () => {
    await db.query('select * from join_household($1)', [hogar.invite_code.toLowerCase()]);
    // idempotente
    await db.query('select * from join_household($1)', [hogar.invite_code.toLowerCase()]);
    const h = await cuenta('select count(*) n from households');
    const p = await cuenta('select count(*) n from people');
    const m = await db.query(`select role from household_members where user_id = $1`, [USUARIO_B]);
    return (h === 1 && p === 1 && m.rows.length === 1 && m.rows[0].role === 'miembro') || `h=${h} p=${p}`;
  });
});
await comprobar('B (miembro) no puede regenerar el código', async () => {
  const err = await comoUsuario(USUARIO_B, () => falla(() => db.query('select * from regenerate_invite_code($1)', [hogar.id])));
  return err !== null || 'B pudo regenerar';
});
await comprobar('A (admin) regenera el código', async () => {
  const r = await comoUsuario(USUARIO_A, async () =>
    (await db.query('select * from regenerate_invite_code($1)', [hogar.id])).rows[0]);
  return r.invite_code !== hogar.invite_code || 'el código no cambió';
});
await comprobar('B no puede insertar products', async () => {
  const err = await comoUsuario(USUARIO_B, () => falla(() => db.query(`
    insert into products (supermarket_id, external_id, name)
    select id, 'x1', 'Producto falso' from supermarkets limit 1`)));
  return err !== null || 'B pudo insertar';
});
await comprobar('B no puede modificar ingredients', async () => {
  const err = await comoUsuario(USUARIO_B, () => falla(() => db.query(`update ingredients set name = 'x'`)));
  return err !== null || 'B pudo modificar';
});
await comprobar('B lee catálogo y recetas base', async () => {
  return comoUsuario(USUARIO_B, async () => {
    const i = await cuenta('select count(*) n from ingredients');
    const r = await cuenta('select count(*) n from recipes');
    const ri = await cuenta('select count(*) n from recipe_ingredients');
    return (i >= 140 && r >= 48 && ri > 0) || `i=${i} r=${r} ri=${ri}`;
  });
});
await comprobar('B no puede editar ni borrar recetas base', async () => {
  return comoUsuario(USUARIO_B, async () => {
    const e1 = await falla(() => db.query(`insert into recipes (title) values ('Receta base falsa')`));
    await db.query(`update recipes set title = 'x'`);
    await db.query(`delete from recipes`);
    await db.query(`delete from recipe_ingredients`);
    const r = await cuenta('select count(*) n from recipes');
    return (e1 !== null && r >= 48) || 'B modificó recetas base';
  });
});
await comprobar('Menú, comida y asistencia: miembro sí, ajeno no', async () => {
  const { menu, comida } = await comoUsuario(USUARIO_A, async () => {
    const menu = (await db.query(
      `insert into menus (household_id, week_start) values ($1, '2026-11-30') returning id`, [hogar.id])).rows[0].id;
    const comida = (await db.query(
      `insert into menu_meals (menu_id, date, slot, recipe_id)
       select $1, '2026-11-30', 'comida', id from recipes limit 1 returning id`, [menu])).rows[0].id;
    await db.query(
      `insert into meal_attendance (menu_meal_id, person_id) select $1, id from people limit 1`, [comida]);
    return { menu, comida };
  });
  // Tercer usuario sin hogar
  const ajeno = '33333333-3333-4333-8333-333333333333';
  return comoUsuario(ajeno, async () => {
    const a = await cuenta('select count(*) n from menus');
    const b = await cuenta('select count(*) n from menu_meals');
    const c = await cuenta('select count(*) n from meal_attendance');
    const err = await falla(() => db.query(
      `insert into meal_attendance (menu_meal_id, person_id) select $1, id from people`, [comida]));
    return (a === 0 && b === 0 && c === 0 && err === null) || `ajeno ve ${a}/${b}/${c}`;
  });
});
await comprobar('Usuario anónimo (sin sesión) no puede crear hogar', async () => {
  await db.exec(`select set_config('request.jwt.claim.sub', '', false)`);
  await db.exec('set role authenticated');
  const err = await falla(() => db.query(`select * from create_household('X')`));
  await db.exec('reset role');
  return (err && err.includes('iniciar sesión')) || `error: ${err}`;
});

// ---------------------------------------------------------------- resumen
const fallos = resultados.filter((r) => !r.ok).length;
console.log(`\n${resultados.length - fallos}/${resultados.length} comprobaciones correctas.`);
console.log(fallos === 0 ? 'RESULTADO: OK' : `RESULTADO: FALLO (${fallos})`);
await db.close();
process.exit(fallos === 0 ? 0 : 1);
