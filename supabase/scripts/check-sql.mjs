// Comprobación local del SQL de Al Gramo en un Postgres en memoria (PGlite).
// Uso: npm run check (desde la carpeta supabase)
import { PGlite } from '@electric-sql/pglite';
import { readdirSync, readFileSync } from 'node:fs';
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
// Todas las migraciones, en orden de nombre.
for (const f of readdirSync(join(raiz, 'migrations')).filter((n) => n.endsWith('.sql')).sort()) {
  await aplicar(`migrations/${f}`);
}
await aplicar('seed/01_ingredientes.sql');
await aplicar('seed/02_recetas.sql');
await aplicar('seed/03_recetas_1_3.sql');
await aplicar('seed/04_recetas_1_4.sql');
await aplicar('seed/05_desayunos.sql');

// ---------------------------------------------------------------- datos
await comprobar('Al menos 140 ingredientes', async () => {
  const n = await cuenta('select count(*) n from ingredients');
  return n >= 140 || `solo ${n}`;
});
await comprobar('Al menos 100 recetas base', async () => {
  const n = await cuenta('select count(*) n from recipes');
  return n >= 100 || `solo ${n}`;
});
await comprobar('Semilla 03: hay recetas capricho y cenas rápidas, y la semilla es idempotente', async () => {
  const antes = await cuenta('select count(*) n from recipes');
  const antesIng = await cuenta('select count(*) n from ingredients');
  const antesRi = await cuenta('select count(*) n from recipe_ingredients');
  await db.exec(leer('seed/03_recetas_1_3.sql'));
  const despues = await cuenta('select count(*) n from recipes');
  const despuesIng = await cuenta('select count(*) n from ingredients');
  const despuesRi = await cuenta('select count(*) n from recipe_ingredients');
  const cap = await cuenta(`select count(*) n from recipes where category = 'capricho'`);
  const cenas = await cuenta(`select count(*) n from recipes where 'rapido' = any(tags) and 'cena' = any(meal_slots) and prep_minutes <= 20`);
  const dup = await cuenta(`select count(*) n from (select title from recipes where household_id is null group by title having count(*) > 1) d`);
  return (antes === despues && antesIng === despuesIng && antesRi === despuesRi && cap >= 15 && cenas >= 15 && dup === 0)
    || `recetas ${antes}->${despues}, ing ${antesIng}->${despuesIng}, ri ${antesRi}->${despuesRi}, capricho=${cap}, cenas=${cenas}, duplicadas=${dup}`;
});
await comprobar('Semilla 04: guarniciones y pide_guarnicion, y la semilla es idempotente', async () => {
  const estado = async () => JSON.stringify([
    await cuenta('select count(*) n from recipes'),
    await cuenta('select count(*) n from ingredients'),
    await cuenta('select count(*) n from recipe_ingredients'),
    await cuenta(`select count(*) n from recipes where 'pide_guarnicion' = any(tags)`),
  ]);
  const antes = await estado();
  await db.exec(leer('seed/04_recetas_1_4.sql'));
  const despues = await estado();
  const guarn = await cuenta(`select count(*) n from recipes where category = 'guarnicion' and household_id is null`);
  const guarnPide = await cuenta(`select count(*) n from recipes where category = 'guarnicion' and 'pide_guarnicion' = any(tags)`);
  const pide = await cuenta(`select count(*) n from recipes where household_id is null and 'pide_guarnicion' = any(tags)`);
  const doble = await cuenta(`select count(*) n from recipes where cardinality(tags) <> cardinality(array(select distinct unnest(tags)))`);
  return (antes === despues && guarn >= 12 && guarnPide === 0 && pide >= 10 && doble === 0)
    || `${antes} -> ${despues}, guarniciones=${guarn}, guarnicion con pide=${guarnPide}, base con pide=${pide}, tags repetidos=${doble}`;
});
await comprobar('Semilla 05: desayunos solo para el desayuno, y la semilla es idempotente', async () => {
  const estado = async () => JSON.stringify([
    await cuenta('select count(*) n from recipes'),
    await cuenta('select count(*) n from recipe_ingredients'),
  ]);
  const antes = await estado();
  await db.exec(leer('seed/05_desayunos.sql'));
  const despues = await estado();
  const des = await cuenta(`select count(*) n from recipes where category = 'desayuno' and meal_slots = '{desayuno}'`);
  const otros = await cuenta(`select count(*) n from recipes where category <> 'desayuno' and 'desayuno' = any(meal_slots)`);
  return (antes === despues && des === 10 && otros === 0) || `${antes} -> ${despues}, desayunos=${des}, otros=${otros}`;
});
await comprobar('Toda receta tiene al menos 3 ingredientes', async () => {
  const r = await db.query(`
    select r.title from recipes r
    left join recipe_ingredients ri on ri.recipe_id = r.id
    where r.category is distinct from 'sobras'
    group by r.id, r.title having count(ri.ingredient_id) < 3`);
  return r.rows.length === 0 || 'con menos de 3: ' + r.rows.map((x) => x.title).join(', ');
});
await comprobar('Sobras: una sola receta base, sin ingredientes ni franja, y la migración es idempotente', async () => {
  await db.exec(leer('migrations/20261223000002_sobras.sql'));
  const r = await db.query(`
    select cardinality(meal_slots) franjas, household_id,
           (select count(*)::int from recipe_ingredients ri where ri.recipe_id = r.id) ings
    from recipes r where category = 'sobras'`);
  return (r.rows.length === 1 && r.rows[0].franjas === 0 && r.rows[0].ings === 0 && r.rows[0].household_id === null)
    || JSON.stringify(r.rows);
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
  const r = await db.query(`select title from recipes where category is distinct from 'sobras' and (
    coalesce(array_length(steps,1),0) not between 3 and 7 or photo_url is not null
    or photo_credit is not null or household_id is not null or cardinality(meal_slots) = 0)`);
  return r.rows.length === 0 || r.rows.map((x) => x.title).join(', ');
});
await comprobar('Fotos (A1): se repite sin fallar, con crédito completo y solo en recetas base', async () => {
  // La migración ya pasó antes de las semillas (sin filas que tocar): se repite como en una instalación nueva.
  await db.exec(leer('migrations/20261223000005_fotos_recetas.sql'));
  const con = await cuenta('select count(*) n from recipes where photo_url is not null');
  const mal = await cuenta(`select count(*) n from recipes where photo_url is not null and (
    household_id is not null or category = 'sobras' or photo_credit is null or photo_license is null
    or photo_url !~ '^https://(upload|thumb)[.]wikimedia[.]org/' or photo_source_url not like 'https://commons.wikimedia.org/%')`);
  const sql = leer('migrations/20261223000005_fotos_recetas.sql');
  const filas = sql.split('\n').filter((l) => l.startsWith("  ('")).length;
  return (con === filas && con > 0 && mal === 0) || `filas=${filas}, con foto=${con}, mal=${mal}`;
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
await comprobar('B no puede leer ni escribir product_classifications', async () => {
  return comoUsuario(USUARIO_B, async () => {
    const e1 = await falla(() => db.query('select * from product_classifications'));
    const e2 = await falla(() => db.query(`insert into product_classifications (supermarket, external_id, name) values ('mercadona', '1', 'x')`));
    return (e1 !== null && e2 !== null) || `leer: ${e1}, escribir: ${e2}`;
  });
});
await comprobar('La clave de servicio guarda clasificaciones', async () => {
  await db.exec('set role service_role');
  try {
    await db.query(`insert into product_classifications (supermarket, external_id, name) values ('mercadona', '1', 'x')`);
  } finally {
    await db.exec('reset role');
  }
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

// ---------------------------------------------------------------- adjust_pantry
const ajustar = (uid, hid, items) =>
  comoUsuario(uid, async () => (await db.query('select * from adjust_pantry($1, $2::jsonb)', [hid, JSON.stringify(items)])).rows);
const cantidad = (uid, ing) =>
  comoUsuario(uid, async () => {
    const r = await db.query('select amount from pantry_items where household_id = $1 and ingredient_id = $2', [hogar.id, ing]);
    return r.rows.length ? Number(r.rows[0].amount) : null;
  });
const ingredientes = (await db.query('select id from ingredients order by id limit 2')).rows.map((x) => x.id);

await comprobar('adjust_pantry suma y crea la fila', async () => {
  await ajustar(USUARIO_A, hogar.id, [{ ingredient_id: ingredientes[0], delta: 300, unit: 'g' }]);
  await ajustar(USUARIO_B, hogar.id, [{ ingredient_id: ingredientes[0], delta: 200, unit: 'g' }]);
  const n = await cantidad(USUARIO_A, ingredientes[0]);
  return n === 500 || `cantidad ${n}`;
});
await comprobar('adjust_pantry resta sin bajar de 0', async () => {
  await ajustar(USUARIO_A, hogar.id, [{ ingredient_id: ingredientes[0], delta: -200, unit: 'g' }]);
  const a = await cantidad(USUARIO_A, ingredientes[0]);
  await ajustar(USUARIO_A, hogar.id, [{ ingredient_id: ingredientes[0], delta: -9999, unit: 'g' }]);
  const b = await cantidad(USUARIO_A, ingredientes[0]);
  return (a === 300 && b === 0) || `a=${a} b=${b}`;
});
await comprobar('adjust_pantry con delta negativo y sin fila no deja cantidades negativas', async () => {
  await ajustar(USUARIO_A, hogar.id, [{ ingredient_id: ingredientes[1], delta: -50, unit: 'g' }]);
  const n = await cantidad(USUARIO_A, ingredientes[1]);
  return n === 0 || `cantidad ${n}`;
});
await comprobar('adjust_pantry suma varias líneas del mismo ingrediente en una llamada', async () => {
  await ajustar(USUARIO_A, hogar.id, [
    { ingredient_id: ingredientes[1], delta: 100, unit: 'g' },
    { ingredient_id: ingredientes[1], delta: 50, unit: 'g' },
  ]);
  const n = await cantidad(USUARIO_A, ingredientes[1]);
  return n === 150 || `cantidad ${n}`;
});
await comprobar('Un usuario ajeno no puede ajustar la despensa de otro hogar', async () => {
  const ajeno = '33333333-3333-4333-8333-333333333333';
  const err = await falla(() => ajustar(ajeno, hogar.id, [{ ingredient_id: ingredientes[0], delta: 999, unit: 'g' }]));
  const n = await cantidad(USUARIO_A, ingredientes[0]);
  return (err !== null && n === 0) || `err=${err} cantidad=${n}`;
});

// ---------------------------------------------------------------- replace_shopping_items
const filasLista = [
  { ingredient_id: ingredientes[0], product_id: null, needed_amount: 200, unit: 'g', packages: 1, estimated_price: 1.5, aisle: 'Test' },
  { ingredient_id: ingredientes[1], product_id: null, needed_amount: 100, unit: 'g', packages: 1, estimated_price: 0.8, aisle: 'Test' },
];
const rehacer = (uid, menu, filas, hid = hogar.id) =>
  comoUsuario(uid, () => db.query('select replace_shopping_items($1, $2, $3::jsonb)', [hid, menu, JSON.stringify(filas)]));
const lineas = (menu) => cuenta('select count(*) n from shopping_items where menu_id = $1', [menu]);
const menuLista = (await db.query(
  `insert into menus (household_id, week_start) values ($1, '2026-12-14') returning id`, [hogar.id])).rows[0].id;

await comprobar('replace_shopping_items dos veces seguidas no duplica', async () => {
  await rehacer(USUARIO_A, menuLista, filasLista);
  await rehacer(USUARIO_B, menuLista, filasLista);
  const n = await lineas(menuLista);
  return n === 2 || `líneas ${n}`;
});
await comprobar('replace_shopping_items conserva las tachadas y las sueltas', async () => {
  await db.query(`update shopping_items set checked = true where menu_id = $1 and ingredient_id = $2`, [menuLista, ingredientes[0]]);
  await db.query(`insert into shopping_items (household_id, menu_id, custom_name) values ($1, $2, 'Papel de cocina')`, [hogar.id, menuLista]);
  await rehacer(USUARIO_A, menuLista, [filasLista[1]]);
  const tachadas = await cuenta('select count(*) n from shopping_items where menu_id = $1 and checked', [menuLista]);
  const sueltas = await cuenta('select count(*) n from shopping_items where menu_id = $1 and custom_name is not null', [menuLista]);
  const total = await lineas(menuLista);
  return (tachadas === 1 && sueltas === 1 && total === 3) || `tachadas=${tachadas} sueltas=${sueltas} total=${total}`;
});
await comprobar('replace_shopping_items: un usuario ajeno no puede tocar la lista', async () => {
  const ajeno = '55555555-5555-4555-8555-555555555555';
  const antes = await lineas(menuLista);
  const err = await falla(() => rehacer(ajeno, menuLista, filasLista));
  const despues = await lineas(menuLista);
  return (antes === despues && despues === 3 && err !== null) || `err=${err} antes=${antes} despues=${despues}`;
});
await comprobar('replace_shopping_items rechaza algo que no es una lista JSON', async () => {
  const err = await falla(() => rehacer(USUARIO_A, menuLista, { a: 1 }));
  return (err && err.includes('lista JSON')) || `error: ${err}`;
});

// ---------------------------------------------------------------- replace_menu_meals
const [rec1, rec2, rec3] = (await db.query('select id from recipes where household_id is null order by title limit 3')).rows.map((r) => r.id);
const [pers1, pers2] = (await db.query(
  `insert into people (household_id, name) values ($1, 'Comensal 1'), ($1, 'Comensal 2') returning id`, [hogar.id])).rows.map((r) => r.id);
const menuComidas = (await db.query(
  `insert into menus (household_id, week_start) values ($1, '2026-12-21') returning id`, [hogar.id])).rows[0].id;
const comidasTest = [
  { date: '2026-12-21', slot: 'comida', recipe_id: rec1, side_recipe_id: null, alt_recipe_id: rec3,
    attendee_ids: [pers1, pers2, pers1], alt_attendee_ids: [pers2] },
  { date: '2026-12-21', slot: 'cena', recipe_id: rec2, side_recipe_id: null, alt_recipe_id: null,
    attendee_ids: [pers1, pers2], alt_attendee_ids: [pers1] },
];
const rehacerMenu = (uid, menu, comidas) =>
  comoUsuario(uid, () => db.query('select replace_menu_meals($1, $2::jsonb)', [menu, JSON.stringify(comidas)]));
const nComidas = (menu) => cuenta('select count(*) n from menu_meals where menu_id = $1', [menu]);
const nAsist = (menu) => cuenta(
  'select count(*) n from meal_attendance a join menu_meals m on m.id = a.menu_meal_id where m.menu_id = $1', [menu]);

await comprobar('replace_menu_meals dos veces seguidas no duplica comidas ni asistencia', async () => {
  await rehacerMenu(USUARIO_A, menuComidas, comidasTest);
  await rehacerMenu(USUARIO_B, menuComidas, comidasTest);
  const c = await nComidas(menuComidas);
  const a = await nAsist(menuComidas);
  return (c === 2 && a === 4) || `comidas=${c} asistencia=${a}`;
});
await comprobar('replace_menu_meals: eats_alt solo para los de alt_attendee_ids y con alternativa', async () => {
  const r = await db.query(
    `select m.slot, a.person_id, a.eats_alt from meal_attendance a join menu_meals m on m.id = a.menu_meal_id
     where m.menu_id = $1`, [menuComidas]);
  const alt = r.rows.filter((x) => x.eats_alt).map((x) => `${x.slot}|${x.person_id}`);
  return (alt.length === 1 && alt[0] === `comida|${pers2}`) || `eats_alt=${JSON.stringify(alt)}`;
});
await comprobar('replace_menu_meals conserva una comida cocinada aunque p_meals traiga su hueco', async () => {
  await db.query(`update menu_meals set cooked_at = now() where menu_id = $1 and slot = 'cena'`, [menuComidas]);
  const cocinadaId = (await db.query(`select id from menu_meals where menu_id = $1 and slot = 'cena'`, [menuComidas])).rows[0].id;
  await rehacerMenu(USUARIO_A, menuComidas, [
    { ...comidasTest[0], recipe_id: rec2 },
    { ...comidasTest[1], recipe_id: rec3 },
    { ...comidasTest[0], recipe_id: rec3 }, // hueco repetido: gana el último
  ]);
  const cena = (await db.query(`select id, recipe_id from menu_meals where menu_id = $1 and slot = 'cena'`, [menuComidas])).rows;
  const comida = (await db.query(`select recipe_id from menu_meals where menu_id = $1 and slot = 'comida'`, [menuComidas])).rows;
  const total = await nComidas(menuComidas);
  return (cena.length === 1 && cena[0].id === cocinadaId && cena[0].recipe_id === rec2
    && comida.length === 1 && comida[0].recipe_id === rec3 && total === 2)
    || `cena=${JSON.stringify(cena)} comida=${JSON.stringify(comida)} total=${total}`;
});
await comprobar('replace_menu_meals: un usuario ajeno no puede tocar el menú', async () => {
  const ajeno = '55555555-5555-4555-8555-555555555555';
  const antes = [await nComidas(menuComidas), await nAsist(menuComidas)];
  await falla(() => rehacerMenu(ajeno, menuComidas, comidasTest));
  const despues = [await nComidas(menuComidas), await nAsist(menuComidas)];
  return JSON.stringify(antes) === JSON.stringify(despues) || `antes=${antes} despues=${despues}`;
});
await comprobar('replace_menu_meals rechaza algo que no es una lista JSON', async () => {
  const err = await falla(() => rehacerMenu(USUARIO_A, menuComidas, { a: 1 }));
  return (err && err.includes('lista JSON')) || `error: ${err}`;
});

// ---------------------------------------------------------------- menu_prefs
const prefsDe = (uid) =>
  comoUsuario(uid, async () => (await db.query('select menu_prefs from households where id = $1', [hogar.id])).rows[0]?.menu_prefs);
const PREFS = { maxPrepWeekday: 40, maxPrepWeekend: null, weeklyBudget: 60 };

await comprobar('menu_prefs vale {} por defecto', async () => {
  const p = await prefsDe(USUARIO_A);
  return JSON.stringify(p) === '{}' || `valor ${JSON.stringify(p)}`;
});
await comprobar('A (admin) actualiza menu_prefs directamente', async () => {
  await comoUsuario(USUARIO_A, () =>
    db.query('update households set menu_prefs = $2::jsonb where id = $1', [hogar.id, JSON.stringify(PREFS)]));
  const p = await prefsDe(USUARIO_A);
  return p.weeklyBudget === 60 || `valor ${JSON.stringify(p)}`;
});
await comprobar('B (miembro) no actualiza menu_prefs con update directo (solo admin)', async () => {
  await comoUsuario(USUARIO_B, () =>
    db.query(`update households set menu_prefs = '{"weeklyBudget": 1}'::jsonb where id = $1`, [hogar.id]));
  const p = await prefsDe(USUARIO_A);
  return p.weeklyBudget === 60 || `cambió a ${JSON.stringify(p)}`;
});
await comprobar('B (miembro) guarda menu_prefs con set_menu_prefs', async () => {
  await comoUsuario(USUARIO_B, () =>
    db.query('select * from set_menu_prefs($1, $2::jsonb)', [hogar.id, JSON.stringify({ maxPrepWeekday: 30, maxPrepWeekend: 90, weeklyBudget: null })]));
  const p = await prefsDe(USUARIO_A);
  return (p.maxPrepWeekday === 30 && p.maxPrepWeekend === 90 && p.weeklyBudget === null) || `valor ${JSON.stringify(p)}`;
});
await comprobar('set_menu_prefs rechaza valores inválidos y no deja cambiar otras columnas', async () => {
  const err = await comoUsuario(USUARIO_B, () =>
    falla(() => db.query('select * from set_menu_prefs($1, $2::jsonb)', [hogar.id, JSON.stringify({ weeklyBudget: -5 })])));
  const nombre = await comoUsuario(USUARIO_A, async () => (await db.query('select name from households where id = $1', [hogar.id])).rows[0].name);
  return (err !== null && nombre === 'Hogar de prueba') || `err=${err} nombre=${nombre}`;
});
await comprobar('set_menu_prefs guarda pantryFirst, vale false si falta y rechaza lo que no es booleano', async () => {
  const guarda = (prefs) => comoUsuario(USUARIO_B, () =>
    db.query('select * from set_menu_prefs($1, $2::jsonb)', [hogar.id, JSON.stringify(prefs)]));
  await guarda({ pantryFirst: true });
  const si = (await prefsDe(USUARIO_A)).pantryFirst;
  const err = await falla(() => guarda({ pantryFirst: 'sí' }));
  await guarda({ maxPrepWeekday: 30, maxPrepWeekend: 90, weeklyBudget: null });
  const p = await prefsDe(USUARIO_A);
  return (si === true && err !== null && p.pantryFirst === false && p.maxPrepWeekday === 30) || `si=${si} err=${err} p=${JSON.stringify(p)}`;
});
await comprobar('Un usuario ajeno no puede cambiar ni ver menu_prefs de otro hogar', async () => {
  const ajeno = '33333333-3333-4333-8333-333333333333';
  const err = await comoUsuario(ajeno, () =>
    falla(() => db.query('select * from set_menu_prefs($1, $2::jsonb)', [hogar.id, JSON.stringify({ weeklyBudget: 1 })])));
  const ve = await comoUsuario(ajeno, async () => (await db.query('select menu_prefs from households')).rows.length);
  await comoUsuario(ajeno, () =>
    db.query(`update households set menu_prefs = '{"weeklyBudget": 1}'::jsonb where id = $1`, [hogar.id]));
  const p = await prefsDe(USUARIO_A);
  return (err !== null && ve === 0 && p.maxPrepWeekday === 30) || `err=${err} ve=${ve} p=${JSON.stringify(p)}`;
});

// ---------------------------------------------------------------- recetas propias
await comprobar('recipes.extra_ingredients existe y vale {} por defecto', async () => {
  const r = await db.query(`select extra_ingredients from recipes limit 1`);
  return (Array.isArray(r.rows[0].extra_ingredients) && r.rows[0].extra_ingredients.length === 0) || 'valor inesperado';
});
await comprobar('Borrar una receta propia usada en un menú elimina esa menu_meal (cascade)', async () => {
  const ing = (await db.query(`select id from ingredients limit 1`)).rows[0].id;
  const receta = await comoUsuario(USUARIO_A, async () => {
    const id = (await db.query(
      `insert into recipes (title, household_id, source, extra_ingredients, meal_slots, steps)
       values ('Receta propia de prueba', $1, 'hogar', '{"2 cucharadas de salsa de ostras"}', '{comida}', '{"Paso 1"}') returning id`, [hogar.id])).rows[0].id;
    await db.query(`insert into recipe_ingredients (recipe_id, ingredient_id, grams_per_serving) values ($1, $2, 10)`, [id, ing]);
    const menu = (await db.query(
      `insert into menus (household_id, week_start) values ($1, '2026-12-07') returning id`, [hogar.id])).rows[0].id;
    await db.query(`insert into menu_meals (menu_id, date, slot, recipe_id) values ($1, '2026-12-07', 'comida', $2)`, [menu, id]);
    return id;
  });
  const antes = await cuenta('select count(*) n from menu_meals where recipe_id = $1', [receta]);
  await comoUsuario(USUARIO_B, () => db.query('delete from recipes where id = $1', [receta]));
  const despues = await cuenta('select count(*) n from menu_meals where recipe_id = $1', [receta]);
  const ri = await cuenta('select count(*) n from recipe_ingredients where recipe_id = $1', [receta]);
  return (antes === 1 && despues === 0 && ri === 0) || `antes=${antes} despues=${despues} ri=${ri}`;
});

// ---------------------------------------------------------------- 1.4.0: valoraciones y ajustes
await comprobar('Migración 1.4.0: repetirla no cambia raciones ni cantidades', async () => {
  await db.query(`insert into people (household_id, name, portion_factor) values ($1, 'Raciones', 1)`, [hogar.id]);
  const estado = async () => JSON.stringify([
    (await db.query(`select portion_factor from people where name = 'Raciones'`)).rows,
    (await db.query(`select round(sum(grams_per_serving), 3) s, count(*) n from recipe_ingredients`)).rows,
    (await db.query(`select count(*) n from app_ajustes`)).rows,
  ]);
  const antes = await estado();
  await db.exec(leer('migrations/20261203000001_valoraciones_guarniciones.sql'));
  const despues = await estado();
  return antes === despues || `${antes} -> ${despues}`;
});
await comprobar('Semilla 1.4.1: lo principal como en la 1.3 y el sabor x0,8 (lomo, cebolla, vino)', async () => {
  const q = async (t, s) => Number((await db.query(
    `select ri.grams_per_serving g from recipe_ingredients ri join recipes r on r.id = ri.recipe_id
     join ingredients i on i.id = ri.ingredient_id where r.title = $1 and i.slug = $2`, [t, s])).rows[0]?.g);
  const lomo = await q('Lomo en salsa de cebolla', 'cerdo_lomo');
  const cebolla = await q('Lomo en salsa de cebolla', 'cebolla');
  const vino = await q('Patatas guisadas con chorizo', 'vino_blanco');
  return (lomo === 150 && cebolla === 80 && vino === 15) || `lomo=${lomo} cebolla=${cebolla} vino=${vino}`;
});
await comprobar('Migración 1.4.1: repetirla no cambia cantidades', async () => {
  const estado = async () =>
    JSON.stringify((await db.query(`select round(sum(grams_per_serving), 3) s, count(*) n from recipe_ingredients`)).rows);
  const antes = await estado();
  await db.exec(leer('migrations/20261205000001_reescalado_recetas.sql'));
  return antes === (await estado()) || `${antes} -> ${await estado()}`;
});
await comprobar('Migración 1.4.1: sobre valores de la 1.4.0 deja los de las semillas', async () => {
  const q = `select ri.grams_per_serving g from recipe_ingredients ri join recipes r on r.id = ri.recipe_id
     join ingredients i on i.id = ri.ingredient_id where r.title = 'Lomo en salsa de cebolla' and i.slug = 'cerdo_lomo'`;
  await db.query(`update recipe_ingredients ri set grams_per_serving = 210 from recipes r, ingredients i
     where r.id = ri.recipe_id and i.id = ri.ingredient_id and r.title = 'Lomo en salsa de cebolla' and i.slug = 'cerdo_lomo'`);
  await db.query(`delete from app_ajustes where clave = 'reescalado_1_4_1'`);
  await db.exec(leer('migrations/20261205000001_reescalado_recetas.sql'));
  const g = Number((await db.query(q)).rows[0].g);
  return g === 150 || `lomo=${g}`;
});
const unaReceta = (await db.query(`select id from recipes where household_id is null limit 1`)).rows[0].id;
await comprobar('recipe_ratings: un miembro vota y lee los votos de su hogar', async () => {
  await comoUsuario(USUARIO_A, () =>
    db.query(`insert into recipe_ratings (recipe_id, household_id, stars) values ($1, $2, 5)`, [unaReceta, hogar.id]));
  await comoUsuario(USUARIO_B, () =>
    db.query(`insert into recipe_ratings (recipe_id, household_id, stars) values ($1, $2, 3)`, [unaReceta, hogar.id]));
  const n = await comoUsuario(USUARIO_A, () => cuenta(`select count(*) n from recipe_ratings`));
  return n === 2 || `ve ${n}`;
});
await comprobar('recipe_ratings: no se puede votar como otro usuario ni en un hogar ajeno, ni 6 estrellas', async () => {
  const ajeno = '44444444-4444-4444-8444-444444444444';
  const otraReceta = (await db.query(`select id from recipes where id <> $1 and household_id is null limit 1`, [unaReceta])).rows[0].id;
  const comoOtro = await comoUsuario(USUARIO_B, () => falla(() => db.query(
    `insert into recipe_ratings (recipe_id, household_id, user_id, stars) values ($1, $2, $3, 4)`, [otraReceta, hogar.id, USUARIO_A])));
  const hogarAjeno = await comoUsuario(ajeno, () => falla(() => db.query(
    `insert into recipe_ratings (recipe_id, household_id, stars) values ($1, $2, 4)`, [otraReceta, hogar.id])));
  const lee = await comoUsuario(ajeno, () => cuenta(`select count(*) n from recipe_ratings`));
  const seis = await comoUsuario(USUARIO_A, () => falla(() => db.query(
    `insert into recipe_ratings (recipe_id, household_id, stars) values ($1, $2, 6)`, [otraReceta, hogar.id])));
  const ajena = await comoUsuario(USUARIO_B, async () => {
    await db.query(`update recipe_ratings set stars = 1 where user_id = $1`, [USUARIO_A]);
    await db.query(`delete from recipe_ratings where user_id = $1`, [USUARIO_A]);
  }).then(() => null);
  const quedan = await cuenta(`select count(*) n from recipe_ratings where user_id = $1 and stars = 5`, [USUARIO_A]);
  return (comoOtro && hogarAjeno && lee === 0 && seis && !ajena && quedan === 1)
    || `comoOtro=${comoOtro} hogarAjeno=${hogarAjeno} lee=${lee} seis=${seis} quedan=${quedan}`;
});
await comprobar('Desayuno: se guarda con el menú, sale antes que la comida y se puede quitar', async () => {
  await rehacerMenu(USUARIO_A, menuComidas, [
    { ...comidasTest[0], date: '2026-12-26' },
    { ...comidasTest[0], date: '2026-12-26', slot: 'desayuno', alt_recipe_id: null, alt_attendee_ids: [] },
  ]);
  const huecos = async () => (await db.query(
    `select slot from menu_meals where menu_id = $1 and date = '2026-12-26' order by slot`, [menuComidas])).rows.map((r) => r.slot).join();
  const con = await huecos();
  await comoUsuario(USUARIO_B, () => db.query(
    `delete from menu_meals where menu_id = $1 and slot = 'desayuno' and cooked_at is null`, [menuComidas]));
  const sin = await huecos();
  return (con === 'desayuno,comida' && sin === 'comida') || `con=${con} sin=${sin}`;
});

// ---------------------------------------------------------------- pasos atómicos
const AJENO = '77777777-7777-4777-8777-777777777777';
const NADIE = '00000000-0000-4000-8000-000000000000';
const rpc = (uid, sql, params) =>
  comoUsuario(uid, async () => (await db.query(`select ${sql} r`, params)).rows[0].r);
const tachar = (uid, item, checked, items) =>
  rpc(uid, 'check_shopping_item($1, $2, $3::jsonb)', [item, checked, JSON.stringify(items)]);
const cocinar = (uid, meal, items) => rpc(uid, 'mark_meal_cooked($1, $2::jsonb)', [meal, JSON.stringify(items)]);
const anadir = (uid, menu, date, people) =>
  rpc(uid, "add_menu_meal($1, $2, 'comida', $3, null, $4::uuid[])", [menu, date, rec1, people]);
const menuPasos = (await db.query(
  `insert into menus (household_id, week_start) values ($1, '2027-01-04') returning id`, [hogar.id])).rows[0].id;
const linea = (await db.query(
  `insert into shopping_items (household_id, menu_id, ingredient_id) values ($1, $2, $3) returning id`,
  [hogar.id, menuPasos, ingredientes[0]])).rows[0].id;
const tachada = async () => (await db.query('select checked from shopping_items where id = $1', [linea])).rows[0].checked;
const compra = [{ ingredient_id: ingredientes[0], delta: 250, unit: 'g' }];
const gasto = [{ ingredient_id: ingredientes[0], delta: -100, unit: 'g' }];
let base = await cantidad(USUARIO_A, ingredientes[0]);

await comprobar('check_shopping_item: si el ajuste de despensa falla, la línea no queda tachada', async () => {
  const err = await falla(() => tachar(USUARIO_A, linea, true, [{ ingredient_id: NADIE, delta: 1, unit: 'g' }]));
  return (err !== null && (await tachada()) === false) || `err=${err} tachada=${await tachada()}`;
});
await comprobar('check_shopping_item: tachar dos veces suma una sola vez', async () => {
  const uno = await tachar(USUARIO_A, linea, true, compra);
  const dos = await tachar(USUARIO_B, linea, true, compra);
  const n = await cantidad(USUARIO_A, ingredientes[0]);
  const por = (await db.query('select checked_by from shopping_items where id = $1', [linea])).rows[0].checked_by;
  return (uno === true && dos === false && n === base + 250 && por === USUARIO_A) || `${uno}/${dos} n=${n} por=${por}`;
});
await comprobar('check_shopping_item: un usuario ajeno no puede destachar', async () => {
  const r = await tachar(AJENO, linea, false, [{ ingredient_id: ingredientes[0], delta: -250, unit: 'g' }]);
  const n = await cantidad(USUARIO_A, ingredientes[0]);
  return (r === false && (await tachada()) === true && n === base + 250) || `r=${r} n=${n}`;
});
await comprobar('check_shopping_item: destachar resta', async () => {
  const r = await tachar(USUARIO_A, linea, false, [{ ingredient_id: ingredientes[0], delta: -250, unit: 'g' }]);
  const n = await cantidad(USUARIO_A, ingredientes[0]);
  return (r === true && (await tachada()) === false && n === base) || `r=${r} n=${n}`;
});

let plato;
await comprobar('add_menu_meal crea la comida y su asistencia sin duplicados', async () => {
  plato = await anadir(USUARIO_A, menuPasos, '2027-01-04', [pers1, pers1, pers2]);
  const n = await cuenta('select count(*) n from meal_attendance where menu_meal_id = $1', [plato]);
  return n === 2 || `asistentes ${n}`;
});
await comprobar('add_menu_meal: con un comensal inexistente no deja la comida', async () => {
  const err = await falla(() => anadir(USUARIO_A, menuPasos, '2027-01-05', [NADIE]));
  const n = await cuenta('select count(*) n from menu_meals where menu_id = $1', [menuPasos]);
  return (err !== null && n === 1) || `err=${err} comidas=${n}`;
});
await comprobar('add_menu_meal: un usuario ajeno no puede añadir', async () => {
  const err = await falla(() => anadir(AJENO, menuPasos, '2027-01-06', [pers1]));
  const n = await cuenta('select count(*) n from menu_meals where menu_id = $1', [menuPasos]);
  return (err !== null && n === 1) || `err=${err} comidas=${n}`;
});

await ajustar(USUARIO_A, hogar.id, [{ ingredient_id: ingredientes[0], delta: 500, unit: 'g' }]);
base = await cantidad(USUARIO_A, ingredientes[0]);
await comprobar('mark_meal_cooked: un usuario ajeno no puede', async () => {
  const r = await cocinar(AJENO, plato, gasto);
  const n = await cantidad(USUARIO_A, ingredientes[0]);
  return (r === false && n === base) || `r=${r} n=${n}`;
});
await comprobar('mark_meal_cooked: cocinar dos veces descuenta una', async () => {
  const uno = await cocinar(USUARIO_A, plato, gasto);
  const dos = await cocinar(USUARIO_B, plato, gasto);
  const n = await cantidad(USUARIO_A, ingredientes[0]);
  return (uno === true && dos === false && n === base - 100) || `${uno}/${dos} n=${n}`;
});

await comprobar('replace_shopping_items no repite un recordatorio ya tachado', async () => {
  const otro = { ...filasLista[1], packages: null };
  await tachar(USUARIO_A, linea, true, []);
  await rehacer(USUARIO_A, menuPasos, [filasLista[0], otro]);
  const n = await cuenta('select count(*) n from shopping_items where menu_id = $1 and ingredient_id = $2', [menuPasos, ingredientes[0]]);
  const total = await lineas(menuPasos);
  return (n === 1 && total === 2) || `repetidas=${n} total=${total}`;
});

// ---------------------------------------------------------------- tickets
const guardar = (uid, total, items = [], pantry = compra, date = '2027-01-05') =>
  rpc(uid, 'save_receipt($1, $2, $3, $4, $5, $6::jsonb, $7::uuid[])', [
    hogar.id, '2027-01-04', date, 'Mercadona', total, JSON.stringify(pantry), items]);
const tickets = () => cuenta('select count(*) n from receipts');
const pendiente = (await db.query(
  `insert into shopping_items (household_id, menu_id, ingredient_id) values ($1, $2, $3) returning id`,
  [hogar.id, menuPasos, ingredientes[1]])).rows[0].id;
base = await cantidad(USUARIO_A, ingredientes[0]);

await comprobar('save_receipt guarda el gasto, suma a la despensa y marca la lista', async () => {
  await guardar(USUARIO_A, 23.45, [pendiente]);
  const n = await cantidad(USUARIO_A, ingredientes[0]);
  const item = (await db.query('select checked, checked_by from shopping_items where id = $1', [pendiente])).rows[0];
  const r = (await db.query('select total, created_by from receipts')).rows;
  return (n === base + 250 && item.checked && item.checked_by === USUARIO_A && r.length === 1
    && Number(r[0].total) === 23.45 && r[0].created_by === USUARIO_A) || `n=${n} ${JSON.stringify({ item, r })}`;
});
await comprobar('save_receipt: el mismo ticket dos veces falla y no suma otra vez', async () => {
  const err = await falla(() => guardar(USUARIO_B, 23.45));
  const n = await cantidad(USUARIO_A, ingredientes[0]);
  return (/receipts_household_id_purchased_on_total_key/.test(err) && n === base + 250) || `err=${err} n=${n}`;
});
await comprobar('save_receipt: si una línea ya estaba marcada no guarda nada', async () => {
  const err = await falla(() => guardar(USUARIO_A, 5, [pendiente]));
  const n = await cantidad(USUARIO_A, ingredientes[0]);
  return (/ha cambiado/.test(err) && n === base + 250 && (await tickets()) === 1) || `err=${err} n=${n}`;
});
await comprobar('save_receipt: si falla la despensa no queda el ticket', async () => {
  const err = await falla(() => guardar(USUARIO_A, 6, [], [{ ingredient_id: NADIE, delta: 1, unit: 'g' }]));
  return (err !== null && (await tickets()) === 1) || `err=${err} tickets=${await tickets()}`;
});
await comprobar('save_receipt: rechaza un total de 0 y admite un ticket sin nada para la nevera', async () => {
  const cero = await falla(() => guardar(USUARIO_A, 0, [], []));
  const solo = await falla(() => guardar(USUARIO_B, 7, [], []));
  return (cero !== null && solo === null && (await tickets()) === 2) || `cero=${cero} solo=${solo}`;
});
await comprobar('Tickets: un usuario ajeno no guarda, no ve ni borra', async () => {
  const err = await falla(() => guardar(AJENO, 8, [], []));
  const ve = await comoUsuario(AJENO, () => cuenta('select count(*) n from receipts'));
  await comoUsuario(AJENO, () => db.query('delete from receipts'));
  return (err !== null && ve === 0 && (await tickets()) === 2) || `err=${err} ve=${ve} tickets=${await tickets()}`;
});
await comprobar('Tickets: un miembro borra uno, pero no puede modificarlo', async () => {
  const cambia = await comoUsuario(USUARIO_B, () => falla(() => db.query('update receipts set total = 1')));
  await comoUsuario(USUARIO_B, () => db.query('delete from receipts where total = 7'));
  return (cambia !== null && (await tickets()) === 1) || `cambia=${cambia} tickets=${await tickets()}`;
});

const lineasTicket = [{ name: 'Leche entera', quantity: 2, kg: 0, unitPrice: 0.92, price: 1.84 }];
const guardarLineas = (total, lines) =>
  rpc(USUARIO_A, 'save_receipt($1, $2, $3, $4, $5, $6::jsonb, $7::uuid[], $8::jsonb)', [
    hogar.id, '2027-01-04', '2027-01-06', 'Mercadona', total, '[]', [], JSON.stringify(lines)]);
const lineasDe = (total) => comoUsuario(USUARIO_B, async () =>
  (await db.query('select lines from receipts where total = $1', [total])).rows[0]?.lines);

await comprobar('save_receipt guarda las líneas del ticket y otro miembro las lee', async () => {
  await guardarLineas(1.84, lineasTicket);
  const leidas = await lineasDe(1.84);
  const igual = leidas?.length === 1 && Object.entries(lineasTicket[0]).every(([k, v]) => leidas[0][k] === v);
  return igual || JSON.stringify(leidas);
});
await comprobar('save_receipt con 7 parámetros sigue valiendo y deja las líneas vacías', async () => {
  await guardar(USUARIO_A, 9, [], []);
  const leidas = await lineasDe(9);
  return JSON.stringify(leidas) === '[]' || JSON.stringify(leidas);
});
await comprobar('save_receipt: rechaza líneas que no son un array o son más de 200', async () => {
  const antes = await tickets();
  const objeto = await falla(() => guardarLineas(10, { name: 'x' }));
  const muchas = await falla(() => guardarLineas(11, Array(201).fill(lineasTicket[0])));
  return (/receipts_lines_check/.test(objeto) && /receipts_lines_check/.test(muchas) && (await tickets()) === antes)
    || `objeto=${objeto} muchas=${muchas}`;
});

// ---------------------------------------------------------------- límite de IA
const usar = (uid) => rpc(uid, 'use_ai_quota()');
await comprobar('use_ai_quota: el uso 21 da false y otro usuario sigue en true', async () => {
  for (let i = 1; i <= 20; i++) {
    if ((await usar(USUARIO_A)) !== true) return `uso ${i} rechazado`;
  }
  const extra = await usar(USUARIO_A);
  const otro = await usar(USUARIO_B);
  return (extra === false && otro === true) || `extra=${extra} otro=${otro}`;
});
await comprobar('use_ai_quota: con 1000 usos en total ya no entra nadie', async () => {
  await db.query(`insert into ai_usage select $1, day, 979 from ai_usage where user_id = $2`, [NADIE, USUARIO_A]);
  const r = await usar(AJENO);
  await db.query('delete from ai_usage where user_id = $1', [NADIE]);
  return r === false || `r=${r}`;
});
await comprobar('Un usuario no puede leer ni escribir ai_usage', async () => {
  return comoUsuario(USUARIO_A, async () => {
    const lee = await falla(() => db.query('select * from ai_usage'));
    const escribe = await falla(() => db.query('update ai_usage set uses = 0'));
    return (lee !== null && escribe !== null) || `lee=${lee} escribe=${escribe}`;
  });
});

// ---------------------------------------------------------------- leave_household
await comprobar('leave_household: un no miembro falla', async () => {
  const ajeno = '44444444-4444-4444-8444-444444444444';
  const err = await comoUsuario(ajeno, () => falla(() => db.query('select leave_household($1)', [hogar.id])));
  return (err && err.includes('No perteneces')) || `error: ${err}`;
});
await comprobar('leave_household: el admin sale con otro dentro, el otro queda admin y el hogar sigue', async () => {
  await comoUsuario(USUARIO_A, () => db.query('select leave_household($1)', [hogar.id]));
  return comoUsuario(USUARIO_B, async () => {
    const m = await db.query('select role from household_members where household_id = $1', [hogar.id]);
    const h = await cuenta('select count(*) n from households');
    return (h === 1 && m.rows.length === 1 && m.rows[0].role === 'admin') || `h=${h} m=${JSON.stringify(m.rows)}`;
  });
});
await comprobar('leave_household: el último en salir borra el hogar y sus datos', async () => {
  await comoUsuario(USUARIO_B, () => db.query('select leave_household($1)', [hogar.id]));
  const h = (await db.query('select count(*) n from households where id = $1', [hogar.id])).rows[0].n;
  const p = (await db.query('select count(*) n from people where household_id = $1', [hogar.id])).rows[0].n;
  return (Number(h) === 0 && Number(p) === 0) || `h=${h} p=${p}`;
});

// ---------------------------------------------------------------- aviso de versión
const comoRol = async (rol, fn) => {
  await db.exec(`set role ${rol}`);
  try {
    return await fn();
  } finally {
    await db.exec('reset role');
  }
};
const publicar = (id, url) =>
  db.query(`insert into app_release (id, runtime_version, version, url) values ($1, '1.0.2', '2.0.0', $2)`, [id, url]);
await comprobar('app_release: rechaza una url que no sea https', async () => {
  const err = await comoRol('service_role', () => falla(() => publicar(true, 'http://example.com/a.apk')));
  return /check constraint/.test(err) || `err=${err}`;
});
await comprobar('app_release: la clave de servicio escribe, pero no admite dos filas', async () => {
  await comoRol('service_role', () => publicar(true, 'https://example.com/a.apk'));
  const otra = await falla(() => publicar(true, 'https://example.com/b.apk'));
  const falsa = await falla(() => publicar(false, 'https://example.com/b.apk'));
  return (otra !== null && falsa !== null) || `otra=${otra} falsa=${falsa}`;
});
await comprobar('app_release: un usuario la lee pero no escribe', async () => {
  return comoUsuario(USUARIO_A, async () => {
    const n = await cuenta('select count(*) n from app_release');
    const mete = await falla(() => publicar(true, 'https://example.com/c.apk'));
    const cambia = await falla(() => db.query(`update app_release set url = 'https://example.com/c.apk'`));
    const borra = await falla(() => db.query('delete from app_release'));
    return (n === 1 && mete !== null && cambia !== null && borra !== null)
      || `n=${n} mete=${mete} cambia=${cambia} borra=${borra}`;
  });
});
await comprobar('app_release: sin sesión (anon) no se lee', async () => {
  const err = await comoRol('anon', () => falla(() => db.query('select * from app_release')));
  return /permission denied/.test(err) || `err=${err}`;
});

// ---------------------------------------------------------------- resumen
const fallos = resultados.filter((r) => !r.ok).length;
console.log(`\n${resultados.length - fallos}/${resultados.length} comprobaciones correctas.`);
console.log(fallos === 0 ? 'RESULTADO: OK' : `RESULTADO: FALLO (${fallos})`);
await db.close();
process.exit(fallos === 0 ? 0 : 1);
