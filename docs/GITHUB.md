# Configurar GitHub: catálogos de supermercados

El workflow `.github/workflows/catalogos.yml` actualiza cada día (04:00 UTC) el catálogo de
productos en Supabase. Además mantiene activo el proyecto gratuito de Supabase, que se pausa
tras una semana sin actividad.

## Secretos y variables

En el repositorio de GitHub: **Settings → Secrets and variables → Actions**.

### Secretos (pestaña *Secrets* → *New repository secret*)

| Nombre | Valor |
| --- | --- |
| `SUPABASE_URL` | Dirección del proyecto de Supabase (Project Settings → API → Project URL). |
| `SUPABASE_SERVICE_ROLE_KEY` | Clave `service_role` (Project Settings → API). |

La clave `service_role` salta todas las reglas de seguridad de la base de datos:
guárdala solo como secreto de GitHub. No la pongas en `app/.env`, en el código ni en ningún
archivo del repositorio.

Si falta alguno de los dos, el workflow no falla: avisa con una advertencia y no sincroniza nada.

### Variable (pestaña *Variables* → *New repository variable*)

| Nombre | Valor |
| --- | --- |
| `MERCADONA_WAREHOUSE` | Código del almacén de Mercadona cuyo catálogo se descarga (por ejemplo `mad1`). Es opcional: si no existe, se usa `mad1`. |

## Lanzarlo a mano

1. Entra en la pestaña **Actions** del repositorio.
2. Elige **Catálogos de supermercados** en la lista de la izquierda.
3. Pulsa **Run workflow**, selecciona la rama y confirma con **Run workflow**.
4. Abre la ejecución para ver el registro. Si todo va bien, termina en verde tras sincronizar
   Mercadona.

En repositorios sin actividad, GitHub desactiva las tareas programadas pasados 60 días: si
ocurre, vuelve a activar el workflow desde la pestaña Actions.
