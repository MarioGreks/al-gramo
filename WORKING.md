# WORKING.md

Lo que se hace **ahora mismo**. Tope ~60 líneas. Al fusionar un PR, su línea se borra; lo aplazado va a `docs/pendientes.md` y las decisiones a `docs/decisiones.md`.

Última actualización: 2026-12-23

## Ahora mismo
- `Q7` Desayunos opcionales en fin de semana (`feat/Q7-desayunos`): PR listo, a la espera del OK. **Antes de la OTA** hay que ejecutar en Supabase `20261223000001_desayunos.sql` y, en otra consulta, `seed/05_desayunos.sql`.

## Siguiente
- `Q8` «Sobras» como plato sin ingredientes

## Bloqueado
- `P3`: **no subir Eroski todavía.** El conector está hecho, pero las [condiciones de uso](https://www.eroski.es/terminos-y-condiciones-de-uso/) (apartado 6) solo permiten el uso personal y prohíben crear productos o servicios con su información. Falta que el usuario decida (ver `docs/decisiones.md`).
- `Q1`: hecho, pero la tarjeta solo sale con dos súperes con productos. Se tacha cuando Eroski esté en la base (ver `P3`) y se vea en la lista.
- `Q4`, `Q5` y `Q6`: hechos, con la migración `20261222000003` y la función ya desplegadas. Se tachan cuando un ticket real se lea, se guarde y salga en el gasto en un móvil.

## Notas de traspaso
- La versión de la app es la de `app/app.json`; no hay `VERSION.txt`.
- 1.7.0 publicada el 2026-12-22 (OTA y release `v1.7.0`). La OTA necesita `--environment preview`.
- El algoritmo del ticket (`parseTicket`) salió por OTA el 2026-12-22 dentro de la 1.7.0, con la función ya desplegada. La APK del release es anterior: se pone al día sola.
- La ficha del Archivo está en la 1.7.0; su guía en PDF aún no explica los tickets ni el gasto.
