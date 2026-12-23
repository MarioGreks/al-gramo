# Conectores de supermercados

Descargan el catálogo público de cada supermercado, normalizan cada producto
(gramos, mililitros o unidades por paquete, precio y precio por kg/l), lo asocian
a un ingrediente del catálogo propio y lo suben a Supabase. Hoy existen
Mercadona y Ahorramas; cada súper nuevo es un módulo independiente.

## Cómo funciona

```
connectors/<súper>.ts  →  normalize/units.ts  →  mapping/  →  sync.ts  →  Supabase
 (descarga y parseo)      (a g / ml / ud)       (producto →     (upsert por
                                                 ingrediente)     lotes de 500)
```

1. **Conector**. Mercadona (`src/connectors/mercadona.ts`): recorre categorías → subcategorías →
   productos de la API pública de la tienda web (`/api/categories/`). Una petición
   cada ~1 s, secuencial, con reintento y espera creciente ante 429/5xx y un
   User-Agent genérico. Se salta las categorías no alimentarias (limpieza,
   cuidado personal, mascotas, maquillaje, fitoterapia).
   Ahorramas (`src/connectors/ahorramas.ts`): lee los listados públicos de las secciones de `SECTIONS`,
   100 productos por página. Si una sección cambia de dirección o deja de traer productos, sale como fallida.
2. **Normalización** (`src/normalize/units.ts`, funciones puras): `kg→g`, `l→ml`,
   `cl/dl→ml`, unidades y packs `N×M` a `g` / `ml` / `ud`. El precio por unidad se
   da en €/kg, €/l o €/ud según la unidad del paquete.
3. **Mapeo** (`src/mapping/`): `matchIngredient(producto)` devuelve el slug del
   ingrediente o `null`. Primero mira `overrides.json` (correcciones a mano,
   `externalId → slug`) y después `rules.ts` (reglas ordenadas de la más
   específica a la más general; ver el comentario de cabecera del archivo).
   Los slugs válidos se leen de los `.sql` de `supabase/seed/`, y un test
   falla si una regla o un override usa un slug que no existe.
   Lo que las reglas dejan sin asociar pasa por Gemini (`src/classify.ts`, función
   `clasificar-productos`): solo puede elegir un slug existente o «ninguno», se exige confianza ≥ 0,9 y
   unidades compatibles, y la respuesta se guarda en `product_classifications`. Hasta 500 productos por
   súper y día. Las reglas y `overrides.json` mandan: para anular un acierto falso, añade el producto a
   `overrides.json` con `null`. Para volver a preguntar, borra sus filas de la tabla. Si Gemini falla, se
   sube lo que digan las reglas y lo ya guardado. Con `--dry-run` no se usa.
4. **Subida** (`src/sync.ts`): da de alta el súper si no existe y hace upsert en `products` (clave `supermarket_id, external_id`)
   en lotes de 500 con la clave de servicio, y marca `is_active = false` en los
   productos del súper que no se han visto en esta ejecución. Por seguridad no
   desactiva nada si faltaría más de la mitad del catálogo ni si la lectura es
   incompleta (falló alguna subcategoría o se usó `--limit-categories`). Si falló
   alguna, sube lo leído, lista cuáles y termina con error.
5. **Informe** (`src/report.ts`): productos leídos, normalizados, descartados (con
   motivo), % con ingrediente, sin ingrediente antes y después de Gemini y **cobertura de recetas**: qué ingredientes que usan
   las recetas de `supabase/seed/` no tienen ningún producto.

## Instalación y pruebas

Requiere Node 20 o superior.

```bash
cd scrapers
npm install
npm run typecheck
npm test
```

## Probar en local (sin tocar Supabase)

```bash
# Unas pocas subcategorías, para comprobar que todo funciona (~1 minuto)
npm run sync -- --super mercadona --dry-run --limit-categories 3

# Catálogo completo (5-10 minutos)
npm run sync -- --super mercadona --dry-run
```

`--dry-run` no necesita credenciales y escribe en `scrapers/out/` (ignorada por git):

| Archivo | Contenido |
| --- | --- |
| `mercadona-<fecha>.json` | Productos normalizados y mapeados, descartados y respuesta en bruto (`raw`) |
| `mercadona-<fecha>-informe.txt` | El informe que también sale por pantalla |
| `mercadona-<fecha>-mapeo.txt` | Productos agrupados por ingrediente (y los que no tienen) para afinar reglas |

### Afinar las reglas sin volver a descargar

```bash
npm run sync -- --super mercadona --from-file out/mercadona-<fecha>.json
```

Repite la normalización y el mapeo con los datos ya descargados, sin red y sin
Supabase. Edita `src/mapping/rules.ts`, vuelve a ejecutarlo y mira el informe y
`*-mapeo.txt` hasta que la cobertura sea la deseada. Para casos sueltos, añade la
corrección a `src/mapping/overrides.json` (`{ "<externalId>": "<slug>" }`; un valor
`null` fuerza «sin ingrediente»).

### Subir de verdad

Con `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` definidas en el `.env` de la raíz
del proyecto (el conector lo carga solo; ver `.env.example`):

```bash
npm run sync -- --super mercadona
```

Si faltan las credenciales, termina con un error en español antes de descargar nada.
El almacén se toma de `MERCADONA_WAREHOUSE` (por defecto `mad1`).

## Ejecución diaria en GitHub Actions

El workflow `.github/workflows/catalogos.yml` se ejecuta cada día a las 04:00 UTC y
a mano (pestaña *Actions → Catálogos de supermercados → Run workflow*). Esa
ejecución diaria además mantiene activo el proyecto gratuito de Supabase.

Configuración en el repositorio (*Settings → Secrets and variables → Actions*):

| Tipo | Nombre | Valor |
| --- | --- | --- |
| Secreto | `SUPABASE_URL` | URL del proyecto de Supabase |
| Secreto | `SUPABASE_SERVICE_ROLE_KEY` | Clave `service_role` (acceso total: nunca en la app) |
| Variable | `MERCADONA_WAREHOUSE` | Almacén de Mercadona; opcional, por defecto `mad1` |

Mientras falten los secretos, el trabajo termina con un aviso y sin fallar.

## Añadir un supermercado nuevo

1. Antes de programar nada, lee sus condiciones de uso y comprueba que su web admite un cliente que se
   identifica (`robots.txt` y respuesta). Descartados en diciembre de 2026: Eroski por sus condiciones de uso; Carrefour, Dia y Alcampo porque bloquean cualquier cliente automático (no se saltan esas protecciones).
2. Crea `src/connectors/<super>.ts` con una función que devuelva un `Connector`
   (ver `src/types.ts`): `slug`, `name`, `fetchProducts(opts)` (iterador asíncrono de
   `NormalizedProduct`; cuenta lo leído y lo descartado en `opts.stats`, apunta en `failedCategories` lo que no pueda leer y entrega
   cada producto en bruto a `opts.rawSink`) y `normalizeRaw(item)` (misma
   normalización sobre un producto en bruto, para `--from-file`).
   Usa `PoliteClient` (`src/http.ts`) para las peticiones y las funciones de
   `normalize/units.ts` para las unidades.
3. Regístralo en `src/connectors/index.ts`.
4. Añade fixtures reales recortados en `test/fixtures/` y pruebas como las de
   `test/mercadona.test.ts`.
5. Añádelo a la lista `super` de `catalogos.yml`. Si el súper bloquea las
   IPs de GitHub, ejecuta ese conector desde un PC propio (siguiente apartado).

Las reglas de mapeo son comunes a todos los súperes; añade palabras específicas
solo si hacen falta.

## Plan B: ejecutarlo desde un PC propio (Programador de tareas de Windows)

Por si algún súper bloquea las IPs de GitHub Actions.

1. Instala Node 20 o superior y clona el repositorio en `<ruta-del-proyecto>`.
2. Crea `<ruta-del-proyecto>\.env` con `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` y
   `MERCADONA_WAREHOUSE` (el archivo no se sube a git).
3. Ejecuta una vez `npm ci` dentro de `<ruta-del-proyecto>\scrapers`.
4. Crea `<ruta-del-proyecto>\scrapers\sincronizar.cmd` (no lo subas) con:

   ```bat
   @echo off
   cd /d "<ruta-del-proyecto>\scrapers"
   if not exist out mkdir out
   call npm run sync -- --super mercadona >> out\sincronizar.log 2>&1
   ```

5. En el **Programador de tareas**: *Crear tarea básica* → desencadenador *Diariamente*
   (a una hora en la que el PC esté encendido) → acción *Iniciar un programa* →
   `<ruta-del-proyecto>\scrapers\sincronizar.cmd`. En *Condiciones*, marca *Reactivar el
   equipo* si quieres que lo despierte, y en *Configuración*, *Ejecutar la tarea lo
   antes posible si se omitió un inicio programado*.
6. Prueba con clic derecho → *Ejecutar* y revisa `scrapers\out\sincronizar.log`.

## Consejos

- No lances la descarga completa más de una vez al día: la API no es oficial y
  conviene ser respetuoso con el servidor.
- Si Mercadona cambia el formato de la API, fallarán las pruebas con fixtures o
  habrá muchos descartes en el informe; actualiza `normalizeMercadonaProduct` y los
  fixtures.
