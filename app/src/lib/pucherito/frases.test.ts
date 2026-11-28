import { describe, expect, it } from 'vitest';

import { compraTerminada, consejoDelDia, consejos, elegir, fotoAnadida, listaHecha, menuListo, ojoNevera, presupuestoSuperado, vozAnadida } from './frases';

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

  it('presupuestoSuperado dice el presupuesto y el importe real', () => {
    const f = presupuestoSuperado(60, 71.4);
    expect(f).toContain('60 €');
    expect(f).toContain('71 €');
  });

  it('elegir es estable y no se sale de la lista', () => {
    expect(elegir(['a', 'b', 'c'], 4)).toBe('b');
    expect(elegir(['a', 'b', 'c'], -1)).toBe('b');
  });
});

describe('frases de la compra', () => {
  it('mencionan el importe solo si se conoce', () => {
    expect(listaHecha(38.4)).toContain('38 euros');
    expect(listaHecha()).not.toContain('euros');
    expect(compraTerminada(41.6)).toContain('42 euros');
    expect(compraTerminada(0)).not.toContain('euros');
  });
});

describe('ojoNevera', () => {
  it('sin nada que avisar no dice nada', () => {
    expect(ojoNevera([])).toBe('');
  });

  it('avisa de una sola cosa', () => {
    const frase = ojoNevera(['Espinacas']);
    expect(frase).toContain('espinacas');
    expect(frase).toContain('pronto');
  });

  it('nombra varias y resume las que sobran', () => {
    expect(ojoNevera(['Espinacas', 'Tomate'])).toContain('espinacas y tomate');
    expect(ojoNevera(['a', 'b', 'c', 'd', 'e'])).toContain('a, b, c y otros 2 más');
    expect(ojoNevera(['a', 'b', 'c', 'd'])).toContain('y otro más');
  });
});

describe('fotoAnadida', () => {
  it('habla en singular con una cosa', () => {
    expect(fotoAnadida(1)).toContain('1 cosa ');
  });

  it('habla en plural con varias', () => {
    expect(fotoAnadida(5)).toContain('5 cosas');
  });
});

describe('vozAnadida', () => {
  it('habla en singular con una cosa', () => {
    expect(vozAnadida(1)).toContain('1 cosa ');
  });

  it('habla en plural con varias', () => {
    expect(vozAnadida(4)).toContain('4 cosas');
  });
});
