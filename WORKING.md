# WORKING.md

Lo que se hace **ahora mismo**. Tope ~60 líneas. Al fusionar un PR, su línea se borra; lo aplazado va a `docs/pendientes.md` y las decisiones a `docs/decisiones.md`.

Última actualización: 2026-12-24

## Ahora mismo
- Publicar la 1.10.0 (`Q2`, `Q3`, `A1`, `A2`, `A3`): todo fusionado. **No publicar la OTA antes de desplegar en Supabase**, en este orden:
  1. SQL Editor: `20261223000004_clasificacion_productos.sql` y `20261223000005_fotos_recetas.sql` (después, 65 recetas con `photo_url`).
  2. Funciones: `generar-receta` (`index.ts` y `validar.ts`) y `clasificar-productos`.
  3. Lanzar «Catálogos de supermercados» y mirar el «antes -> después» de `Q3`.
  4. OTA, APK, release `v1.10.0` y ficha del Archivo.

## Siguiente
- `Q10` y `P4`, por OTA. `P4` tiene que estar publicado antes de fusionar nada nativo.
- Etapa 7 (`Q9`, `Q11`, `Q12`, `Q13`, `O1` y `A4`): obliga a reinstalar; avisar antes.

## Bloqueado
- `Q1`: hecho y con datos de Ahorramas en la base. Se tacha cuando la comparación se vea en un móvil.
- `Q4`, `Q5` y `Q6`: hechos, con la migración `20261222000003` y la función ya desplegadas. Se tachan cuando un ticket real se lea, se guarde y salga en el gasto en un móvil.
- `Q2`, `Q3` y `A1`: hechos, sin desplegar. `Q2` se tacha cuando una receta de Gemini entre en el menú; `Q3`, con la medida de antes y después; `A1`, al ver las fotos en un móvil.

## Notas de traspaso
- La versión de la app es la de `app/app.json`; no hay `VERSION.txt`.
- 1.9.0 publicada el 2026-12-23 (`P3` y `Q1`: OTA y release `v1.9.0`). La OTA necesita `--environment preview`.
- La ficha del Archivo está en la 1.7.0; su guía en PDF aún no explica los tickets ni el gasto.
