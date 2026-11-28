# Activar la foto de la nevera

Con la foto, la app reconoce los alimentos de la nevera (o de la compra) con la inteligencia
artificial de Google (Gemini) y los apunta en la Nevera tras tu confirmación. Es gratis, pero
hay que activarla una vez. No hace falta instalar nada en el ordenador.

## 1. Conseguir la clave gratuita de Gemini

1. Abre https://aistudio.google.com e inicia sesión con una cuenta de Google.
2. Pulsa **Get API key** y luego **Create API key** (elige o crea un proyecto).
3. Copia la clave. Es como una contraseña: no la compartas ni la pegues en ningún archivo del proyecto.

## 2. Guardarla en Supabase

1. Abre tu proyecto en https://supabase.com/dashboard.
2. Ve a **Edge Functions** → **Secrets**.
3. Añade un secreto llamado `GEMINI_API_KEY` y pega la clave como valor.
4. Opcional: otro secreto `GEMINI_MODEL` si quieres otro modelo (por defecto `gemini-3.1-flash-lite`).

## 3. Crear la función

1. En **Edge Functions** pulsa **Deploy a new function** → **Via Editor**.
2. Ponle de nombre exactamente `identificar-nevera`.
3. Pega el contenido del archivo `supabase/functions/identificar-nevera/index.ts` del proyecto.
4. Pulsa **Deploy**.

## 4. Probar

Abre la app, ve a **Nevera** y pulsa **📷 Hacer foto**. La primera vez avisa de que la foto se envía
a Google. Revisa lo reconocido, corrige cantidades y pulsa **Añadir a la nevera**.

## Cosas a saber

- **Privacidad:** en el plan gratuito Google puede usar las fotos para mejorar sus productos. Evita
  fotografiar documentos o personas.
- **Límites:** el plan gratuito tiene un tope diario. Si se agota, la app lo dice; vuelve a probar más tarde.
- **Si aparece "La foto aún no está activada":** la función no está creada o el nombre no es exacto.
- **Si falla con otro error:** revisa en **Edge Functions → Logs** y comprueba que el secreto
  `GEMINI_API_KEY` está guardado.
- Las cantidades son una estimación: siempre se pueden corregir antes de añadir.
