# Supabase de Al Gramo

Esquema de la base de datos (Postgres), seguridad por hogar (RLS), funciones para crear y unirse
a un hogar, y semillas de ingredientes y recetas base.

## Contenido

| Archivo | Qué hace |
|---|---|
| `migrations/20261127000001_esquema_inicial.sql` | Tipos, tablas, RLS, RPC (`create_household`, `join_household`, `regenerate_invite_code`) y Realtime. Inserta los 5 supermercados. |
| `seed/01_ingredientes.sql` | Catálogo de ingredientes (con pasillo, unidad y alérgenos UE). |
| `seed/02_recetas.sql` | Recetas base con sus ingredientes por ración. Necesita `01` ya cargado. |
| `scripts/check-sql.mjs` | Comprobación local en PGlite (Postgres en memoria). |

Orden de aplicación: migración, luego `01_ingredientes.sql`, luego `02_recetas.sql`.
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

El script crea en memoria los roles y `auth.uid()` que Supabase ya trae, aplica la migración y las
semillas, comprueba los datos (recuento, alérgenos, recetas) y prueba la RLS simulando dos
usuarios. Imprime OK/FALLO por comprobación y termina con código 1 si algo falla.
