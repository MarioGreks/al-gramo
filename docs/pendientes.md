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
- Añadir y quitar un desayuno en un móvil con la base real — hace falta aplicar antes la migración `20261223000001` y `seed/05_desayunos.sql` — (Q7, 2026-12-23)
- Leer un ticket real con Gemini, guardarlo desde un móvil y ver la pantalla de gasto — hace falta un ticket y un móvil — (Q4, Q5 y Q6, 2026-12-22)
- Subir Eroski a la base y ver la tarjeta de comparación con datos reales — en pausa por sus condiciones de uso (ver `decisiones.md`); si se aprueba, necesita la clave de servicio en un PC propio — (P3 y Q1, 2026-12-22)

## Catálogo
- `masa_pizza` y `pan_perrito` no tienen producto en Eroski — solo afectan a una receta cada uno — (P3, 2026-12-22)
