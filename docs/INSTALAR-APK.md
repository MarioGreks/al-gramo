# Instalar Al Gramo en Android (APK) y publicar actualizaciones

Al Gramo se compila en la nube con EAS Build (plan gratuito de Expo) y se actualiza con
EAS Update sin pasar por ninguna tienda de aplicaciones.

## Preparación (una sola vez)

1. Crea una cuenta gratuita en [expo.dev](https://expo.dev) e inicia sesión desde la terminal:
   `npx eas-cli@latest login`.
2. Desde la carpeta `app`, enlaza el proyecto con tu cuenta: `npx eas-cli@latest init`.
   Te dará un identificador de proyecto.
3. Escribe en `app/.env` (no se sube a git) estas variables, además de las de Supabase:

   ```
   EXPO_OWNER=<tu-usuario-o-organización-de-expo>
   EAS_PROJECT_ID=<identificador-del-proyecto>
   ```

   `app/app.config.ts` las lee para rellenar `owner`, `extra.eas.projectId` y la URL de
   actualizaciones. Estos datos no van en `app.json` ni en `eas.json` para que el repositorio
   siga siendo genérico.
4. `app/.easignore` hace que EAS Build suba también `app/.env` (normalmente git lo ignora y
   la compilación en la nube se quedaría sin esos valores). Ahí solo deben ir datos públicos:
   nunca pongas claves secretas como la `service_role` de Supabase.

## Generar la APK

```bash
cd app
npx eas-cli@latest build -p android --profile preview
```

La primera vez, EAS pregunta si genera un keystore: acepta. Lo crea y lo guarda en sus
servidores; no lo tienes que gestionar tú ni guardarlo en el repositorio.

Cuando termina (unos 10-20 minutos, con cola en el plan gratuito) la terminal muestra un
enlace y un código QR. También puedes descargar la APK desde la página del proyecto en
expo.dev, sección **Builds**.

Perfiles disponibles en `app/eas.json`:

| Perfil | Para qué sirve | Canal de actualizaciones |
| --- | --- | --- |
| `preview` | APK para probar y repartir entre tu gente | `preview` |
| `production` | APK definitiva, sube sola el número de versión | `production` |
| `development` | Cliente de desarrollo (para programar con módulos nativos) | `development` |

## Instalarla en otro móvil Android

1. Pasa el archivo `.apk` al móvil (enlace de descarga de EAS, mensajería, cable...).
2. Ábrelo. Android pedirá permitir **instalar apps desconocidas** para la aplicación desde la
   que lo abres (Chrome, Archivos...): actívalo en el aviso y vuelve atrás.
3. Pulsa **Instalar**. Si Play Protect avisa de que la app no es conocida, elige
   *Instalar de todos modos*: es normal en apps que no vienen de la tienda.
4. Al abrir la app por primera vez acepta el permiso de notificaciones si quieres el
   recordatorio del domingo (se puede cambiar en la pestaña Casa).

## Publicar una actualización

```bash
cd app
npx eas-cli@latest update --channel preview --environment preview --message "Qué cambia en esta versión"
```

Las APK instaladas con el perfil `preview` leen el canal `preview`. Cada vez que se abre o se
vuelve a la app (como mucho cada 30 minutos) se busca una actualización; si hay una, se descarga
en segundo plano, Pucherito avisa y se aplica la próxima vez que se abra la app.

Para la APK del perfil `production`, usa `--channel production`.

### Qué necesita APK nueva y qué no

- **Solo actualización** (JavaScript): cambios en pantallas, textos, estilos, lógica,
  imágenes y fuentes dentro de `app/src` o `app/assets`.
- **APK nueva**: instalar o quitar una dependencia con código nativo, cambiar los plugins o
  permisos de `app.json`, cambiar el icono o la pantalla de carga, actualizar la versión de
  Expo o de React Native.

### Número de versión y `runtimeVersion`

En `app.json` hay dos campos distintos:

- `version` (1.1.0, 1.2.0…): la versión que ve la gente. Se puede subir cuando se quiera y
  **no corta las actualizaciones automáticas**.
- `runtimeVersion` (fijo, ahora `"1.0.1"`): la "base nativa". Una actualización solo llega a
  las APK con el mismo `runtimeVersion`. **Solo se cambia** cuando hay un cambio que necesita APK
  nueva (lista de arriba); entonces se compila la APK y quien tenga la anterior debe instalarla
  una vez.

## Cuando hace falta instalar una APK nueva

Al cambiar `runtimeVersion`, las APK antiguas dejan de recibir actualizaciones. La app puede
avisarlas, siempre en este orden:

1. **Antes** de cambiar `runtimeVersion`, aplica la migración `20261224000002_aviso_version.sql`
   y publica por OTA una versión de la app que ya lleve el aviso. Deja tiempo para que los
   móviles la reciban (hay que abrir la app, y volver a abrirla después).
2. Cambia `runtimeVersion` y compila la APK con `--profile preview`, con la misma firma (el
   keystore que guarda EAS): si cambia, Android no deja instalarla encima.
3. Sube la APK al release de GitHub como `Al-Gramo.apk` y comprueba que se descarga.
4. Solo entonces activa el aviso en el **SQL Editor**, con el `runtimeVersion` de la APK nueva
   (escrito igual que en `app.json`; si no coincide, la APK nueva también avisará):

   ```sql
   insert into app_release (runtime_version, version, url)
   values ('1.0.2', '2.0.0',
     'https://github.com/MarioGreks/al-gramo/releases/download/v2.0.0/Al-Gramo.apk');
   ```

   Para apagarlo: `delete from app_release where id;`. Hazlo también antes de probar la siguiente
   APK que cambie `runtimeVersion`: solo cabe una fila y, con la vieja puesta, la APK nueva
   ofrecería instalar la anterior.

## Límites del plan gratuito

- 15 compilaciones de Android al mes (las de iOS no se usan aquí).
- 1.000 usuarios activos de actualizaciones al mes.
- Las compilaciones esperan cola y pueden tardar más que en un plan de pago.

Las cifras pueden cambiar: consulta los precios vigentes en expo.dev/pricing.

## Qué no funciona en Expo Go

Expo Go no usa EAS Update (la app comprueba `Updates.isEnabled` y no hace nada). Las
notificaciones locales del recordatorio pueden estar limitadas en Expo Go; si fallan, la app
sigue funcionando y el interruptor queda desactivado. Pruébalas siempre con la APK.
