# Edge Functions de Al Gramo

## `identificar-nevera`

Recibe una foto (JPEG en base64) y la lista de ingredientes del catálogo, se la manda a Gemini
(Google AI Studio) y devuelve `{ items: [{ slug, amount, confidence }] }`. La clave de Gemini
vive como secreto en Supabase y nunca llega a la app.

- Solo acepta `POST` de usuarios con sesión (se deja `verify_jwt` activado, que es lo normal, y
  además la función comprueba el usuario).
- Rechaza imágenes de más de ~1,5 MB en base64.
- Códigos: `400` entrada no válida, `401` sin sesión, `429` cuota de Gemini agotada, `502` fallo de Gemini.
- No registra la imagen en los logs.

### Secretos

| Secreto | Obligatorio | Valor |
|---|---|---|
| `GEMINI_API_KEY` | Sí | Clave de Google AI Studio. |
| `GEMINI_MODEL` | No | Modelo de Gemini. Por defecto `gemini-3.1-flash-lite` (Flash-Lite estable, el más ligero y con más margen gratuito). Si Google lo retira, pon aquí el nombre vigente de la lista https://ai.google.dev/gemini-api/docs/models |

`SUPABASE_URL` y `SUPABASE_ANON_KEY` los pone Supabase automáticamente.

### Crear la clave gratuita

1. Entra en https://aistudio.google.com con una cuenta de Google.
2. Pulsa **Get API key** y crea una clave en un proyecto nuevo (plan gratuito, sin tarjeta).
3. Cópiala; se guarda en Supabase como secreto (siguiente apartado).

Aviso: en el plan gratuito Google puede usar el contenido enviado (las fotos) para mejorar sus productos.
La app lo avisa la primera vez que se hace una foto.

### Desplegar sin instalar nada (Dashboard)

1. En el panel de Supabase abre **Edge Functions** y pulsa **Deploy a new function** → **Via Editor**.
2. Nombre: `identificar-nevera`.
3. Borra el código de ejemplo y pega todo el contenido de `identificar-nevera/index.ts`. Pulsa **Deploy**.
4. En **Edge Functions → Secrets** añade `GEMINI_API_KEY` con tu clave (y, si quieres, `GEMINI_MODEL`).

### Desplegar con la CLI (opcional)

```bash
supabase functions deploy identificar-nevera --project-ref <ref-del-proyecto>
supabase secrets set GEMINI_API_KEY=<tu-clave> --project-ref <ref-del-proyecto>
```

La guía paso a paso para el usuario final está en [`../../docs/FOTO-NEVERA.md`](../../docs/FOTO-NEVERA.md).
