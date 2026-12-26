# Supabase de Al Gramo

Esquema de la base de datos (Postgres), seguridad por hogar (RLS), funciones para crear y unirse
a un hogar, y semillas de ingredientes y recetas base.

## Contenido

| Archivo | Qué hace |
|---|---|
| `migrations/20261127000001_esquema_inicial.sql` | Tipos, tablas, RLS, RPC (`create_household`, `join_household`, `regenerate_invite_code`) y Realtime. Inserta los 5 supermercados. |
| `migrations/20261128000001_ajuste_despensa.sql` | Función `adjust_pantry(p_household, p_items)`: suma o resta de la despensa de forma atómica (la usan la Lista al tachar y la receta al cocinar). |
| `migrations/20261128000002_preferencias_menu.sql` | Columna `households.menu_prefs` (jsonb: `maxPrepWeekday`, `maxPrepWeekend`, `weeklyBudget`) y función `set_menu_prefs(p_household, p_prefs)` para que cualquier miembro (no solo el admin) guarde las preferencias del menú. |
| `migrations/20261202000001_rehacer_lista.sql` | Función `replace_shopping_items(p_household, p_menu, p_rows)`: rehace la lista de la compra en una transacción con candado por menú (sin duplicados), conservando las líneas tachadas y las sueltas. |
| `migrations/20261204000001_rehacer_menu.sql` | Función `replace_menu_meals(p_menu, p_meals)`: rehace las comidas no cocinadas del menú y su asistencia en una transacción con candado por menú, conservando las ya cocinadas. |
| `migrations/20261205000001_reescalado_recetas.sql` | Reescalado 1.4.1 de las recetas base: lo principal (lo que llena) como en la 1.3 y el sabor (sofrito, especias, aceite) x0,8; guarniciones x0,8. Se aplica una sola vez (`app_ajustes`). |
| `migrations/20261222000003_tickets.sql` | Tabla `receipts` (gasto por ticket) y función `save_receipt(...)`: guarda el ticket, suma a la despensa y marca la lista en una transacción. |
| `migrations/20261223000004_clasificacion_productos.sql` | Tabla `product_classifications`: lo que Gemini ha decidido de cada producto sin ingrediente. Solo la toca la clave de servicio. |
| `migrations/20261226000001_aprovechar_casa.sql` | `set_menu_prefs` acepta también `pantryFirst` (aprovechar lo que hay en casa). |
| `seed/01_ingredientes.sql` | Catálogo de ingredientes (con pasillo, unidad y alérgenos UE). |
| `seed/02_recetas.sql` | Recetas base con sus ingredientes por ración. Necesita `01` ya cargado. |
| `scripts/check-sql.mjs` | Comprobación local en PGlite (Postgres en memoria). |

Orden de aplicación: las migraciones por orden de nombre, luego `01_ingredientes.sql`, luego `02_recetas.sql`.
Las semillas son idempotentes (se pueden repetir sin duplicar datos).

## Aplicar en un proyecto de Supabase

### Opción A: SQL Editor

1. Abre el proyecto en el panel de Supabase, sección **SQL Editor**.
2. Pega y ejecuta, en este orden, el contenido de los tres archivos anteriores.

### Opción B: CLI de Supabase

```bash
supabase link --project-ref <ref-del-proyecto>
supabase db push                                   # aplica supabase/migrations
psql "$SUPABASE_DB_URL" -f supabase/seed/01_ingredientes.sql
psql "$SUPABASE_DB_URL" -f supabase/seed/02_recetas.sql
```

`SUPABASE_DB_URL` es la cadena de conexión de la base de datos; guárdala solo en tu `.env` local
(ignorado por git), nunca en el repositorio.

### Proyecto ya creado: añadir solo la migración de la despensa

Si el proyecto ya tiene el esquema inicial, no repitas nada: abre **SQL Editor**, pega el contenido de
`migrations/20261128000001_ajuste_despensa.sql` y pulsa **Run**. Es idempotente (`create or replace`).
Con la CLI, `supabase db push` aplica solo las migraciones pendientes.

### Proyecto ya creado: añadir las preferencias del menú

Abre **SQL Editor**, pega el contenido de `migrations/20261128000002_preferencias_menu.sql` y pulsa **Run**
(es idempotente: `add column if not exists` y `create or replace`). Con la CLI, `supabase db push`.
La política `households_update` solo permite actualizar a los administradores, por eso la app guarda las
preferencias con `set_menu_prefs`, que comprueba que quien llama es miembro del hogar.

## Notas de seguridad

- Todas las tablas tienen RLS. Los usuarios solo ven los datos de sus hogares.
- `supermarkets`, `ingredients` y `products` son de solo lectura para usuarios autenticados;
  los conectores escriben con la clave `service_role`, que se salta RLS.
- Los hogares y las pertenencias solo se crean mediante las funciones RPC.

## Comprobación local

No hace falta cuenta de Supabase. Requiere Node.js 18 o superior.

```bash
cd supabase
npm install
npm run check
```

El script crea en memoria los roles y `auth.uid()` que Supabase ya trae, aplica todas las migraciones (en orden) y las
semillas, comprueba los datos (recuento, alérgenos, recetas) y prueba la RLS simulando dos
usuarios (incluidos los ajustes de despensa con `adjust_pantry`). Imprime OK/FALLO por comprobación y termina con código 1 si algo falla.
