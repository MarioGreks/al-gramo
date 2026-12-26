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

## Decirlo por audio

Además de la foto, en **Nevera** hay un botón **🎤 Decirlo**: mantén pulsado el micrófono y di, por
ejemplo, «tengo seis huevos, un litro de leche y medio kilo de tomates». También puedes tocar una vez
para empezar y otra para parar. Dura como máximo 60 segundos. La app enseña lo que ha entendido y la
misma pantalla de revisión que la foto, y no añade nada hasta que pulses **Añadir a la nevera**.

- **Hay que volver a pegar el código de la función.** Si ya habías creado `identificar-nevera` para la
  foto, abre **Edge Functions → identificar-nevera → Code**, borra el código, pega el contenido nuevo de
  `supabase/functions/identificar-nevera/index.ts` y pulsa **Deploy**. No hay que cambiar secretos.
- Hay que reinstalar la app (nueva compilación): el micrófono es un permiso nuevo del móvil.
- Si aparece "Para usar el audio hay que actualizar la función", es que la función desplegada todavía
  es la antigua (solo entiende fotos).
- La primera vez avisa de que el audio se envía a Google (es el mismo aviso que el de la foto).
- Si el permiso del micrófono está denegado, la app ofrece abrir los ajustes del móvil.
- Habla cerca y despacio. Si no dices cantidad, la app apunta una estimada con poca confianza (sin marcar).

## Leer un ticket de compra

En **Lista**, junto al título, hay un botón **Leer un ticket**: haz la foto del ticket entero, estirado y con buena luz.
El propio móvil pasa la foto a texto (ML Kit, con el envío de métricas a Google quitado en
`app/plugins/withoutGoogleMetrics.js`). Si se lee mal, «Leer con Gemini» envía la foto a Google. Un algoritmo de la app (`app/src/lib/data/ticketParse.ts`) saca los
productos, unidades, peso, precio y total, y los empareja con el catálogo. Si las líneas no suman el total
impreso, lo avisa. Al pulsar **Guardar la compra**:

- El total se apunta como gasto de la semana que se ve en Lista. Se puede corregir antes de guardar.
- Los ingredientes van a la nevera y quedan marcados en la lista. Lo que no es un ingrediente (patatas fritas,
  bollería, refrescos) solo cuenta en el gasto. Se puede cambiar línea a línea.
- Lo que ya estaba marcado en la lista no se suma otra vez a la nevera.
- El mismo ticket (misma fecha y mismo total) no se guarda dos veces.

Para que funcione:

- **Hay que ejecutar la migración** `supabase/migrations/20261222000003_tickets.sql` en el SQL Editor.
- **Hay que volver a pegar el código de la función**, igual que se explica en el apartado del audio.
  Si aparece "Para leer tickets hay que actualizar la función", la desplegada todavía es la antigua.
- Tapa los datos de la tarjeta o del cliente: la foto se envía a Google.
- Cuenta en el mismo límite diario que las fotos y los audios.

## Cosas a saber

- **Privacidad:** en el plan gratuito Google puede usar las fotos para mejorar sus productos. Evita
  fotografiar documentos o personas.
- **Límites:** el plan gratuito tiene un tope diario. Si se agota, la app lo dice; vuelve a probar más tarde.
  Además, la app permite 20 fotos o audios por persona y día (1000 entre todos).
- **Si aparece "La foto aún no está activada":** la función no está creada o el nombre no es exacto.
- **Si falla con otro error:** revisa en **Edge Functions → Logs** y comprueba que el secreto
  `GEMINI_API_KEY` está guardado.
- Las cantidades son una estimación: siempre se pueden corregir antes de añadir.
