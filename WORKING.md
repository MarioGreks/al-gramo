# WORKING.md

Lo que se hace **ahora mismo**. Tope ~60 líneas. Al fusionar un PR, su línea se borra; lo aplazado va a `docs/pendientes.md` y las decisiones a `docs/decisiones.md`.

Última actualización: 2026-12-22

## Ahora mismo
- `Q1` Comparador del coste de la lista entre súpers, rama `feat/Q1-comparador`

## Siguiente
- `Q4` Leer el ticket de compra desde una foto

## Bloqueado
- `P3`: el conector de Eroski está hecho, pero sus productos aún no están en la base. Eroski rechaza las IPs de GitHub, así que se sube desde un PC propio: poner `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` en un `.env` de la raíz (ignorado por git), ejecutar `npm run sync -- --super eroski` en `scrapers/` y programarlo a diario. Entonces se tacha `P3`.

## Notas de traspaso
- La versión de la app es la de `app/app.json`; no hay `VERSION.txt`.
- 1.5.1 publicada el 2026-12-22 (OTA y release `v1.5.1`). Falta actualizar la ficha del Archivo.
