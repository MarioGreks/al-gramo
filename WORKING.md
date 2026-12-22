# WORKING.md

Lo que se hace **ahora mismo**. Tope ~60 líneas. Al fusionar un PR, su línea se borra; lo aplazado va a `docs/pendientes.md` y las decisiones a `docs/decisiones.md`.

Última actualización: 2026-12-22

## Ahora mismo
- `Q4` (rama `feat/Q4-algoritmo-ticket`): la compra del ticket la saca un algoritmo propio; la IA solo pasa la foto a texto. Antes de la OTA hay que volver a desplegar `identificar-nevera`.

## Siguiente
- `Q7` Desayunos opcionales en fin de semana

## Bloqueado
- `P3`: el conector de Eroski está hecho, pero sus productos aún no están en la base. Eroski rechaza las IPs de GitHub, así que se sube desde un PC propio: poner `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` en un `.env` de la raíz (ignorado por git), ejecutar `npm run sync -- --super eroski` en `scrapers/` y programarlo a diario. Entonces se tacha `P3`.
- `Q1`: hecho, pero la tarjeta solo sale con dos súperes con productos. Se tacha cuando Eroski esté en la base (ver `P3`) y se vea en la lista.
- `Q4`, `Q5` y `Q6`: hechos, con la migración `20261222000003` y la función ya desplegadas. Se tachan cuando un ticket real se lea, se guarde y salga en el gasto en un móvil.

## Notas de traspaso
- La versión de la app es la de `app/app.json`; no hay `VERSION.txt`.
- 1.7.0 publicada el 2026-12-22 (OTA y release `v1.7.0`). La OTA necesita `--environment preview`.
- La ficha del Archivo sigue en una versión anterior a la 1.5.1: actualizarla con el OK del usuario.
