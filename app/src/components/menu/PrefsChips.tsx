import { StyleSheet, View } from 'react-native';

import { Chip } from '@/components/Chip';
import { Compact } from '@/constants/theme';
import { prefsChipLabels, type MenuPrefs } from '@/lib/menuPrefs';

type PrefsChipsProps = { prefs: MenuPrefs; onPress: () => void };

/** Resumen tocable de los filtros del menú: aprovechar la nevera, tiempo entre semana, tiempo en fin de semana y presupuesto. */
export function PrefsChips({ prefs, onPress }: PrefsChipsProps) {
  const labels = prefsChipLabels(prefs);
  return (
    <View style={styles.row}>
      {prefs.pantryFirst ? <Chip compact label="🥕 Con lo de casa" onPress={onPress} /> : null}
      <Chip compact label={labels.weekday} onPress={onPress} />
      <Chip compact label={labels.weekend} onPress={onPress} />
      <Chip compact label={labels.budget} onPress={onPress} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: Compact.gap },
});
