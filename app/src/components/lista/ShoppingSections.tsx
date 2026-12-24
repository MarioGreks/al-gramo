import { StyleSheet, Text, View } from 'react-native';

import { Compact, FontSize, FontWeight, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import {
  AISLES,
  OTHER_AISLE,
  detailLine,
  sortEntries,
  type ShoppingEntry,
} from '@/lib/data';

import { ShoppingRow } from './ShoppingRow';

type Props = {
  entries: ShoppingEntry[];
  /** Nombre del súper de la semana. */
  supermarket: string;
  onToggle: (entry: ShoppingEntry) => void;
  onLongPress: (entry: ShoppingEntry) => void;
  onPrice: (entry: ShoppingEntry) => void;
};

function SectionTitle({ children }: { children: string }) {
  const theme = useTheme();
  return <Text style={[styles.title, { color: theme.text }]}>{children}</Text>;
}

/** Productos y cosas sueltas agrupados por pasillo; los recordatorios van en su sección. */
export function ShoppingSections({ entries, supermarket, onToggle, onLongPress, onPrice }: Props) {
  const theme = useTheme();
  const buyable = sortEntries(entries.filter((e) => e.kind !== 'missing'));
  const missing = sortEntries(entries.filter((e) => e.kind === 'missing'));
  const groups = [...AISLES, OTHER_AISLE]
    .map((a) => ({ ...a, items: buyable.filter((e) => e.aisle === a.key) }))
    .filter((g) => g.items.length > 0);

  return (
    <View style={styles.all}>
      {groups.map((g) => (
        <View key={g.key} style={styles.section}>
          <SectionTitle>{g.label}</SectionTitle>
          {g.items.map((e) => (
            <ShoppingRow key={e.id} entry={e} onToggle={() => onToggle(e)} onLongPress={() => onLongPress(e)} onPrice={() => onPrice(e)} />
          ))}
        </View>
      ))}
      {missing.length > 0 ? (
        <View style={styles.section}>
          <SectionTitle>{`Sin producto en ${supermarket}`}</SectionTitle>
          <Text style={[styles.hint, { color: theme.textSecondary }]}>
            Recordatorio: búscalos en otra tienda.
          </Text>
          {missing.map((e) => (
            <View
              key={e.id}
              style={[styles.reminder, { backgroundColor: theme.accentSoft, borderColor: theme.border }]}>
              <Text style={[styles.reminderName, { color: theme.text }]}>{e.name}</Text>
              <Text style={[styles.hint, { color: theme.textSecondary }]}>{detailLine(e)}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  all: { gap: Spacing.md },
  section: { gap: Compact.gap },
  title: { fontSize: FontSize.bodyLarge, fontWeight: FontWeight.bold, paddingTop: Spacing.xs },
  hint: { fontSize: FontSize.label },
  reminder: { borderWidth: 1, borderRadius: 12, paddingHorizontal: Compact.pad, paddingVertical: Compact.rowV + 2, gap: 0, minHeight: 56 },
  reminderName: { fontSize: FontSize.bodyLarge, fontWeight: FontWeight.bold },
});
