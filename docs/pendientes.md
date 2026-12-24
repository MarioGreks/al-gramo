# Pendientes

Lo aplazado del `/ponytail audit` y lo que quedó **sin probar**, por zona. Se lee al tocar esa zona.
Formato: `- <qué> — por qué se aplaza — (PR #<n>, fecha)`. Al arreglarlo, se borra la línea en el mismo PR.

## Lista y menú
- Cambiar o cocinar una comida de esta semana no recalcula sola la lista ya hecha de la semana siguiente; se arregla al rehacerla — caso poco frecuente — (PR #11, 2026-12-22)
- El total estimado de la pantalla de menú no reserva lo que gastarán las semanas anteriores, así que puede quedar por debajo de la lista real — es una estimación — (PR #11, 2026-12-22)
- Un ticket cuya fecha no se lee se guarda con la de hoy, así que escaneado otro día no se detecta como repetido — se ve en el historial y se puede borrar — (Q5, 2026-12-22)

## Supabase
- La política de `meal_attendance` no comprueba que la persona sea del mismo hogar que el menú — hace falta conocer el id de una persona ajena — (PR #9, 2026-12-22)
- El tope de IA por usuario se salta creando cuentas anónimas; el tope total protege la cuota, pero se puede agotar para todos — (PR #9, 2026-12-22)

## Sin probar
- Cambiar de súper en la Lista en un móvil: que se rehaga, que lo tachado siga, que otro móvil lo vea y TalkBack en las opciones — hace falta un móvil — (Q14, 2026-12-24)
- Ver la paleta nueva en un móvil, en claro y oscuro: interruptor apagado, lista con cosas compradas, iconos de categoría ocres juntos y el verde de la app junto al del icono — la versión web necesita `react-native-web`, que no está instalado — (A3, 2026-12-23)
- Pedir una receta a Gemini, revisarla, guardarla y ponerla en el menú desde un móvil — hace falta un móvil — (Q2, 2026-12-23)
- TalkBack en el bloque «¿Qué te apetece?» de «Crear mi receta» — hace falta un móvil — (Q2, 2026-12-23)
- Clasificación con Gemini (ya desplegada): mirar en el informe de la tarea diaria el «antes -> después» y revisar a mano una muestra de `product_classifications`; entonces tachar `Q3` — tarda unos 5 o 6 días en revisarlos todos — (Q3, 2026-12-23)
- Ver la pestaña Casa reorganizada en un móvil: claro y oscuro, letra «Muy grande», con uno y con varios hogares, y TalkBack en interruptores y encabezados — la versión web necesita `react-native-web`, que no está instalado — (A2, 2026-12-23)
- Añadir y quitar un desayuno, y poner «Sobras» en un hueco, en un móvil con la base real — hace falta un móvil — (Q7 y Q8, 2026-12-23)
- Leer un ticket real con Gemini, guardarlo desde un móvil y ver la pantalla de gasto — hace falta un ticket y un móvil — (Q4, Q5 y Q6, 2026-12-22)
- Con la migración `20261224000001` aplicada, guardar un ticket real desde un móvil y desplegarlo y plegarlo en la pantalla de gasto (claro y oscuro, letra «Muy grande», TalkBack), también uno antiguo sin líneas — hace falta un ticket y un móvil; aplicar la migración antes de publicar la OTA — (Q10, 2026-12-24)
- Ver la tarjeta de comparación con datos reales de Ahorramas — hace falta un móvil — (P3 y Q1, 2026-12-23)

- Ver las fotos de las recetas en un móvil con la migración `20261223000005` aplicada: carga, crédito, enlaces, sin conexión y TalkBack — hace falta un móvil; por eso `A1` sigue sin tachar — (A1, 2026-12-23)

## Recetas sin foto
65 de 170 recetas base tienen foto. Sin foto porque no se encontró en Wikimedia Commons una que correspondiera al plato (A1, 2026-12-23); la mayoría solo se buscaron en categorías y artículos, así que una búsqueda más a fondo puede encontrar más:

- Lentejas estofadas con verduras; Garbanzos salteados con espinacas; Alubias blancas con verduras; Ensalada de lentejas con atún; Garbanzos con bacalao y espinacas; Potaje de garbanzos y calabaza; Arroz con verduras de temporada; Arroz con atún y pimientos; Arroz con calamares; Fideuá sencilla de gambas y calamar; Lasaña de verduras; Pasta sin gluten con pollo y brócoli; Albóndigas en salsa de tomate; Lomo en salsa de cebolla; Pechuga de pavo con champiñones; Costillas al horno con boniato; Pollo al curry con arroz basmati; Merluza en salsa verde; Salmón al horno con verduras; Merluza con patata y judías verdes; Sardinas a la plancha con ensalada; Salmón con espárragos en papillote; Pescadilla al horno con tomate y patata; Revuelto de espárragos y jamón; Huevos al plato con tomate y chorizo; Tortilla de calabacín; Revuelto de gambas y ajos; Judías verdes con patata y jamón; Acelgas rehogadas con patata y huevo; Crema de zanahoria y naranja; Crema de calabacín con queso; Ensalada de quinoa con aguacate; Ensalada templada de queso de cabra; Ensalada de pollo con aguacate; Ensalada de cuscús con verduras; Perritos calientes; Huevos rotos con chistorra y pimientos; Pizza casera sencilla; Quesadillas de pollo y queso; Lomo con patatas fritas; Carrillera de cerdo estofada; Ternera a la plancha con pimientos; Muslos de pollo al horno con limón; Estofado de ternera con guisantes; Lomo con manzana y cebolla; Merluza rebozada con ensalada; Alcachofas salteadas con jamón; Verduras al horno; Calabacines rellenos de atún y queso; Ensalada de pasta con atún; Ensalada César con pollo; Ensalada mixta con huevo y atún; Ensalada de arroz con atún y maíz; Ensalada de remolacha con queso fresco y nueces; Revuelto de champiñones y ajo; Revuelto de calabacín con queso; Tortilla de atún y tomate; Tortilla de espinacas; Crema de guisantes con jamón; Patatas panaderas; Puré de patata; Ensalada verde; Ensalada de tomate; Verduras salteadas; Champiñones al ajillo; Macarrones con chorizo y tomate; Pasta sin gluten con atún y tomate; Espaguetis con gambas y ajo; Macarrones gratinados con jamón y queso; Tallarines con champiñones y nata; Espaguetis a la boloñesa; Pasta sin gluten con calabacín y queso crema; Lentejas con arroz; Garbanzos con tomate y pimiento; Alubias con chorizo; Lentejas con calabaza; Alubias estofadas con patata y zanahoria; Lentejas al curry con arroz; Arroz meloso de pollo y champiñones; Arroz con gambas y guisantes; Arroz con bacalao y pimiento; Risotto de champiñones; Arroz salteado con pavo y verduras; Arroz con sepia y guisantes; Merluza a la plancha con ajo y perejil; Salmón glaseado con soja y miel; Bacalao al horno con patata y pimiento; Lubina al horno con tomate y cebolla; Calamares en salsa de tomate; Pescadilla rebozada con limón; Sardinas al horno con patatas; Pollo a la cerveza; Lomo adobado al horno con patatas; Patatas con bacalao; Potaje de verduras con patata y judías; Sopa de verduras con fideos; Crema de verduras de la huerta; Crema de boniato y zanahoria con curry; Berenjenas al horno con tomate y mozzarella; Tostadas de aguacate y huevo; Gachas de avena con plátano; Yogur con plátano y nueces; Tortitas de avena y plátano; Huevos revueltos con jamón cocido; Leche con cacao y galletas.

## Catálogo
- `tomillo`, `pescadilla`, `pimiento_padron`, `sardinas`, `carrillera_cerdo`, `cordero_paletilla` y `masa_pizza` no tienen producto en Ahorramas — no aparecen en las secciones que se leen — (P3, 2026-12-23)
