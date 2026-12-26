# Roadmap

**Se trabaja por etapas, de lo más fundamental a lo menos.** Dentro de cada etapa, de arriba abajo.
- Cada tarea tiene un **ID estable**: `O` optimización, `P` producción, `Q` calidad de vida, `A` estética. El número delante es solo la posición.
- Lo hecho va ~~tachado~~ en su sitio.
- Cada tarea que toca la app o sus datos lleva `Llega por:`. **OTA**: la app se actualiza sola. **Reinstalación**: hay que compilar una APK nueva e instalarla; estas tareas van siempre en su propia etapa, la última.
- Verlo desde cualquier rama: `scripts\ver_roadmap.ps1` (lee `main`). El visor depende del formato de las tareas.

---

## Etapa 1 — Acceso y fiabilidad
_Evitar romper lo que ya funciona y no perder el hogar._

1. `P1` ~~**Comprobaciones automáticas en cada PR.** Workflow de GitHub Actions.~~
    - [x] `app`: tsc, lint y vitest
    - [x] `scrapers`: typecheck y tests
    - [x] `supabase`: `npm run check`
    - Hecho cuando: un PR muestra las tres en verde o en rojo.

2. `P2` ~~**Entrar con Google.** Recuperar el hogar al cambiar de móvil.~~
    - Resuelta sin código: se recupera con el código de invitación ([decisión](decisiones.md)).

## Etapa 2 — Más supermercados
_Un segundo súper para comparar ([decisión](decisiones.md))._

3. `P3` ~~**Conector de un segundo súper.** Ahorramas.~~
    - [x] Conector que lee sus productos y los asocia a ingredientes
    - [x] Sus productos subidos a la base a diario desde GitHub
    - Hecho cuando: la tarea diaria sincroniza sus productos con ingredientes asociados.
    - Llega por: OTA.

4. `Q1` ~~**Comparador del coste de la lista entre súpers.** Misma lista, precio en cada uno.~~
    - [x] Tarjeta con el total por súper en la lista
    - [x] Verla con productos de Ahorramas en la base
    - Hecho cuando: la lista muestra el total por súper.
    - Depende de: P3.
    - Llega por: OTA.

## Etapa 3 — Tickets y gasto
_Foto del ticket: la compra, la nevera y el gasto se apuntan solos._

5. `Q4` ~~**Leer el ticket de compra desde una foto.** Detectar el texto y emparejar cada línea con el catálogo actualizado.~~
    - [x] Foto del ticket desde Al Gramo y detección del texto
    - [x] Emparejar cada línea con los productos de la base de datos
    - [x] Precio según el peso (a granel) o según las unidades
    - De momento Gemini pasa la foto a texto y un algoritmo propio saca la compra. En `Q9` la foto dejará de salir del móvil.
    - [x] Probado con un ticket real en un móvil
    - Hecho cuando: con la foto de un ticket real salen sus líneas con producto, cantidad y precio.
    - Llega por: OTA.

6. `Q5` ~~**Apuntar la compra del ticket.** Enlazarlo con la compra de esa semana.~~
    - [x] El gasto del ticket queda recogido en la compra de la semana
    - [x] Los ingredientes comprados van a la nevera
    - [x] Los consumibles (patatas fritas, croissants, Monster, helado…) cuentan en el gasto pero no van a la nevera
    - [x] El algoritmo distingue unos de otros comparando con los datos actualizados que recibe
    - [x] Probado con un ticket real en un móvil
    - Hecho cuando: al confirmar un ticket, la nevera solo recibe los ingredientes y el gasto de la semana incluye todo.
    - Depende de: Q4.
    - Llega por: OTA.

7. `Q6` ~~**Historial de gasto.** Guardar el gasto de cada semana para consultarlo.~~
    - [x] Total gastado en la semana
    - [x] Gráfico mensual
    - [x] Probado con un ticket real en un móvil
    - Hecho cuando: el usuario ve el total de la semana y el gráfico del mes, también de semanas anteriores.
    - Depende de: Q5.
    - Llega por: OTA.

8. `Q10` ~~**Ver qué se compró en cada ticket.** Guardar sus líneas, no solo el total.~~
    - [x] Cada línea se guarda con producto, cantidad y lo pagado según el ticket
    - [x] Se consultan desde la pantalla de gasto
    - Hecho cuando: al tocar un ticket guardado salen sus líneas con lo que se pagó.
    - Depende de: Q5.
    - Llega por: OTA.

9. `Q14` ~~**Elegir el supermercado de la semana.** La lista, los precios y el menú usan el elegido.~~
    - [x] Se elige en la Lista, en la tarjeta que compara los precios
    - [x] Las semanas nuevas empiezan con el súper de la anterior
    - [x] Probado en un móvil
    - Hecho cuando: al elegir Ahorramas la lista se rehace con sus productos.
    - Depende de: Q1.
    - Llega por: OTA.

## Etapa 4 — Menú más flexible
_No todas las comidas se planifican ni se cocinan igual._

10. `Q7` ~~**Desayunos opcionales en fin de semana.** Sábado y domingo se puede añadir un desayuno; ninguno es obligatorio.~~
    - Hecho cuando: se puede añadir y quitar el desayuno de cada día del fin de semana, sus ingredientes entran en la lista solo si está puesto y un hueco vacío no cuenta como pendiente.
    - Llega por: OTA.

11. `Q8` ~~**«Sobras» como plato sin ingredientes.** Poner en una comida o cena que se aprovecha lo que ya hay cocinado.~~
    - Hecho cuando: «Sobras» se puede elegir en cualquier hueco del menú y no añade nada a la lista de la compra.
    - Llega por: OTA.

12. `Q15` **«Crear mi receta» a la vista.** Hoy solo sale al final de la lista de platos, tras unas 170 recetas.
    - Hecho cuando: se llega a crear una receta desde la pantalla Menú, sin buscarla dentro de un hueco.
    - Llega por: OTA.

## Etapa 5 — IA y aspecto
_Mejoras sobre una base ya usable._

13. `Q2` **Recetas generadas con Gemini.** Para el hogar, revisables antes de guardar.
    - Hecho cuando: una receta generada se guarda y entra en el menú.
    - Llega por: OTA.

14. `Q3` **Clasificar productos con Gemini.** Donde las reglas no asocian ingrediente.
    - Hecho cuando: los productos sin ingrediente se reducen, medido antes y después.
    - Llega por: OTA.

15. `A1` ~~**Fotos en las recetas.** Pexels o Unsplash, con crédito del autor.~~
    - Hecho cuando: las recetas base muestran foto y crédito.
    - Llega por: OTA.

16. `A2` ~~**Reforma de la pestaña Hogar.** Hoy es un conjunto de desplegables y seleccionables sin orden.~~
    - Hecho cuando: las opciones están agrupadas en secciones claras y no se pierde ninguna función.
    - Llega por: OTA.

17. `A3` ~~**Nueva paleta de color en toda la app.** Cuatro colores derivados de uno base por proporción áurea ([especificación](PALETA-COLOR.md)).~~
    - [x] Elegir el color base y validar la paleta antes de aplicarla
    - [x] Modo claro y oscuro en el tema (`app/src/constants/theme.ts`)
    - [x] Sustituir los colores escritos a mano en las pantallas por los del tema
    - Hecho cuando: toda la app usa la paleta nueva y los textos cumplen contraste AA.
    - Llega por: OTA.

## Etapa 6 — Preparar la reinstalación
_Tiene que llegar a la versión antigua antes de cambiar nada nativo._

18. `P4` **Aviso de versión que hay que instalar.** Dentro de la app, con el enlace de descarga.
    - Se activa desde la base de datos cuando la APK nueva está publicada; mientras tanto no se ve.
    - Hecho cuando: con el aviso activado, un móvil con la versión antigua lo muestra y abre la descarga, y uno con la nueva no.
    - Llega por: OTA.

## Etapa 7 — Cambios que obligan a reinstalar
_Se juntan todos en una sola APK, para reinstalar una vez. Primero una APK de prueba en un móvil; después, la de todos ([decisión](decisiones.md))._

19. `Q9` ~~**Leer el ticket sin que la foto salga del móvil.** El texto lo reconoce el propio móvil en lugar de Gemini; el algoritmo que saca la compra es el mismo.~~
    - Va en la próxima versión: Gemini se evita en lo posible. Si se lee mal, se puede repetir la foto o elegir Gemini; nunca se envía sin pedirlo.
    - Hecho cuando: un ticket real se lee sin conexión a Google y sus líneas salen igual de bien que con Gemini.
    - Depende de: Q4, P4.
    - Llega por: Reinstalación.

20. `Q11` ~~**Widget de la comida y la cena de hoy.** Al tocar un plato se abre su receta.~~
    - Hecho cuando: el widget muestra los platos de hoy y abre la receta tocada.
    - Depende de: P4.
    - Llega por: Reinstalación.

21. `Q12` ~~**Widget de la lista de la compra.** Se refresca en segundo plano y dice de qué hora es el dato.~~
    - Si se complica, es lo primero que se recorta.
    - Hecho cuando: el widget recoge un cambio hecho en otro móvil sin abrir la app.
    - Depende de: Q11.
    - Llega por: Reinstalación.

22. `Q13` ~~**Accesos al mantener pulsado el icono.** Lista, añadir a la lista, escanear un ticket y cena de hoy.~~
    - Hecho cuando: los cuatro abren su sitio, también con la app cerrada.
    - Depende de: P4.
    - Llega por: Reinstalación.

23. `O1` **APK más ligera.** Solo para móviles de 64 bits.
    - [x] Confirmar que ningún móvil de la familia es de 32 bits
    - Hecho cuando: la APK pesa bastante menos que los 139 MB de la 1.9.0 y se instala en los móviles de la familia.
    - Depende de: P4.
    - Llega por: Reinstalación.

24. `A4` ~~**Icono y pantalla de carga con la nueva paleta.**~~
    - Hecho cuando: la APK nueva muestra el icono y la carga con los colores de la app.
    - Depende de: A3.
    - Llega por: Reinstalación.
