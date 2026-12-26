/** Palabra reconocida en la foto, con su caja en píxeles. */
export type OcrWord = { text: string; x: number; y: number; width: number; height: number };

const middleX = (w: OcrWord) => w.x + w.width / 2;
const middleY = (w: OcrWord) => w.y + w.height / 2;

function median(values: number[]): number {
  return values.sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0;
}

/**
 * Filas impresas del ticket, de arriba abajo, para `parseTicket`. El lector del móvil suele dar el nombre y el
 * precio como líneas distintas: aquí se juntan por su altura en el papel, corrigiendo la inclinación de la foto.
 * shortcut: una sola inclinación para todo el ticket, medirla por zonas si fallan los tickets arrugados o curvados.
 */
export function ticketRows(lines: OcrWord[][]): string[] {
  const words = lines.flat();
  // Las líneas de dos o más palabras dicen cuánto está girada la foto.
  const slope = median(
    lines.flatMap((line) => {
      const first = line[0];
      const last = line[line.length - 1];
      return line.length > 1 && middleX(last) > middleX(first)
        ? [(middleY(last) - middleY(first)) / (middleX(last) - middleX(first))]
        : [];
    }),
  );
  const tolerance = median(words.map((w) => w.height)) / 2;

  const rows: { height: number; words: OcrWord[] }[] = [];
  const placed = words.map((word) => ({ word, height: middleY(word) - slope * middleX(word) }));
  for (const { word, height } of placed.sort((a, b) => a.height - b.height)) {
    const row = rows[rows.length - 1];
    if (row && height - row.height <= tolerance) {
      row.words.push(word);
      row.height += (height - row.height) / row.words.length;
    } else rows.push({ height, words: [word] });
  }
  return rows.map((row) => row.words.sort((a, b) => a.x - b.x).map((w) => w.text).join(' '));
}
