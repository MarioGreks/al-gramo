# WORKING.md

Lo que se hace **ahora mismo**. Tope ~60 líneas. Al fusionar un PR, su línea se borra; lo aplazado va a `docs/pendientes.md` y las decisiones a `docs/decisiones.md`.

Última actualización: 2026-12-22

## Ahora mismo
- Nada en curso

## Siguiente
- `P3` Conector de un segundo súper

## Bloqueado
- Nada

## Notas de traspaso
- La versión de la app es la de `app/app.json`; no hay `VERSION.txt`.
- **La 1.5.1 está en `main` sin publicar.** Orden obligatorio, a mano:
  1. SQL Editor: `20261222000001_pasos_atomicos.sql` y `20261222000002_limite_ia.sql`.
  2. Volver a desplegar la función `identificar-nevera`.
  3. OTA en `preview` (sin el paso 1 no se puede tachar, cocinar ni añadir platos).
