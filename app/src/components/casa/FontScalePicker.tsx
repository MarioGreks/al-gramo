import { Pressable, StyleSheet, Text, View } from 'react-native';

import { dialog } from '@/components/dialog/DialogProvider';
import { FontSize, FontWeight, Radius, Spacing, TouchTarget } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import {
  FONT_SCALE_LEVELS,
  getFontScaleLevel,
  setFontScale,
  type FontScaleLevel,
} from '@/lib/fontScale';
import { reloadApp } from '@/lib/reloadApp';

/** Tamaño de la "Aa" de cada opción: representa el nivel, sin escalar con el ajuste actual. */
const SAMPLE_SIZE: Record<FontScaleLevel, number> = { normal: 20, large: 23, xlarge: 26 };

/** Selector segmentado de «Tamaño de la letra». Cambiarlo reinicia la app para recalcular estilos. */
export function FontScalePicker() {
  const theme = useTheme();
  const current = getFontScaleLevel();

  async function choose(level: FontScaleLevel) {
    if (level === current) return;
    const ok = await dialog.confirm({
      title: 'Tamaño de la letra',
      message: 'Para cambiar el tamaño de la letra la app se reinicia un momento. ¿Seguimos?',
      confirmText: 'Seguir',
      mood: 'thinking',
    });
    if (!ok) return;
    setFontScale(level);
    await reloadApp();
  }

  return (
    <View style={styles.section}>
      <Text style={[styles.title, { color: theme.text }]}>Tamaño de la letra</Text>
      <View style={styles.row} accessibilityRole="radiogroup">
        {FONT_SCALE_LEVELS.map((l) => {
          const selected = l.level === current;
          return (
            <Pressable
              key={l.level}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              accessibilityLabel={`Letra ${l.label.toLowerCase()}`}
              onPress={() => void choose(l.level)}
              style={[
                styles.option,
                {
                  backgroundColor: selected ? theme.primary : theme.surface,
                  borderColor: selected ? theme.primary : theme.borderStrong,
                },
              ]}>
              <Text
                style={[
                  styles.sample,
                  { fontSize: SAMPLE_SIZE[l.level], color: selected ? theme.onPrimary : theme.text },
                ]}>
                Aa
              </Text>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.8}
                style={[styles.label, { color: selected ? theme.onPrimary : theme.text }]}>
                {l.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: Spacing.sm },
  title: { fontSize: FontSize.bodyLarge, fontWeight: FontWeight.semibold },
  row: { flexDirection: 'row', gap: Spacing.sm },
  option: {
    flex: 1,
    minHeight: TouchTarget + 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.xs,
    paddingVertical: Spacing.sm,
  },
  sample: { fontWeight: FontWeight.bold },
  label: { fontSize: FontSize.label, fontWeight: FontWeight.semibold },
});
