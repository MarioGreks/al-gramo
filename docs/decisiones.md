# Decisiones

Lo más reciente arriba. Cada dependencia nueva se anota aquí. Las decisiones de producto y arquitectura iniciales están en [DISENO.md](DISENO.md).

## 2026-12-05: entrar con Google (P2)

| Decisión | Elegida | Motivo |
|---|---|---|
| Flujo | OAuth en el navegador con `expo-linking` y `algramo://auth-callback` | Sin dependencia nativa: llega por OTA y no cambia `runtimeVersion`. |
| Cuenta ya existente | Se entra en ella y se une con los códigos de los hogares anónimos | No hace falta migración y no se pierde ningún hogar. |

## 2026-12-05: sistema de trabajo con Claude

| Decisión | Elegida | Motivo |
|---|---|---|
| Protocolo | `CLAUDE.md` + `WORKING.md` + roadmap con IDs + `pendientes.md` | Contexto en archivos pequeños; una tarea por sesión. |
| Cambios | Rama y PR en lugar de push directo a `main` | El PR en borrador marca la tarea en curso. |
| Versiones | `version` de `app/app.json`, sin `VERSION.txt` | Ya funciona y no hay que duplicarla. |
| Modelos | Sonnet para trabajar; Opus para diseñar, revisar o redactar | Coste. |
| Audit | `/ponytail audit` antes de cada push, sin bloquear | Pillar fallos con la rama en contexto. |

## Anteriores

| Decisión | Elegida | Motivo |
|---|---|---|
| Actualizaciones | `runtimeVersion` fijo, no `policy: appVersion` | Las actualizaciones OTA tienen que llegar sin reinstalar. |
| Recetas propias | Se escalan con ración normal 1,3 | Es intencionado, no un fallo. |
