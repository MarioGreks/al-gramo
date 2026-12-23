# Edge Functions de Al Gramo

## `generar-receta`

Recibe `{ householdId, request, servings }` y devuelve `{ recipe }` (nombre, tipo, minutos, comidas,
ingredientes del catálogo con su cantidad y pasos) para revisarla en la app. No guarda nada.

- Lee el catálogo y las alergias del hogar en la base, con la sesión del usuario (RLS). A Gemini van el
  texto pedido (sin los nombres de las personas del hogar), las raciones, los alérgenos a evitar y los
  ingredientes permitidos.
- `validar.ts` rechaza la propuesta entera si usa algo fuera del catálogo o con un alérgeno del hogar,
  si lo nombra en el título o los pasos, o si las cantidades no tienen sentido (`422`).
- Usa los secretos `GEMINI_API_KEY` y `GEMINI_MODEL` y el mismo límite diario (`use_ai_quota`) que
  `identificar-nevera`. No necesita migración.
- Desplegar (son dos archivos, `index.ts` y `validar.ts`):

```bash
supabase functions deploy generar-receta --project-ref <ref-del-proyecto>
```

Con el editor del Dashboard hay que crear los dos archivos dentro de la función.

## `clasificar-productos`

La llama la tarea diaria de catálogos con los productos que las reglas no asocian a ningún ingrediente
(hasta 50 por petición) y devuelve lo que dice Gemini, `{ items: [{ n, slug, confidence }] }`. La
validación y el guardado están en `scrapers/src/classify.ts`. Usa los mismos secretos que
`identificar-nevera` y no gasta el límite diario de la app, pero sí la cuota de Gemini (unas 20
peticiones al día).

- Solo admite la clave de servicio: comprueba que quien llama puede leer `product_classifications`.
- Necesita la migración `20261223000004_clasificacion_productos.sql`.
- `verify_jwt` activado vale si la clave de servicio es la `service_role` (un JWT). Si el secreto de
  GitHub es una clave nueva `sb_secret_…`, desactiva **Verify JWT** en esta función.

## `identificar-nevera`

Recibe una foto (JPEG en base64) **o** un audio corto (base64) y la lista de ingredientes del catálogo,
se lo manda a Gemini (Google AI Studio) y devuelve `{ items: [{ slug, amount, confidence }] }`
(con audio, además `transcript`: el texto entendido). La clave de Gemini
vive como secreto en Supabase y nunca llega a la app.

- Solo acepta `POST` de usuarios con sesión (se deja `verify_jwt` activado, que es lo normal, y
  además la función comprueba el usuario).
- Rechaza imágenes de más de ~1,5 MB en base64.
- Entrada: exactamente uno de `image` (JPEG base64) o `audio` (base64) + `audioMime` (`audio/mp4`,
  `audio/m4a`, `audio/x-m4a`, `audio/aac`, `audio/mpeg`, `audio/wav`, `audio/ogg`, `audio/webm`).
  Con audio, el prompt pide interpretar lo dicho contra el catálogo y convertir cantidades a la unidad
  del ingrediente ("medio kilo" → 500 g). Máximo ~1,5 MB de audio en base64 (≈ 60 s de voz en AAC).
- Con `ticket: true` (solo con `image`) la foto es un ticket de compra y devuelve
  `{ rows: ["fila de texto"] }`. Aquí la IA solo copia el texto; la compra la saca la app con
  `parseTicket`. No hace falta enviar el catálogo.
- Las llamadas de foto de versiones anteriores de la app siguen funcionando igual.
- Al actualizar el código hay que volver a pegarlo en el Dashboard (o desplegar con la CLI).
- Límite diario: 20 usos por usuario y 1000 en total (el día cambia a medianoche UTC). Cuenta cada
  petición válida, aunque luego falle Gemini.
- Antes de desplegar la función hay que ejecutar la migración `20261222000002_limite_ia.sql`; sin ella
  responde `500`.
- Códigos: `400` entrada no válida, `401` sin sesión, `429` límite diario alcanzado o cuota de Gemini
  agotada, `500` falta el secreto o la migración del límite, `502` fallo de Gemini.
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

Aviso: en el plan gratuito Google puede usar el contenido enviado (fotos y audios) para mejorar sus productos.
La app lo avisa la primera vez que se hace una foto o se graba un audio.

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
