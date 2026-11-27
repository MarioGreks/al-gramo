import { describe, expect, it } from 'vitest';

import { consejoDelDia, consejos, elegir, menuListo } from './frases';

describe('consejoDelDia', () => {
  it('hay al menos 20 consejos distintos', () => {
    expect(consejos.length).toBeGreaterThanOrEqual(20);
    expect(new Set(consejos).size).toBe(consejos.length);
  });

  it('es estable dentro del mismo día', () => {
    expect(consejoDelDia(new Date(2026, 5, 10, 8))).toBe(consejoDelDia(new Date(2026, 5, 10, 22)));
    expect(consejoDelDia('2026-06-10')).toBe(consejoDelDia(new Date(2026, 5, 10)));
  });

  it('rota los consejos de un día para otro', () => {
    const vistos = new Set<string>();
    for (let d = 1; d <= 23; d++) vistos.add(consejoDelDia(new Date(2026, 2, d)));
    expect(vistos.size).toBe(consejos.length);
  });

  it('recuerda el remojo si mañana hay legumbre seca', () => {
    const frase = consejoDelDia('2026-06-10', [
      { title: 'Arroz con pollo', legumbreSeca: false },
      { title: 'Lentejas estofadas', legumbreSeca: true },
    ]);
    expect(frase).toContain('remojo');
    expect(frase).toContain('lentejas estofadas');
  });

  it('sin legumbre seca mañana vuelve a los consejos generales', () => {
    const frase = consejoDelDia('2026-06-10', [{ title: 'Tortilla', legumbreSeca: false }]);
    expect(consejos).toContain(frase);
  });
});

describe('otras frases', () => {
  it('menuListo menciona el importe si se conoce', () => {
    expect(menuListo(38.4)).toContain('38 euros');
    expect(menuListo()).not.toContain('euros');
    expect(menuListo(0)).not.toContain('euros');
  });

  it('elegir es estable y no se sale de la lista', () => {
    expect(elegir(['a', 'b', 'c'], 4)).toBe('b');
    expect(elegir(['a', 'b', 'c'], -1)).toBe('b');
  });
});
