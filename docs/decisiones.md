# Decisiones

Lo más reciente arriba. Cada dependencia nueva se anota aquí. Las decisiones de producto y arquitectura iniciales están en [DISENO.md](DISENO.md).

## 2026-12-24: elegir súper (Q14)

| Decisión | Elegida | Motivo |
|---|---|---|
| Dónde se elige | En la tarjeta de la Lista que ya compara los precios | Se ve cuánto cuesta en cada uno justo al decidir. |
| Alcance | Un súper por semana y hogar | La base ya lo guardaba así (`menus.supermarket_id`). |
| Semanas nuevas | Heredan el de la anterior | No hay que elegirlo cada semana. Las que ya estaban creadas no cambian. |
| Al cambiar | Se rehace lo no tachado, sin preguntar | Se deshace tocando el otro súper, y lo comprado no se toca. |

## 2026-12-24: «Crear mi receta» a la vista (Q15)

| Decisión | Elegida | Motivo |
|---|---|---|
| Dónde va | Junto al título de Menú | Siempre a la vista y no baja los platos. Se descartó a todo el ancho bajo la semana. Sustituye al «sin botón nuevo» de `Q2`. |
| En la lista de platos | Arriba, también al buscar | Estaba al final, tras unas 170 recetas. |
| Pestaña propia | No | La barra ya tiene cuatro y no se usa a diario. |

## 2026-12-26: aprovechar lo que hay en casa (Q16)

| Decisión | Elegida | Motivo |
|---|---|---|
| Cómo se activa | Interruptor en «Ajustes del menú», para esta semana o para siempre. De serie, apagado | Es como los demás ajustes; quien no lo toque sigue igual. |
| Qué cambia | Tener los ingredientes suma hasta 90 puntos en vez de 30 (el precio, 10; las valoraciones, ±10) y no cuentan aceite, sal ni especias | Con 30 competía con lo demás y casi no se notaba. |
| Qué no cambia | Alérgenos, gustos, tiempo máximo, no repetir plato y como mucho dos por categoría | Aprovechar no puede saltarse la seguridad ni la variedad. |
| Presupuesto | Si hay máximo, manda: puede cambiar platos aunque aprovechen la nevera | Es un límite que pone el hogar. |
| Lo que caduca antes | No se tiene en cuenta | La app no guarda fechas de caducidad. |

## 2026-12-26: icono y pantalla de carga (A4)

| Decisión | Elegida | Motivo |
|---|---|---|
| Icono | Olla crema sobre el verde principal `#24704F` | Elegido por el usuario entre tres bocetos. Es el que más destaca. |
| Pantalla de carga | El mismo dibujo, sobre `#24704F` en claro y `#0E2B1E` en oscuro | Antes salía clara aunque el móvil estuviera en oscuro. |
| Pucherito dentro de la app | No cambia: sigue terracota | Se cambia el icono, no el personaje. |

## 2026-12-26: accesos del icono (Q13)

| Decisión | Elegida | Motivo |
|---|---|---|
| Cómo se hacen | Accesos fijos de Android con enlaces `algramo://` (`app/plugins/withShortcuts.js`), sin `expo-quick-actions` | El paquete solo mira qué acceso se tocó al arrancar el código. Con los widgets refrescando de fondo ya estaría arrancado, y el toque se perdería. |
| Contrapartida | Al usar un acceso, Android vuelve a abrir la app desde el principio | Es fijo en este tipo de accesos: lo que se estuviera escribiendo sin guardar se pierde. |
| «Leer un ticket» | Abre la cámara directamente | Es la acción con prisa. |

## 2026-12-26: los dos widgets (Q11, Q12)

| Decisión | Elegida | Motivo |
|---|---|---|
| Qué enseñan | «Hoy»: comida y cena, sin desayuno. «Lista»: lo que falta y la hora del dato | Boceto aprobado por el usuario. |
| Cuándo se refrescan | Al abrir y al salir de la app, al cambiar de hogar y cada 15 minutos como pronto con la app cerrada | Mientras la app está a la vista, los widgets no se ven. |
| Qué descargan | Solo lo que se ve, no el catálogo | Cargar la lista como la app gastaría unos 200 KB cada vez. |
| Sin conexión | Se queda lo último, con su hora; si es de otra semana, se avisa | Un dato viejo sin avisar llevaría a comprar mal. |

## 2026-12-24: una sola reinstalación

| Decisión | Elegida | Motivo |
|---|---|---|
| Cuántas APK que obligan a reinstalar | Una, con `Q9`, `Q11`, `Q12`, `Q13`, `O1` y `A4`; `Q15` sale con ella | El usuario quiere instalar una sola vez. |
| Móviles de 32 bits (`O1`) | Sin soporte | Los de la familia son de los últimos años. |
| Lector del ticket (`Q9`) | ML Kit (`expo-mlkit-ocr`) con el envío a Google cortado; si aun así sale algún dato, Tesseract | El usuario exige que no salga ningún dato. De serie, ML Kit envía métricas de uso, no la foto. Medido el 2026-12-26 en un móvil, unos 9 minutos y varios tickets: solo conexiones a Supabase y Expo, ninguna a Google. |

## 2026-12-24: qué lleva la APK que obliga a reinstalar

| Decisión | Elegida | Motivo |
|---|---|---|
| Objetivo | Uso diario más cómodo, para la familia | Es lo que compensa reinstalar. |
| Límites | Gratis y sin cuentas nuevas | Sin Firebase no hay avisos al momento entre móviles, así que no habrá avisos. |
| Widgets | Dos: comida y cena de hoy (`Q11`) y lista (`Q12`). Al tocarlos abren la app, no cambian datos | Un toque accidental no puede marcar nada. |
| Refresco del widget de la lista | En segundo plano, con la hora del último dato | Sin él enseñaría cosas ya compradas. Android decide cuándo se ejecuta. |
| Accesos del icono (`Q13`) | Lista, añadir, escanear ticket y cena de hoy | Son las acciones que se hacen con prisa. |
| Ticket mal leído en el móvil (`Q9`) | Repetir la foto o elegir Gemini | La foto solo sale del móvil si se pide. |
| Líneas del ticket (`Q10`) | Se guardan, con lo pagado | Sirve para ver qué se compró. Sustituye a la decisión del 2026-12-22. El precio es el del ticket, no el del catálogo; en la lista solo se marca lo que coincide. |
| Entrega | Una APK de prueba y después una para todos | La familia instala una sola vez. |
| Quien siga en la versión antigua | Aviso dentro de la app (`P4`), publicado antes del cambio nativo | Al cambiar `runtimeVersion` ya no le llegan las OTA nuevas. |
| Tamaño (`O1`) | Solo 64 bits | La 1.9.0 pesa 139 MB y lleva cuatro arquitecturas. |
| Qué se recorta primero | El widget de la lista | Es el que más puede fallar. |
| Descartado | Avisos entre móviles, ubicación, recibir desde «Compartir», voz, báscula Bluetooth, vibración, Google Play y actualizar Expo | No compensan o no se quieren. |

## 2026-12-23: paleta de color (A3)

Consejo de 3 Opus en dos rondas: uso diario (U), accesibilidad (A) y coherencia visual y coste (V). Valores y contrastes en [PALETA-COLOR.md](PALETA-COLOR.md).

| Decisión | Elegida | Motivo |
|---|---|---|
| Color base | Verde `#24704F` | Su acento áureo cae en la terracota de Pucherito y del vapor del icono; el verde anterior daba ciruela. Unánime. |
| Acento | Brillo del 60 % en claro; en oscuro, el de antes | El de la fórmula es casi marrón. En oscuro U prefería uno más claro; A y V, el actual, que se separa más del verde con daltonismo. |
| Botones principales | Siguen en verde, aunque la fórmula propone el acento | El acento ya significa aviso y peligro. Unánime. |
| Rojo propio para peligro | No | U lo pedía y cedió: con daltonismo rojo-verde casi no se distingue del acento. Error y peligro llevan siempre icono o palabra. |
| Fondos | Los cremas y oscuros cálidos de antes | Encajan con la pantalla de carga. U proponía oscuros verdosos y cedió. |
| `borderStrong` | Token nuevo para campos, opciones sin marcar e interruptor apagado | `border` no llega a 3:1 y queda de adorno. Unánime. |
| Texto secundario claro | El de U, `#575A50` | Algo más de contraste en la letra pequeña que el de A y V. |
| Colores de categoría | Uno por categoría, solo en el icono; el texto del sello usa `text` | A quería un par claro/oscuro y cedió al comprobar que uno solo llega a 3:1. Contrapartida: varios ocres se parecen. |
| Lo comprado y «falta» | Sin transparencia | Bajaba el texto hasta 1,5:1. Lo comprado se nota por la casilla, el tachado y el fondo. |
| Icono, carga y notificación | No cambian hasta `A4` | Obligan a reinstalar. Hasta entonces conviven dos verdes parecidos. |

## 2026-12-23: recetas con Gemini (Q2)

| Decisión | Elegida | Motivo |
|---|---|---|
| Entrada | Bloque «¿Qué te apetece?» arriba de «Crear mi receta», sin botón nuevo | Ya se llega desde los dos selectores de plato y la revisión es el mismo formulario. |
| Alergias | La función las lee de la base, quita esos ingredientes antes de preguntar y rechaza la propuesta entera si aparecen | No se puede confiar en la IA; quitar solo un ingrediente dejaría los pasos sin sentido. |
| Ingredientes a mano | La IA no puede proponerlos | No tienen alérgenos conocidos. |

Consejo de 3 Opus (uso diario, accesibilidad, coherencia y coste), dos rondas. De acuerdo en la entrada, subir las raciones al bloque, confirmar antes de sustituir lo escrito, línea «Se evitan: …», tarjeta, botón secundario y estados en texto fijo. Desacuerdos:
- **Carga:** coherencia quería a Pucherito pensando en lugar del formulario; los otros dos, que ocultarlo parece perder lo escrito. Queda rueda en el botón y formulario bloqueado.
- **Error:** accesibilidad cedió al aviso emergente y los otros dos aceptaron texto fijo. Queda texto fijo.
- **«Sin guardar»:** hubo propuestas de ponerlo también junto a Guardar. Queda una sola vez, en el bloque.

## 2026-12-23: clasificar productos con Gemini (Q3)

| Decisión | Elegida | Motivo |
|---|---|---|
| Quién manda | Las reglas y `overrides.json`; Gemini solo ve lo que dejan sin asociar | Son predecibles y se prueban. |
| Desde dónde se llama | Edge Function `clasificar-productos`, solo con la clave de servicio | La clave de Gemini ya está en Supabase; GitHub no necesita otra. |
| Cuándo se acepta | Slug existente, confianza ≥ 0,9 y unidades que la app sepa convertir | Un falso positivo mete un producto equivocado en la compra. |
| Qué se guarda | Cada respuesta, también «ninguno», con el nombre preguntado | No repetir preguntas; si el súper renombra el producto, se pregunta otra vez. |
| Tope | 10 peticiones de 50 productos por súper y día | Deja la cuota gratuita para la app. |

## 2026-12-23: orden de la pestaña Casa (A2)

Consejo de 3 Opus en dos rondas: uso diario (U), accesibilidad (A) y coherencia visual y coste (V).

| Decisión | Elegida | Motivo |
|---|---|---|
| Secciones | Personas del hogar, Avisos, Letra y sonido, Mis hogares y, al final, salir | De más a menos uso. Unánime. |
| Plegar | Nada | Son pocas opciones; un desplegable añade un toque y las esconde. Unánime. Contrapartida: con letra grande la pantalla es larga. |
| «Invitar a alguien» | Con las personas, con una frase que lo distingue de «Añadir persona» | U y V: una sección para un botón pesa demasiado. A prefería sección propia para que TalkBack salte a ella. |
| Título de la primera sección | «Personas del hogar» | U y V: ya se conoce y no se confunde con «¿Quién come en casa?» del Menú. A prefería «Quién come en casa». |
| Bip de Pucherito | En «Letra y sonido» | No es un aviso programado. Unánime en la segunda ronda. |
| Un solo hogar | No se pinta su fila | No hacía nada y el nombre ya está arriba. Unánime. |
| Varios hogares | Sus filas siguen al final | El orden no cambia según el caso. Unánime; quien tenga varios baja más para cambiar. |
| «Salir de este hogar» | Aparte, tras una línea y con el nombre del hogar | Evita toques por error. A y V; U lo dejaba dentro de «Mis hogares», también separado. V no quería la línea. |
| Interruptores | Se toca la fila entera | El interruptor solo mide menos que `TouchTarget`, y así TalkBack lee nombre, ayuda y estado una sola vez. |

## 2026-12-23: Ahorramas (P3 y Q1)

| Decisión | Elegida | Motivo |
|---|---|---|
| Segundo súper | Ahorramas; `P3` y `Q1` vuelven al roadmap | Lo elige el usuario, para uso familiar y sin fines comerciales. Su web responde a nuestro cliente identificado y `robots.txt` permite los listados. |
| Riesgo aceptado | Sus condiciones prohíben recopilar listas de productos y precios y usar herramientas de extracción | Es decisión del usuario. Se lee despacio y, si lo piden o lo bloquean, se quita. |
| Quién ve sus precios | Cualquier hogar, como Mercadona | La familia vive en varios hogares y tiene que salirles sin configurar nada. Contrapartida: la app es pública, así que también los ve quien la instale. |
| Desde dónde se sube | GitHub Actions, con los secretos que ya usa Mercadona | El usuario no quiere poner la clave en su PC, y Ahorramas responde a las IPs de GitHub. |
| Eroski | Sigue descartado | El usuario no lo necesita. |
| Alcampo | Descartado | Responde 403 a un cliente que se identifica, en categorías y en productos. No se finge ser un navegador para saltarlo. |

## 2026-12-23: sobras (Q8)

| Decisión | Elegida | Motivo |
|---|---|---|
| Cómo se guarda | Una receta base sin ingredientes ni franja, con categoría `sobras` | El menú, la lista y la nevera funcionan sin cambios, y ningún planificador (tampoco el de versiones anteriores) la elige sola. |
| Al volver a generar | Se sustituye como cualquier otro plato puesto a mano | Es lo que ya hace la app con lo que no está cocinado. |
| Alergias | No avisa | La app no sabe de qué plato son las sobras. |

## 2026-12-23: desayunos de fin de semana (Q7)

| Decisión | Elegida | Motivo |
|---|---|---|
| Quién los pone | Siempre a mano; generar el menú no los crea | Ninguno es obligatorio. |
| Al volver a generar | Los que ya están puestos se conservan, y cuentan en el total y en el presupuesto | Se eligieron a mano y no compiten con comidas y cenas. |
| Qué se puede elegir | 10 desayunos base y las recetas propias marcadas para el desayuno | Sin recetas de desayuno el selector saldría vacío. |
| Aviso | A las 9:00, con el mismo interruptor que comida y cena | No añade otro ajuste. |

## 2026-12-23: Eroski, descartado (P3 y Q1) — sustituida en parte por la de Ahorramas

| Decisión | Elegida | Motivo |
|---|---|---|
| Segundo súper | Ninguno por ahora; `P3` y `Q1` salen del roadmap y se borra el conector de Eroski | Sus condiciones de uso (apartado 6) solo autorizan el uso personal y no comercial, sin extenderlo a terceros, y prohíben crear productos o servicios con su información. La app es pública. `robots.txt` sí permite los listados, pero no sustituye a las condiciones. |
| Comparador de la lista (`Q1`) | Su código se queda, sin mostrarse | Solo aparece con dos súperes; sirve si algún día hay otro. |

## 2026-12-22: segundo súper (P3) — sustituida por la del 2026-12-23

| Decisión | Elegida | Motivo |
|---|---|---|
| Qué súper | Eroski, no Carrefour ni Dia | Carrefour, Dia y Alcampo rechazan cualquier cliente automático (403) y Consum excluye su API en `robots.txt`. Eroski permite sus páginas de listado. |
| Dónde se ejecuta | En un PC propio, no en GitHub Actions | Eroski responde 403 a las IPs de GitHub. Es el plan B ya previsto en el diseño. |
| Qué se lee | 37 secciones con ingredientes de cocina, no todo el catálogo | 440 páginas en lugar de unas 780. |
| Alta del súper | La hace el conector al subir | Evita una migración por cada súper. |

## 2026-12-22: tickets y gasto (Q4, Q5, Q6)

| Decisión | Elegida | Motivo |
|---|---|---|
| Qué se guarda del ticket | Fecha, tienda, total y semana; no sus líneas (sustituida el 2026-12-24) | Basta para el gasto y evita guardar datos de más. |
| A qué semana va | A la que se ve en la Lista | La compra de una semana se suele hacer antes de que empiece. |
| Cómo se lee el ticket | Un algoritmo propio sobre el texto; la IA solo pasa la foto a texto | Lo pidió el usuario: es predecible, se prueba y comprueba que las cuentas cuadran. |
| Qué va a la nevera | Lo que el catálogo asocia a un ingrediente; el resto es solo gasto | Lo no reconocido tampoco va: mejor quedarse corto que inventar. |
| No contar dos veces | Lo ya marcado en la lista no se suma; si otro móvil la cambia, no se guarda nada | Marcar una línea ya mete la compra en la nevera. |
| Mes de una semana | El de su lunes | Cada semana cuenta una sola vez y el mes es la suma de sus barras. |
| Ticket repetido | Mismo hogar, fecha y total | Es lo único fiable que se lee siempre. |

## 2026-12-22: arreglos del audit

| Decisión | Elegida | Motivo |
|---|---|---|
| Recetas con ingredientes a mano | No se asignan solas a quien tiene alergias; a mano, con confirmación | No se sabe qué alérgenos llevan. |
| Ingredientes opcionales | Cuentan para las alergias | Un alérgeno opcional sigue siendo un alérgeno. |
| Límite de IA | 20 usos por persona y día, 1000 en total | Proteger la cuota gratuita de Gemini. |
| Lectura parcial de Mercadona | Se sube lo leído, no se desactiva nada y la tarea falla | Mejor un aviso que perder productos buenos. |

## 2026-12-05: recuperar el hogar sin Google (P2)

| Decisión | Elegida | Motivo |
|---|---|---|
| Cambio de móvil o reinstalación | Unirse otra vez con el código de invitación | Ya funciona y evita configurar Google. Se vuelve como miembro, no como administrador. El intento con Google quedó en el PR #5, sin fusionar. |

## 2026-12-05: sistema de trabajo con Claude

| Decisión | Elegida | Motivo |
|---|---|---|
| Protocolo | `CLAUDE.md` + `WORKING.md` + roadmap con IDs + `pendientes.md` | Contexto en archivos pequeños; una tarea por sesión. |
| Cambios | Rama y PR en lugar de push directo a `main` | El PR en borrador marca la tarea en curso. |
| Versiones | `version` de `app/app.json`, sin `VERSION.txt` | Ya funciona y no hay que duplicarla. |
| Modelos | Sonnet para trabajar; Opus para diseñar, revisar o redactar | Coste. |
| Audit | `/ponytail audit` antes de cada push, sin bloquear | Pillar fallos con la rama en contexto. |

## 2026-12-23: fotos en las recetas (A1)

| Decisión | Elegida | Motivo |
|---|---|---|
| Fuente de las fotos | Wikimedia Commons, no Pexels ni Unsplash | Sus API piden una clave que no tenemos. Commons tiene API abierta y licencias reutilizables (CC0, dominio público, CC BY, CC BY-SA). |
| Alojamiento | Enlace directo a la miniatura de Wikimedia (960 px) | Commons permite enlazar; no hay que alojar nada. La app se identifica con `User-Agent`. |
| Dónde va la foto | Solo en la pantalla de la receta, bajo el título y los avisos; 3:2, máx. 200 dp | Consejo de 3 Opus. En 54 px un guiso no se reconoce, y el selector monta ~170 filas sin virtualizar. |
| Crédito | Bajo la foto, dos enlaces separados: «Foto: autor (recortada)» y la licencia | Las licencias lo exigen; dos enlaces en un mismo texto van mal con TalkBack. |
| Sin foto o sin conexión | No se muestra nada | Un hueco vacío no informa. |
| Qué foto vale | La que corresponde al plato del título; si falta un ingrediente del nombre o sobra algo llamativo, sin foto | Mejor ninguna que una equivocada. |

Desacuerdos del consejo: «uso diario» pedía 16:9 y «accesibilidad» un máximo de 240 dp y dejar el hueco si fallaba la carga; se quedó en 3:2 con 200 dp y ocultar.

## Anteriores

| Decisión | Elegida | Motivo |
|---|---|---|
| Actualizaciones | `runtimeVersion` fijo, no `policy: appVersion` | Las actualizaciones OTA tienen que llegar sin reinstalar. |
| Recetas propias | Se escalan con ración normal 1,3 | Es intencionado, no un fallo. |
