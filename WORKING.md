# WORKING.md

Lo que se hace **ahora mismo**. Tope ~60 líneas. Al fusionar un PR, su línea se borra; lo aplazado va a `docs/pendientes.md` y las decisiones a `docs/decisiones.md`.

Última actualización: 2026-12-23

## Ahora mismo
- `P3` Ahorramas (`feat/P3-ahorramas`, PR 31)

## Siguiente
- `Q2` Recetas generadas con Gemini

## Bloqueado
- `P3` y `Q1`: falta publicar la OTA y que el usuario suba Ahorramas desde su PC (necesita su `.env`).
- `Q4`, `Q5` y `Q6`: hechos, con la migración `20261222000003` y la función ya desplegadas. Se tachan cuando un ticket real se lea, se guarde y salga en el gasto en un móvil.

## Notas de traspaso
- La versión de la app es la de `app/app.json`; no hay `VERSION.txt`.
- 1.8.0 publicada el 2026-12-23 (`Q7` y `Q8`: SQL aplicado en Supabase, OTA y release `v1.8.0`). La OTA necesita `--environment preview`.
- La ficha del Archivo está en la 1.7.0; su guía en PDF aún no explica los tickets ni el gasto.
