# Pendientes

Lo aplazado del `/ponytail audit` y lo que quedó **sin probar**, por zona. Se lee al tocar esa zona.
Formato: `- <qué> — por qué se aplaza — (PR #<n>, fecha)`. Al arreglarlo, se borra la línea en el mismo PR.

## Lista y menú
- Cambiar o cocinar una comida de esta semana no recalcula sola la lista ya hecha de la semana siguiente; se arregla al rehacerla — caso poco frecuente — (PR #11, 2026-12-22)
- El total estimado de la pantalla de menú no reserva lo que gastarán las semanas anteriores, así que puede quedar por debajo de la lista real — es una estimación — (PR #11, 2026-12-22)

## Supabase
- La política de `meal_attendance` no comprueba que la persona sea del mismo hogar que el menú — hace falta conocer el id de una persona ajena — (PR #9, 2026-12-22)
- El tope de IA por usuario se salta creando cuentas anónimas; el tope total protege la cuota, pero se puede agotar para todos — (PR #9, 2026-12-22)

## Sin probar
- En un móvil: avisos de alergias, tachar, cocinar y añadir plato con las funciones nuevas — publicado en la 1.5.1, falta probarlo a mano — (PR #10, #11 y #12, 2026-12-22)
- `identificar-nevera` con el límite diario, desplegada — (PR #9, 2026-12-22)
