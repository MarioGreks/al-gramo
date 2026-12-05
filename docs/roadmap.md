# Roadmap

**Se trabaja por etapas, de lo más fundamental a lo menos.** Dentro de cada etapa, de arriba abajo.
- Cada tarea tiene un **ID estable**: `O` optimización, `P` producción, `Q` calidad de vida, `A` estética. El número delante es solo la posición.
- Lo hecho va ~~tachado~~ en su sitio.
- Verlo desde cualquier rama: `scripts\ver_roadmap.ps1` (lee `main`). El visor depende del formato de las tareas.

---

## Etapa 1 — Acceso y fiabilidad
_Evitar romper lo que ya funciona y no perder el hogar._

1. `P1` ~~**Comprobaciones automáticas en cada PR.** Workflow de GitHub Actions.~~
    - [x] `app`: tsc, lint y vitest
    - [x] `scrapers`: typecheck y tests
    - [x] `supabase`: `npm run check`
    - Hecho cuando: un PR muestra las tres en verde o en rojo.

2. `P2` **Entrar con Google.** Recuperar el hogar al cambiar de móvil.
    - Hecho cuando: en un móvil nuevo se entra con Google y aparecen los hogares de antes sin perder los de la sesión anónima.

## Etapa 2 — Más supermercados
_Hoy solo está Mercadona._

3. `P3` **Conector de un segundo súper.** Carrefour o Dia.
    - Hecho cuando: la tarea diaria sincroniza sus productos con ingredientes asociados.

4. `Q1` **Comparador del coste de la lista entre súpers.** Misma lista, precio en cada uno.
    - Hecho cuando: la lista muestra el total por súper.
    - Depende de: P3.

## Etapa 3 — IA y aspecto
_Mejoras sobre una base ya usable._

5. `Q2` **Recetas generadas con Gemini.** Para el hogar, revisables antes de guardar.
    - Hecho cuando: una receta generada se guarda y entra en el menú.

6. `Q3` **Clasificar productos con Gemini.** Donde las reglas no asocian ingrediente.
    - Hecho cuando: los productos sin ingrediente se reducen, medido antes y después.

7. `A1` **Fotos en las recetas.** Pexels o Unsplash, con crédito del autor.
    - Hecho cuando: las recetas base muestran foto y crédito.
