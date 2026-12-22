# Al Gramo: instrucciones para Claude

App móvil (Expo, Android) en `app/`, base de datos en `supabase/` y catálogo de precios en `scrapers/`. Las reglas de Expo están en [app/AGENTS.md](app/AGENTS.md).

Repo: https://github.com/MarioGreks/al-gramo (un solo desarrollador).
Idioma de trabajo: español (documentación, commits, PR y respuestas). Identificadores de código: inglés.

## Qué estamos construyendo

App Android para hogares: menú semanal, lista de la compra calculada al gramo con productos reales de supermercados españoles y control de la nevera para no tirar comida. Diseño completo en [docs/DISENO.md](docs/DISENO.md).

## Protocolo de trabajo

**Al empezar:** `git pull` (si hay cambios sin commitear, avisar antes), leer `WORKING.md` y ver el roadmap de `main` con `scripts\ver_roadmap.ps1 -Texto`. `/grill-me` solo si hay dudas reales; si no, decirlo en una línea.

**Durante:**
- Una sesión = una tarea del roadmap = una rama (`feat/<ID>-tema`, `fix/…`, `docs/…`) = un PR. Nunca commits en `main` ni `push --force`.
- Al empezar una tarea: push de la rama, PR en borrador `[<ID>] Título` y línea en `WORKING.md`.
- Commits pequeños (uno por idea). Ponytail activo; un atajo con límite conocido lleva `shortcut: <límite>, <cuándo mejorarlo>`.

**Antes de pushear:** comprobaciones en verde, `/ponytail audit` (lo no corregido va a `docs/pendientes.md`; no bloquea), revisar que no haya secretos ni datos personales, tachar la tarea en `docs/roadmap.md` si termina y poner `WORKING.md` al día.

**Al terminar:** PR listo con la plantilla. Fusionar **solo con OK explícito**; después borrar la línea de `WORKING.md` y proponer sesión nueva.

**Roadmap:** `docs/roadmap.md` de `main` es la única verdad. Letras de ID: `O` optimización, `P` producción, `Q` calidad de vida, `A` estética; no se reutilizan ni se renumeran. Elegir la primera pendiente respetando «Depende de». En una rama de trabajo solo se tacha; añadir o reordenar va en un PR `docs/roadmap-…`. Si el usuario pide verlo, pasar la salida de `scripts\ver_roadmap.ps1 -Fragmento` tal cual a `show_widget`.

**Modelos:** Sonnet para trabajar; Opus para diseñar algo grande, revisar o redactar (si la sesión está en Opus y hay que cambiar código, `orquestar-sonnet`). Pocos subagentes.

## Archivos de contexto

| Archivo | Para qué | Cuándo se lee |
|---|---|---|
| `WORKING.md` | qué se hace ahora (tope ~60 líneas) | al empezar y al terminar |
| `docs/roadmap.md` | tareas con ID | al empezar y al elegir tarea |
| `docs/decisiones.md` | decisiones con motivo | al dudar de algo ya decidido |
| `docs/pendientes.md` | aplazado del audit y «sin probar» | al tocar esa zona |

## Ejecutar

```powershell
cd app; npx expo start
```

## Cómo llegan los cambios al móvil

La app se actualiza sola con **EAS Update** (OTA). Reinstalar la APK es la excepción. Detalles en [docs/INSTALAR-APK.md](docs/INSTALAR-APK.md).

**Basta con una actualización OTA** (`npx eas-cli@latest update --channel preview --environment preview --message "..."` desde `app/`):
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
2. **GitHub:** el cambio de `version` va en el PR, revisando antes que no haya claves, `.env` ni datos personales. La OTA, la APK y el release se hacen desde `main` después de fusionar.
3. **Archivo personal:** con la skill `subir-archivo`.
   - La ficha lleva la misma `version` que `app.json` y el botón de descarga apunta al release nuevo.

Para cambios pequeños, pregunta al usuario si quiere sincronizarlos.

## Antes de dar algo por terminado

- `app/`: `npx tsc --noEmit`, `npx expo lint`, `npx vitest run`.
- `scrapers/`: `npm run typecheck`, `npm test`.
- `supabase/`: `npm run check`. Cada migración nueva va también en la lista de [docs/CONFIGURAR-SUPABASE.md](docs/CONFIGURAR-SUPABASE.md).
