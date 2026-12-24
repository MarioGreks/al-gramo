# WORKING.md

Lo que se hace **ahora mismo**. Tope ~60 líneas. Al fusionar un PR, su línea se borra; lo aplazado va a `docs/pendientes.md` y las decisiones a `docs/decisiones.md`.

Última actualización: 2026-12-24

## Ahora mismo
- Publicar la 1.11.0 (`Q10`, `Q14` y `P4`): todo fusionado y las migraciones `20261224000001` y `20261224000002` ya aplicadas en Supabase (2026-12-24). Falta, desde `main`: OTA, APK, release `v1.11.0` y ficha del Archivo.

## Siguiente
- Etapa 7 (`Q9`, `Q11`, `Q12`, `Q13`, `O1` y `A4`): obliga a reinstalar; avisar antes. No fusionar nada nativo hasta que `P4` esté publicado por OTA.

## Bloqueado
- `Q1`: hecho y con datos de Ahorramas en la base. Se tacha cuando la comparación se vea en un móvil.
- `Q4`, `Q5` y `Q6`: hechos, con la migración `20261222000003` y la función ya desplegadas. Se tachan cuando un ticket real se lea, se guarde y salga en el gasto en un móvil.
- `Q10`, `Q14` y `P4`: hechos, sin publicar (basta la OTA). `Q10` se tacha al ver en un móvil las líneas de un ticket guardado; `Q14`, al cambiar de súper; `P4`, al ver el aviso activado.
- `Q2` y `A1`: desplegados en la 1.10.0. `Q2` se tacha cuando una receta de Gemini entre en el menú; `A1`, al ver las fotos en un móvil.
- `Q3`: desplegado. Clasifica hasta 500 productos por súper y día; se tacha cuando el informe de «Catálogos de supermercados» muestre menos productos sin ingrediente (el 2026-12-24: Mercadona 2048, Ahorramas 2665) y se revise una muestra de `product_classifications`.

## Notas de traspaso
- La versión de la app es la de `app/app.json`; no hay `VERSION.txt`.
- 1.10.0 publicada el 2026-12-24 (`Q2`, `Q3`, `A1`, `A2` y `A3`: SQL y funciones en Supabase, OTA y release `v1.10.0`). La OTA necesita `--environment preview`.
- La ficha del Archivo está en la 1.7.0; su guía en PDF aún no explica los tickets ni el gasto.
