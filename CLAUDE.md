# Al Gramo: instrucciones para Claude

App móvil (Expo, Android) en `app/`, base de datos en `supabase/` y catálogo de precios en `scrapers/`. Las reglas de Expo están en [app/AGENTS.md](app/AGENTS.md).

## Cómo llegan los cambios al móvil

La app se actualiza sola con **EAS Update** (OTA). Reinstalar la APK es la excepción. Detalles en [docs/INSTALAR-APK.md](docs/INSTALAR-APK.md).

**Basta con una actualización OTA** (`npx eas-cli@latest update --channel preview --message "..."` desde `app/`):
- Cambios en `app/src` y `app/assets`: pantallas, textos, estilos, lógica, imágenes y fuentes internas.
- Cambios en Supabase (migraciones, funciones). No pasan por la app, pero hay que aplicarlos en el proyecto antes de publicar la OTA que los usa.

**Hace falta APK nueva** (EAS Build y release en GitHub):
- Añadir o quitar una dependencia con código nativo.
- Cambiar permisos o plugins en `app.json` / `app.config.ts`.
- Cambiar el icono de la app o la pantalla de carga.
- Actualizar Expo o React Native.
- Cambiar `version` en `app.json`.

**Versión:** `runtimeVersion` usa la política `appVersion`, así que cada `version` es una familia aparte: una APK 1.0.1 solo recibe las OTA de la 1.0.1. No subas `version` por costumbre ni por un cambio que puede ir por OTA, porque las APK instaladas dejan de recibir actualizaciones hasta que se reinstalan. Súbela solo cuando ya haya que hacer una APK nueva por otro motivo, y avisa antes al usuario de que tendrá que reinstalar.

## Publicar un cambio considerable

Cuando un cambio considerable (función nueva o cambio visible, no un retoque de una línea) sale por OTA o con APK nueva, hay que dejar las tres partes con la misma versión:

1. **App:** OTA en el canal `preview` (o APK nueva, según lo de arriba).
2. **GitHub:** push a `main`, revisando antes que no haya claves, `.env` ni datos personales.
3. **Archivo personal:** con la skill `subir-archivo`.
   - Si el cambio fue por OTA, la versión de la ficha se queda igual que la de `app.json`. Solo se actualiza la fecha y, si hace falta, la descripción o la guía.
   - Si hubo APK nueva, la ficha lleva la nueva versión y el enlace al release.

Para cambios pequeños, pregunta al usuario si quiere sincronizarlos.

## Antes de dar algo por terminado

- `app/`: `npx tsc --noEmit`, `npx expo lint`, `npx vitest run`.
- `supabase/`: `npm run check`. Cada migración nueva va también en la lista de [docs/CONFIGURAR-SUPABASE.md](docs/CONFIGURAR-SUPABASE.md).
