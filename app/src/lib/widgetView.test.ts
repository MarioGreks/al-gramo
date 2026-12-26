import { describe, expect, it } from 'vitest';

import {
  dayTitle,
  isThisWeek,
  itemAmount,
  pendingItems,
  rowsThatFit,
  savedLabel,
  todayMeals,
  type WidgetData,
  type WidgetItem,
  type WidgetMeal,
} from './widgetView';

const NOW = new Date(2026, 11, 26, 19, 5); // sábado
const meal = (over: Partial<WidgetMeal>): WidgetMeal => ({
  id: 'm', date: '2026-12-26', slot: 'comida', title: 'Lentejas', category: null, minutes: 40, ...over,
});
const item = (name: string, over: Partial<WidgetItem> = {}): WidgetItem => ({ name, amount: '', aisle: null, checked: false, ...over });
const data = (over: Partial<WidgetData> = {}): WidgetData => ({ savedAt: +NOW, week: '2026-12-21', meals: [], items: [], ...over });

describe('widget de hoy', () => {
  it('enseña la comida y la cena de hoy, no el desayuno ni otros días', () => {
    const meals = [
      meal({ id: 'cena', slot: 'cena' }),
      meal({ id: 'desayuno', slot: 'desayuno' }),
      meal({ id: 'ayer', date: '2026-12-25' }),
      meal({ id: 'comida' }),
    ];
    expect(todayMeals(data({ meals }), NOW).map((m) => m.id)).toEqual(['comida', 'cena']);
    expect(dayTitle(NOW)).toBe('Sábado 26');
  });

  it('los datos de la semana pasada ya no valen', () => {
    expect(isThisWeek(data(), NOW)).toBe(true);
    expect(isThisWeek(data(), new Date(2026, 11, 28, 0, 1))).toBe(false);
  });
});

describe('widget de la lista', () => {
  it('solo lo que falta, por pasillos y con lo suelto al final', () => {
    const items = [
      item('Pilas'),
      item('Arroz', { aisle: 'despensa' }),
      item('Leche', { aisle: 'lacteos_huevos', checked: true }),
      item('Plátano', { aisle: 'fruta_verdura' }),
    ];
    expect(pendingItems(data({ items })).map((i) => i.name)).toEqual(['Plátano', 'Arroz', 'Pilas']);
  });

  it('explica cuánto hay que comprar', () => {
    expect(itemAmount(1, 500, 'g')).toBe('500 g');
    expect(itemAmount(2, 1000, 'g')).toBe('2 × 1 kg');
    expect(itemAmount(2, null, null)).toBe('2 paquetes');
    expect(itemAmount(0, null, null)).toBe('');
  });

  it('dice la hora del dato, o el día si es de otro', () => {
    expect(savedLabel(+new Date(2026, 11, 26, 9, 4), NOW)).toBe('9:04');
    expect(savedLabel(+new Date(2026, 11, 25, 23, 59), NOW)).toBe('25 dic');
  });

  it('caben más filas en un widget alto y menos con la letra grande', () => {
    expect(rowsThatFit(260, 1)).toBe(4);
    expect(rowsThatFit(400, 1)).toBeGreaterThan(rowsThatFit(260, 1));
    expect(rowsThatFit(260, 1.5)).toBeLessThan(4);
    expect(rowsThatFit(40, 1)).toBe(1);
  });
});
