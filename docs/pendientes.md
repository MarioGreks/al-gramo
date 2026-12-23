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
- Ver la paleta nueva en un móvil, en claro y oscuro: interruptor apagado, lista con cosas compradas, iconos de categoría ocres juntos y el verde de la app junto al del icono — la versión web necesita `react-native-web`, que no está instalado — (A3, 2026-12-23)
- Pedir una receta a Gemini, revisarla, guardarla y ponerla en el menú desde un móvil — falta desplegar `generar-receta` y publicar la OTA — (Q2, 2026-12-23)
- TalkBack en el bloque «¿Qué te apetece?» de «Crear mi receta» — hace falta un móvil — (Q2, 2026-12-23)
- Clasificación con Gemini contra la base y el modelo reales: aplicar la migración `20261223000004`, desplegar `clasificar-productos`, mirar en el informe de la tarea diaria el «antes -> después» y revisar a mano una muestra de `product_classifications`; entonces tachar `Q3` — hace falta desplegar — (Q3, 2026-12-23)
- Ver la pestaña Casa reorganizada en un móvil: claro y oscuro, letra «Muy grande», con uno y con varios hogares, y TalkBack en interruptores y encabezados — la versión web necesita `react-native-web`, que no está instalado — (A2, 2026-12-23)
- Añadir y quitar un desayuno, y poner «Sobras» en un hueco, en un móvil con la base real — hace falta un móvil — (Q7 y Q8, 2026-12-23)
- Leer un ticket real con Gemini, guardarlo desde un móvil y ver la pantalla de gasto — hace falta un ticket y un móvil — (Q4, Q5 y Q6, 2026-12-22)
- Ver la tarjeta de comparación con datos reales de Ahorramas — hace falta un móvil — (P3 y Q1, 2026-12-23)

## Catálogo
- `tomillo`, `pescadilla`, `pimiento_padron`, `sardinas`, `carrillera_cerdo`, `cordero_paletilla` y `masa_pizza` no tienen producto en Ahorramas — no aparecen en las secciones que se leen — (P3, 2026-12-23)
