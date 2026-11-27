# Pucherito, la mascota de Al Gramo

Una olla de barro con gorro de chef que habla en un bocadillo (escribe letra a letra, mueve la boca según las vocales y hace un bip suave por sílaba). Tiene cinco estados: normal, contento, pensando, celebrando y preocupado.

- Prototipo web aprobado (referencia de dibujo y animación): `docs/mascota/pucherito.html`.
- Componentes en la app: `app/src/components/pucherito/` (`Pucherito`, `SpeechBubble`, `PucheritoTalk`, `PucheritoEmpty`, `PucheritoProvider` con `usePucherito().say(texto, estado)`).
- Frases y consejos del día: `app/src/lib/pucherito/frases.ts`.
- El bip es `app/assets/sounds/blip.wav`; se regenera con `node app/scripts/generate-blip.mjs`. El interruptor «Bip de Pucherito al hablar» está en la pestaña Casa.
