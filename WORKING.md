# WORKING.md

Lo que se hace **ahora mismo**. Tope ~60 líneas. Al fusionar un PR, su línea se borra; lo aplazado va a `docs/pendientes.md` y las decisiones a `docs/decisiones.md`.

Última actualización: 2026-12-26

## Ahora mismo
- `Q9`, `Q11`, `Q12`, `Q13`, `O1` y `A4`: PR #50, #51, #52 y #53, cada uno sobre el anterior; se fusionan en ese orden. Probados por el usuario en su móvil con la APK de prueba (2026-12-26): todo bien.
- «Leer un ticket» pasa a la cabecera de Lista: rama `feat/Q9-ticket-cabecera`, sobre la del #53; se fusiona la última. No estaba en la APK de prueba.
- No fusionar hasta publicar la APK para todos: cambian `runtimeVersion` a `"2"` y las APK actuales dejarían de recibir OTA.

## Siguiente
- APK para todos: versión 1.12.0, fusionar, compilar, release y, al final, activar el aviso de `P4`. Antes, confirmar que todos los móviles de la familia están en la 1.11.0, que es la que trae el aviso.
- `Q15` está en `main` sin publicar: sale con esa APK.
- `O1` se tacha cuando la APK se instale en los móviles de la familia.

## Bloqueado
- `P4`: publicado y apagado. Se tacha al ver el aviso en un móvil, cuando salga la APK que obliga a reinstalar.
- `Q2`: desplegado. Se tacha cuando una receta de Gemini entre en el menú.
- `Q3`: desplegado. Clasifica hasta 500 productos por súper y día; se tacha cuando el informe de «Catálogos de supermercados» muestre menos productos sin ingrediente (el 2026-12-24: Mercadona 2048, Ahorramas 2665) y se revise una muestra de `product_classifications`.

## Notas de traspaso
- La versión de la app es la de `app/app.json`; no hay `VERSION.txt`.
- 1.11.0 publicada el 2026-12-24 (`Q10`, `Q14` y `P4`: SQL en Supabase, OTA y release `v1.11.0`). Tickets, cambio de súper y fotos, probados por el usuario en su móvil. La OTA necesita `--environment preview`.
- La ficha del Archivo está en la 1.7.0; su guía en PDF aún no explica los tickets ni el gasto.
