// Regenera assets/sounds/blip.wav (bip de Pucherito: ~70 ms, triangular a 560 Hz, volumen medio). Uso: node scripts/generate-blip.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RATE = 44100;
const FREQ = 560;
const DURATION = 0.06;
const PEAK = 0.75;
const n = Math.round(RATE * DURATION);
const data = Buffer.alloc(n * 2);

for (let i = 0; i < n; i++) {
  const t = i / RATE;
  const phase = (t * FREQ) % 1;
  const tri = 4 * Math.abs(phase - 0.5) - 1; // onda triangular entre -1 y 1
  const attack = Math.min(1, t / 0.008);
  const release = 1 - t / DURATION;
  data.writeInt16LE(Math.round(tri * attack * release * PEAK * 32767), i * 2);
}

const header = Buffer.alloc(44);
header.write('RIFF', 0);
header.writeUInt32LE(36 + data.length, 4);
header.write('WAVEfmt ', 8);
header.writeUInt32LE(16, 16);
header.writeUInt16LE(1, 20); // PCM
header.writeUInt16LE(1, 22); // mono
header.writeUInt32LE(RATE, 24);
header.writeUInt32LE(RATE * 2, 28);
header.writeUInt16LE(2, 32);
header.writeUInt16LE(16, 34);
header.write('data', 36);
header.writeUInt32LE(data.length, 40);

const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'sounds', 'blip.wav');
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, Buffer.concat([header, data]));
console.log(`Escrito ${out} (${header.length + data.length} bytes)`);
