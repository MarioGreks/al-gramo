# Al Gramo — Documento de diseño

App móvil para hogares: menú semanal, lista de la compra calculada al gramo con productos
reales de supermercados españoles y control de la nevera para no tirar comida.

> Proyecto personal y de código abierto. No está afiliado a ningún supermercado ni a otras apps
> del sector. Los datos de supermercados se obtienen de sus webs públicas y pueden cambiar.

## 1. Objetivos

- Que cualquier miembro del hogar, aunque no tenga conocimientos técnicos, pueda usarla sin
  configurar nada: la sincronización es invisible.
- Coste cero: todos los servicios en planes gratuitos, sin tarjeta.
- Multi-hogar desde el principio: cualquiera puede crear su hogar e invitar a los suyos.
- Código publicable: sin rutas absolutas, sin datos personales, claves solo en `.env`.

## 2. Decisiones

| Tema | Decisión |
|---|---|
| Plataforma | App Android con Expo (React Native + TypeScript), distribuida como APK |
| Actualizaciones | EAS Update (OTA) para no reinstalar la APK en cada cambio |
| Backend | Supabase plan gratuito: Postgres, Auth, Realtime, Storage |
| Acceso | "Entrar con Google" + unirse a un hogar escaneando un QR o con código |
| Catálogos | Tarea diaria en GitHub Actions; si un súper bloquea, ese conector corre en un PC propio |
| Supermercados | Mercadona y Ahorramas; otros como módulos si sus condiciones de uso y su web lo permiten |
| Uso multi-súper | Un súper por semana + comparador del coste de la misma lista en los demás |
| Comidas | Comida y cena, y desayuno opcional en fin de semana; el resto de desayunos y las meriendas, como "básicos fijos" en la lista |
| Personas | Perfil por persona: tamaño de ración, alergias, no le gusta; se marca quién come cada día |
| Recetas | Base fija propia + recetas generadas con IA (Gemini, plan gratuito) en fase 2 |
| Productos | Más barato por kg/l, con marca preferida opcional por ingrediente |
| Sobras | Lo que sobra del paquete va a la despensa; el siguiente menú intenta gastarlo |
| Nevera | Automática: entra al marcar comprado, sale al cocinar. Foto con IA en fase 2 |
| Diseño | Moderno con fotos; la lista de la compra grande y simple para usar con una mano |
| Fotos | Pexels / Unsplash (licencia libre), guardando el crédito del autor |
| Idioma | Español |

## 3. Fases

### MVP (fase 1)
1. Login con Google, crear hogar, invitar por QR/código.
2. Personas del hogar con perfil (ración, alergias, no le gusta).
3. Conector de Mercadona + catálogo de ingredientes con mapeo producto → ingrediente
   (reglas por palabras clave + correcciones manuales).
4. Base fija de recetas originales (~50 para empezar) con ingredientes en gramos.
5. Generador de menú semanal (comida y cena) y ajuste de quién come.
6. Lista de la compra al gramo → paquetes reales, precio total, orden por pasillos.
7. Marcar comprado (en tiempo real para todo el hogar) → entra en la nevera.
8. Marcar receta cocinada → resta de la nevera.
9. Recordatorio el domingo para planificar la semana.

### Fase 2
- Recetas generadas con Gemini y recetas propias del hogar.
- Foto de la nevera con IA para corregir inventario y pedir ideas.
- Clasificación de productos con Gemini.
- Conector de un segundo súper y comparador entre súpers: Ahorramas (ver [decisiones](decisiones.md)).

## 4. Arquitectura

```
┌──────────────┐     Realtime / REST      ┌────────────────────────┐
│  App Expo    │ ───────────────────────▶ │  Supabase               │
│  (Android)   │ ◀─────────────────────── │  Postgres + Auth + RLS  │
└──────────────┘                          └───────────▲────────────┘
                                                      │ upsert catálogo
                                          ┌───────────┴────────────┐
                                          │  Conectores (Node/TS)   │
                                          │  GitHub Actions (cron)  │
                                          │  o PC propio (respaldo) │
                                          └───────────┬────────────┘
                                                      │ HTTP
                                              Webs de supermercados
```

### Estructura del repositorio

```
al-gramo/
├─ app/                 # App Expo (expo-router)
├─ supabase/
│  ├─ migrations/       # Esquema SQL + políticas RLS
│  └─ seed/             # Ingredientes y recetas base
├─ scrapers/            # Conectores por súper (un módulo cada uno)
├─ .github/workflows/   # Tarea diaria de catálogos
├─ docs/                # Este documento y guías
├─ .env.example         # Variables necesarias, sin valores reales
└─ README.md
```

## 5. Modelo de datos (resumen)

- `households` — hogar, código de invitación.
- `household_members` — usuario de Supabase ↔ hogar.
- `people` — personas que comen (pueden no tener la app): ración, alergias, no le gusta.
- `supermarkets` — cadenas disponibles.
- `ingredients` — catálogo propio de ingredientes (arroz redondo, huevo L…), categoría, pasillo.
- `products` — productos de cada súper: nombre, marca, cantidad y unidad del paquete, precio,
  precio por kg/l, ingrediente asociado, fecha de actualización.
- `preferred_products` — marca preferida por hogar e ingrediente.
- `recipes` / `recipe_ingredients` — recetas con gramos por ración base, origen (base, IA, hogar),
  foto y crédito.
- `menus` / `menu_meals` / `meal_attendance` — menú semanal, comida/cena por día, quién come,
  si se ha cocinado.
- `shopping_items` — ingrediente, gramos necesarios, producto elegido, nº de paquetes, comprado.
- `pantry_items` — gramos disponibles por ingrediente en el hogar.

Seguridad: Row Level Security en todas las tablas del hogar; cada usuario solo ve los datos de
los hogares a los que pertenece. Catálogo y recetas base son de lectura pública para usuarios
autenticados; solo los conectores (clave de servicio, en secretos de GitHub) escriben productos.

## 6. Algoritmos clave

**Gramos necesarios** = Σ (gramos por ración × factor de ración de cada persona que come)
− lo que ya hay en la despensa.

**Paquetes** = ⌈ gramos necesarios / gramos por paquete ⌉ del producto elegido; el resto
(paquetes × gramos − necesarios) queda previsto como sobra en la despensa.

**Menú semanal (MVP)**: algoritmo voraz con puntuación por hueco —
descarta recetas con alérgenos o "no le gusta" de quien come; premia gastar sobras de la
despensa, la variedad (sin repetir receta ni abusar de la misma categoría) y el coste bajo.

## 7. Privacidad y publicación

- Claves (Supabase, Google OAuth, Gemini, Pexels) solo en `.env` / secretos de GitHub.
- `.gitignore` cubre `.env*` (salvo `.env.example`), claves y builds.
- Sin rutas absolutas, nombres ni correos en código, docs o datos de prueba.
- En el plan gratuito de Gemini, Google puede usar el contenido enviado (incluidas fotos) para
  mejorar sus productos; se avisará en la app antes de usar la foto de la nevera.
- Los conectores hacen pocas peticiones, espaciadas y una vez al día.
