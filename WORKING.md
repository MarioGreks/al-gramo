# WORKING.md

Lo que se hace **ahora mismo**. Tope ~60 líneas. Al fusionar un PR, su línea se borra; lo aplazado va a `docs/pendientes.md` y las decisiones a `docs/decisiones.md`.

Última actualización: 2026-12-26

## Ahora mismo
- Publicar la 1.12.0 desde `main` (`Q9`, `Q11`, `Q12`, `Q13`, `Q15`, `O1` y `A4`), en este orden: APK con EAS Build, release `v1.12.0` y, con la descarga comprobada, el aviso de `P4` en Supabase con `runtime_version` `"2"`. Todos los móviles de la familia tienen la 1.11.0 (2026-12-26).

## Siguiente
- `O1` se tacha cuando la APK se instale en los móviles de la familia; `P4`, al ver el aviso en uno de ellos.

## Bloqueado
- `P4`: publicado y apagado. Se tacha al ver el aviso en un móvil, cuando salga la APK que obliga a reinstalar.
- `Q2`: desplegado. Se tacha cuando una receta de Gemini entre en el menú.
- `Q3`: desplegado. Clasifica hasta 500 productos por súper y día; se tacha cuando el informe de «Catálogos de supermercados» muestre menos productos sin ingrediente (el 2026-12-24: Mercadona 2048, Ahorramas 2665) y se revise una muestra de `product_classifications`.

## Notas de traspaso
- La versión de la app es la de `app/app.json`; no hay `VERSION.txt`.
- 1.11.0 publicada el 2026-12-24 (`Q10`, `Q14` y `P4`: SQL en Supabase, OTA y release `v1.11.0`). Tickets, cambio de súper y fotos, probados por el usuario en su móvil. La OTA necesita `--environment preview`.
- La ficha del Archivo está en la 1.7.0; su guía en PDF aún no explica los tickets ni el gasto.
