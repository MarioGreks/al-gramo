import { Ionicons } from '@expo/vector-icons';
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { FontSize, FontWeight, Radius, Spacing, TouchTarget } from '@/constants/theme';
import { fs } from '@/lib/fontScale';
import { useTheme } from '@/hooks/use-theme';
import type { Recipe } from '@/lib/planner';

import { categoryStyle, softColor } from './categories';

type ChooseDishModalProps = {
  visible: boolean;
  title: string;
  recipes: Recipe[];
  minutesById: Map<string, number | null>;
  onPick: (recipe: Recipe) => void;
  onClose: () => void;
};

/** Lista de platos sugeridos para elegir uno. */
export function ChooseDishModal({ visible, title, recipes, minutesById, onPick, onClose }: ChooseDishModalProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} animationType="slide" transparent statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <KeyboardAvoidingView behavior="padding" style={styles.backdrop}>
        <View style={[styles.sheet, { backgroundColor: theme.background, paddingBottom: 24 + insets.bottom }]}>
          <Text style={[styles.title, { color: theme.text }]}>{title}</Text>
          <ScrollView contentContainerStyle={styles.list}>
            {recipes.length === 0 ? (
              <Text style={[styles.empty, { color: theme.textSecondary }]}>
                No hay más platos que encajen con quienes comen. Prueba a quitar algún aviso en la pestaña Casa.
              </Text>
            ) : null}
            {recipes.map((r) => {
              const cat = categoryStyle(r.category);
              const minutes = minutesById.get(r.id);
              return (
                <Pressable
                  key={r.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Elegir ${r.title}`}
                  onPress={() => onPick(r)}
                  style={[styles.item, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                  <View style={[styles.icon, { backgroundColor: softColor(cat.color) }]}>
                    <Ionicons name={cat.icon} size={28} color={cat.color} />
                  </View>
                  <View style={styles.itemText}>
                    <Text style={[styles.itemTitle, { color: theme.text }]}>{r.title}</Text>
                    <Text style={[styles.itemMeta, { color: theme.textSecondary }]}>
                      {cat.label}
                      {minutes ? ` · ${minutes} min` : ''}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>
          <Button title="Cancelar" variant="secondary" onPress={onClose} />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: {
    maxHeight: '88%',
    borderTopLeftRadius: Radius.lg,
    borderTopRightRadius: Radius.lg,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  title: { fontSize: FontSize.title, fontWeight: FontWeight.bold },
  list: { gap: Spacing.sm },
  empty: { fontSize: FontSize.body, lineHeight: fs(26) },
  item: {
    minHeight: TouchTarget + 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    borderWidth: 1,
    borderRadius: Radius.md,
    padding: Spacing.md,
  },
  icon: { width: 52, height: 52, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center' },
  itemText: { flex: 1 },
  itemTitle: { fontSize: FontSize.bodyLarge, fontWeight: FontWeight.bold },
  itemMeta: { fontSize: FontSize.label },
});
