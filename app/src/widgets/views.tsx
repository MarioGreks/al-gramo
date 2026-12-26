'use no memo'; // el paquete llama a estas funciones fuera de React
import { Ionicons } from '@expo/vector-icons';
import { FlexWidget, IconWidget, TextWidget, type HexColor, type WidgetInfo } from 'react-native-android-widget';

import { categoryStyle, softColor } from '@/components/menu/categories';
import { Colors, type ThemeName } from '@/constants/theme';
import { getFontScaleLevel, scaleForLevel } from '@/lib/fontScale';
import {
  dayTitle,
  isThisWeek,
  pendingItems,
  rowsThatFit,
  savedLabel,
  todayMeals,
  type WidgetData,
  type WidgetMeal,
} from '@/lib/widgetView';

/** Nombres con los que se declaran en app.json. */
export const TODAY_WIDGET = 'Hoy';
export const LIST_WIDGET = 'Lista';

const open = (path: string) => ({ clickAction: 'OPEN_URI', clickActionData: { uri: `algramo://${path}` } });
const SLOT_LABEL = { desayuno: 'Desayuno', comida: 'Comida', cena: 'Cena' };

function palette(name: ThemeName) {
  const c = Colors[name];
  return c as { [K in keyof typeof c]: HexColor };
}
type Palette = ReturnType<typeof palette>;

/** La letra sigue el ajuste de la app; el del móvil lo suma el propio widget. */
const appScale = () => scaleForLevel(getFontScaleLevel());

function text(value: string, size: number, color: HexColor, bold = false) {
  return (
    <TextWidget
      text={value}
      maxLines={1}
      truncate="END"
      style={{ fontSize: size * appScale(), color, fontWeight: bold ? 'bold' : 'normal' }}
    />
  );
}

/** Marco común: título a la izquierda, dato a la derecha y contenido debajo. Al tocarlo abre `path`. */
function frame(c: Palette, label: string, path: string, title: string, right: string, children: React.ReactNode) {
  return (
    <FlexWidget
      {...open(path)}
      accessibilityLabel={label}
      style={{
        width: 'match_parent',
        height: 'match_parent',
        padding: 12,
        borderRadius: 20,
        backgroundColor: c.background,
        flexDirection: 'column',
        flexGap: 6,
      }}>
      <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', alignItems: 'center' }}>
        <FlexWidget style={{ flex: 1 }}>{text(title, 14, c.primary, true)}</FlexWidget>
        {text(right, 12, c.textSecondary)}
      </FlexWidget>
      {children}
    </FlexWidget>
  );
}

function notice(c: Palette, title: string, hint: string) {
  return (
    <FlexWidget
      style={{ width: 'match_parent', padding: 10, borderRadius: 12, backgroundColor: c.surface, flexDirection: 'column' }}>
      {text(title, 15, c.text)}
      {hint ? text(hint, 12, c.textSecondary) : null}
    </FlexWidget>
  );
}

function mealRow(c: Palette, meal: WidgetMeal) {
  const category = categoryStyle(meal.category);
  const slot = SLOT_LABEL[meal.slot];
  return (
    <FlexWidget
      {...open(`receta/${meal.id}`)}
      accessibilityLabel={`${slot}: ${meal.title}. Abrir la receta`}
      style={{
        width: 'match_parent',
        flex: 1,
        paddingHorizontal: 10,
        borderRadius: 12,
        backgroundColor: c.surface,
        flexDirection: 'row',
        alignItems: 'center',
        flexGap: 10,
      }}>
      <FlexWidget
        style={{
          width: 34,
          height: 34,
          borderRadius: 10,
          backgroundColor: softColor(category.color) as HexColor,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        <IconWidget
          font="Ionicons"
          size={20}
          icon={String.fromCodePoint(Number(Ionicons.glyphMap[category.icon]))}
          style={{ color: category.color as HexColor }}
        />
      </FlexWidget>
      <FlexWidget style={{ flex: 1, flexDirection: 'column' }}>
        {text(meal.minutes ? `${slot} · ${meal.minutes} min` : slot, 12, c.textSecondary)}
        {text(meal.title, 15, c.text)}
      </FlexWidget>
    </FlexWidget>
  );
}

function todayView(c: Palette, data: WidgetData | null, now: Date) {
  const meals = data && isThisWeek(data, now) ? todayMeals(data, now) : [];
  const content = !data
    ? notice(c, 'Abre Al Gramo para empezar', '')
    : !isThisWeek(data, now)
      ? notice(c, 'Sin datos de esta semana', 'Toca para actualizar')
      : meals.length === 0
        ? notice(c, 'Aún no hay menú', 'Toca para prepararlo')
        : meals.map((m) => mealRow(c, m));
  return frame(c, 'Al Gramo: menú de hoy', '', 'Hoy', dayTitle(now), content);
}

function listView(c: Palette, data: WidgetData | null, now: Date, info: WidgetInfo) {
  const current = data && isThisWeek(data, now) ? data : null;
  const pending = current ? pendingItems(current) : [];
  const shown = pending.slice(0, rowsThatFit(info.height, info.screenInfo.fontScale * appScale()));
  const content = !data
    ? notice(c, 'Abre Al Gramo para empezar', '')
    : !current
      ? notice(c, 'Sin datos de esta semana', 'Toca para actualizar')
      : current.items.length === 0
        ? notice(c, 'La lista está vacía', 'Toca para abrirla')
        : pending.length === 0
          ? notice(c, 'Todo comprado', '')
          : [
              ...shown.map((item) => (
                <FlexWidget
                  key={item.name}
                  style={{
                    width: 'match_parent',
                    paddingHorizontal: 10,
                    paddingVertical: 8,
                    borderRadius: 12,
                    backgroundColor: c.surface,
                    flexDirection: 'row',
                    alignItems: 'center',
                    flexGap: 8,
                  }}>
                  <FlexWidget style={{ flex: 1 }}>{text(item.name, 15, c.text)}</FlexWidget>
                  {text(item.amount, 12, c.textSecondary)}
                </FlexWidget>
              )),
              pending.length > shown.length ? text(`y ${pending.length - shown.length} más`, 12, c.textSecondary) : null,
            ];
  const title = pending.length ? `Lista · ${pending.length === 1 ? 'queda' : 'quedan'} ${pending.length}` : 'Lista';
  return frame(c, `Al Gramo: ${title}`, 'lista', title, data ? savedLabel(data.savedAt, now) : '', content);
}

/** Dibujo de un widget en claro y en oscuro; Android elige según el modo del móvil. */
export function widgetView(info: WidgetInfo, data: WidgetData | null) {
  const now = new Date();
  const draw = (name: ThemeName) =>
    info.widgetName === LIST_WIDGET ? listView(palette(name), data, now, info) : todayView(palette(name), data, now);
  return { light: draw('light'), dark: draw('dark') };
}
