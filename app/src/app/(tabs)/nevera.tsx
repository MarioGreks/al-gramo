import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { AddByHandModal } from '@/components/nevera/AddByHandModal';
import { EditAmountModal } from '@/components/nevera/EditAmountModal';
import { NeveraHeader } from '@/components/nevera/NeveraHeader';
import { NeveraSections } from '@/components/nevera/NeveraSections';
import { PucheritoEmpty } from '@/components/pucherito/PucheritoEmpty';
import { Screen } from '@/components/Screen';
import { ScreenTitle } from '@/components/ScreenTitle';
import { Compact, FontSize, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { NeveraItem } from '@/lib/data';
import { errorConexion, vacioNevera } from '@/lib/pucherito/frases';
import { useSession } from '@/lib/session';
import { useNevera } from '@/lib/useNevera';

function NeveraContent({ householdId }: { householdId: string }) {
  const theme = useTheme();
  const { data, error, load, save, remove, add, clear } = useNevera(householdId);
  const [refreshing, setRefreshing] = useState(false);
  const [editing, setEditing] = useState<NeveraItem | null>(null);
  const [adding, setAdding] = useState(false);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  /** Avisa del error y lo vuelve a lanzar para que la hoja se quede abierta. */
  async function warn(action: () => Promise<void>) {
    try {
      await action();
    } catch (e) {
      Alert.alert('No se pudo completar', e instanceof Error ? e.message : 'Inténtalo de nuevo.');
      throw e;
    }
  }

  if (error && !data) {
    return (
      <Screen>
        <PucheritoEmpty text={errorConexion} mood="worried">
          <Button title="Reintentar" onPress={() => void load()} />
        </PucheritoEmpty>
      </Screen>
    );
  }

  if (!data) {
    return (
      <Screen style={styles.center}>
        <ActivityIndicator size="large" color={theme.primary} />
        <Text style={[styles.loading, { color: theme.textSecondary }]}>Cargando la nevera...</Text>
      </Screen>
    );
  }

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} />}>
        <ScreenTitle>{data.items.length > 0 ? `Nevera · ${data.items.length}` : 'Nevera'}</ScreenTitle>
        {data.items.length === 0 ? (
          <View style={styles.empty}>
            <PucheritoEmpty text={vacioNevera}>
              <Button title="Añadir algo a mano" onPress={() => setAdding(true)} />
            </PucheritoEmpty>
          </View>
        ) : (
          <>
            <NeveraHeader items={data.items} />
            <NeveraSections items={data.items} onPick={setEditing} />
            <Button title="Añadir algo a mano" variant="secondary" onPress={() => setAdding(true)} />
            <Button
              title="Vaciar la nevera"
              variant="text"
              onPress={() =>
                Alert.alert('¿Vaciar la nevera?', 'Se borra todo lo que hay apuntado en la nevera. No se puede deshacer.', [
                  { text: 'Cancelar', style: 'cancel' },
                  {
                    text: 'Vaciar',
                    style: 'destructive',
                    onPress: () => void clear().catch((e) => Alert.alert('No se pudo vaciar', String(e?.message ?? e))),
                  },
                ])
              }
            />
          </>
        )}
      </ScrollView>
      <EditAmountModal
        item={editing}
        onSave={(item, amount) => warn(() => save(item, amount))}
        onRemove={(item) => warn(() => remove(item))}
        onClose={() => setEditing(null)}
      />
      <AddByHandModal
        visible={adding}
        ingredients={data.ingredients}
        onAdd={(ingredient, amount) => warn(() => add(ingredient, amount))}
        onClose={() => setAdding(false)}
      />
    </Screen>
  );
}

export default function NeveraScreen() {
  const { household } = useSession();
  if (!household) return null;
  return <NeveraContent householdId={household.id} />;
}

const styles = StyleSheet.create({
  content: { gap: Compact.gap + 2, paddingBottom: Spacing.xl, flexGrow: 1 },
  center: { alignItems: 'center', justifyContent: 'center', gap: Spacing.md },
  loading: { fontSize: FontSize.bodyLarge },
  empty: { gap: Spacing.lg, paddingVertical: Spacing.xl },
});
