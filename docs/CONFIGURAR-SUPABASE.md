# Configurar Supabase

Al Gramo guarda los hogares, las personas y el resto de datos en Supabase. El plan gratuito
es suficiente. Estos pasos son para quien clone el repositorio.

## 1. Crear el proyecto

1. Crea una cuenta en [supabase.com](https://supabase.com) y pulsa **New project**.
2. Elige un nombre, una contraseña de base de datos (guárdala en un gestor de contraseñas) y
   una región cercana (por ejemplo, la de Europa).

## 2. Crear las tablas y cargar los datos

En el proyecto, abre **SQL Editor** y ejecuta, en este orden, el contenido de estos archivos
(pega cada uno en una consulta nueva y pulsa **Run**):

1. `supabase/migrations/20261127000001_esquema_inicial.sql`
2. `supabase/migrations/20261128000001_ajuste_despensa.sql`
3. `supabase/migrations/20261128000002_preferencias_menu.sql`
4. `supabase/migrations/20261128000003_icono_persona.sql`
5. `supabase/migrations/20261130000001_salir_hogar.sql`
6. `supabase/migrations/20261201000001_recetas_propias.sql`
7. `supabase/migrations/20261202000001_rehacer_lista.sql`
8. `supabase/migrations/20261203000001_valoraciones_guarniciones.sql`
9. `supabase/migrations/20261204000001_rehacer_menu.sql`
10. `supabase/migrations/20261205000001_reescalado_recetas.sql`
11. `supabase/seed/01_ingredientes.sql`
12. `supabase/seed/02_recetas.sql`
13. `supabase/seed/03_recetas_1_3.sql`
14. `supabase/seed/04_recetas_1_4.sql`

Cuando se añada una migración nueva a `supabase/migrations/`, basta con ejecutar solo esa en
el SQL Editor (en orden de fecha si hay varias pendientes).

## 3. Activar las cuentas anónimas

La app no pide correo ni contraseña: al abrirla por primera vez crea una cuenta invisible.

1. Ve a **Authentication** > **Sign In / Providers** (en algunas versiones, **Settings**).
2. Activa **Allow anonymous sign-ins**.

Como los datos pertenecen al hogar y no a la persona, si alguien reinstala la app solo tiene
que volver a unirse con el QR o el código de invitación.

## Entrar con Google

Sirve para recuperar los hogares al cambiar de móvil. No necesita APK nueva.

1. En [Google Cloud Console](https://console.cloud.google.com), crea un proyecto y configura la
   **pantalla de consentimiento OAuth** (tipo externo). Publícala, o añade como usuarios de
   prueba los correos que vayan a entrar.
2. En **Credenciales** > **Crear ID de cliente de OAuth**, elige **Aplicación web** (no Android).
   En **URI de redireccionamiento autorizados** pon
   `https://<id-de-tu-proyecto>.supabase.co/auth/v1/callback`.
3. En Supabase, **Authentication** > **Sign In / Providers** > **Google**: actívalo y pega el
   ID de cliente y el secreto. El secreto no va nunca en el repositorio ni en `app/.env`.
4. En esos mismos ajustes, activa **Allow manual linking**.
5. En **Authentication** > **URL Configuration** > **Redirect URLs**, añade
   `algramo://auth-callback`.

## 4. Copiar las claves a la app

1. En **Project Settings** > **API** copia el **Project URL** y la clave pública
   (**anon** o **publishable**). No uses nunca la clave `service_role` en la app.
2. Crea el archivo `app/.env` (no se sube al repositorio) con:

   ```
   EXPO_PUBLIC_SUPABASE_URL=https://tu-proyecto.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=tu-clave-publica
   ```

   Si ya existe `app/.env`, añade estas dos líneas al final.

## 5. Arrancar

Reinicia el servidor para que lea las variables nuevas:

```bash
cd app
npx expo start
```

Si algo falta, la app muestra la pantalla «Falta configurar Supabase». Si no consigue
conectar, muestra un botón **Reintentar**.
