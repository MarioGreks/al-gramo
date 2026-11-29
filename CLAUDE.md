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

**Versión (requisito del usuario: las actualizaciones tienen que llegar solas, sin reinstalar):**
- `version` en `app.json` es la versión visible (1.1.0, 1.2.0…). Súbela libremente en cada cambio considerable: no afecta a las OTA.
- `runtimeVersion` es un valor **fijo** (ahora `"1.0.1"`), no una política. Las APK instaladas solo reciben OTA con ese mismo valor. **No lo cambies** salvo que el cambio necesite APK nueva (lista de arriba); en ese caso avisa al usuario **antes**, porque quien tenga la app tendrá que instalar la APK una vez.
- Nunca vuelvas a `"policy": "appVersion"`: ataría las OTA al número de versión.

## Publicar un cambio considerable

Cuando un cambio considerable (función nueva o cambio visible, no un retoque de una línea) sale por OTA o con APK nueva, hay que dejar las tres partes con la misma versión:

1. **App:** sube `version`, publica la OTA en `preview` y compila una APK con EAS Build (`--profile preview`) para el release `vX.Y.Z` de GitHub (archivo `Al-Gramo.apk`), así quien descarga la app tiene ya lo último. La APK no obliga a reinstalar a nadie mientras `runtimeVersion` no cambie.
2. **GitHub:** push a `main`, revisando antes que no haya claves, `.env` ni datos personales.
3. **Archivo personal:** con la skill `subir-archivo`.
   - La ficha lleva la misma `version` que `app.json` y el botón de descarga apunta al release nuevo.

Para cambios pequeños, pregunta al usuario si quiere sincronizarlos.

## Antes de dar algo por terminado

- `app/`: `npx tsc --noEmit`, `npx expo lint`, `npx vitest run`.
- `supabase/`: `npm run check`. Cada migración nueva va también en la lista de [docs/CONFIGURAR-SUPABASE.md](docs/CONFIGURAR-SUPABASE.md).
