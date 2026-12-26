# WORKING.md

Lo que se hace **ahora mismo**. Tope ~60 líneas. Al fusionar un PR, su línea se borra; lo aplazado va a `docs/pendientes.md` y las decisiones a `docs/decisiones.md`.

Última actualización: 2026-12-26

## Ahora mismo
- `A4`, rama `feat/A4-icono-carga` (sale de la de `Q13`; se fusiona después): icono y pantalla de carga nuevos. Falta verlos en un móvil con la próxima APK de prueba.
- `Q13`, rama `feat/Q13-accesos-icono` (sale de la de los widgets; se fusiona después): programados los cuatro accesos. Falta probarlos en un móvil con la próxima APK de prueba.
- `Q11` y `Q12`, rama `feat/Q11-Q12-widgets` (sale de la de `Q9`; se fusiona después): programados. Falta verlos en un móvil con la próxima APK de prueba.
- `Q9`, rama `feat/Q9-ticket-en-el-movil`: lector del móvil conectado, con Gemini solo si se pide. Medido en un móvil: nada va a Google. Varios tickets reales leídos bien en su mayoría; corregido el que numera las líneas, falta repetirlo con la próxima APK de prueba. No fusionar antes: cambia `runtimeVersion` a `"2"` y dejaría sin OTA a las APK actuales.

## Siguiente
- `Q15` está en `main` sin publicar: sale con la APK nueva.
- `Q9` es lo principal de la próxima versión con APK: leer el ticket con el algoritmo propio y evitar Gemini en lo posible.
- Etapa 7 (`Q9`, `Q11`, `Q12`, `Q13`, `O1` y `A4`): obliga a reinstalar; avisar antes. `P4` ya está publicado; dejar unos días para que llegue a todos los móviles antes de cambiar `runtimeVersion`.

## Bloqueado
- `P4`: publicado y apagado. Se tacha al ver el aviso en un móvil, cuando salga la APK que obliga a reinstalar.
- `Q2`: desplegado. Se tacha cuando una receta de Gemini entre en el menú.
- `Q3`: desplegado. Clasifica hasta 500 productos por súper y día; se tacha cuando el informe de «Catálogos de supermercados» muestre menos productos sin ingrediente (el 2026-12-24: Mercadona 2048, Ahorramas 2665) y se revise una muestra de `product_classifications`.

## Notas de traspaso
- La versión de la app es la de `app/app.json`; no hay `VERSION.txt`.
- 1.11.0 publicada el 2026-12-24 (`Q10`, `Q14` y `P4`: SQL en Supabase, OTA y release `v1.11.0`). Tickets, cambio de súper y fotos, probados por el usuario en su móvil. La OTA necesita `--environment preview`.
- La ficha del Archivo está en la 1.7.0; su guía en PDF aún no explica los tickets ni el gasto.
