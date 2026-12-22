import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { dialog } from '@/components/dialog/DialogProvider';
import { AddByHandModal } from '@/components/nevera/AddByHandModal';
import { EditAmountModal } from '@/components/nevera/EditAmountModal';
import { NeveraHeader } from '@/components/nevera/NeveraHeader';
import { NeveraSections } from '@/components/nevera/NeveraSections';
import { PhotoReviewModal, type PhotoEntry } from '@/components/nevera/PhotoReviewModal';
import { VoiceRecordSheet } from '@/components/nevera/VoiceRecordSheet';
import { usePucherito } from '@/components/pucherito/PucheritoProvider';
import { PucheritoEmpty } from '@/components/pucherito/PucheritoEmpty';
import { Screen } from '@/components/Screen';
import { ScreenTitle } from '@/components/ScreenTitle';
import { Compact, FontSize, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { NeveraItem } from '@/lib/data';
import { errorConexion, fotoAnadida, vacioNevera, vozAnadida } from '@/lib/pucherito/frases';
import { useSession } from '@/lib/session';
import { adjustPantry } from '@/lib/data';
import { useFridgePhoto } from '@/lib/useFridgePhoto';
import { useFridgeVoice } from '@/lib/useFridgeVoice';
import { useNevera } from '@/lib/useNevera';

function NeveraContent({ householdId }: { householdId: string }) {
  const theme = useTheme();
  const { data, error, load, save, remove, add, clear } = useNevera(householdId);
  const [refreshing, setRefreshing] = useState(false);
  const [editing, setEditing] = useState<NeveraItem | null>(null);
  const [adding, setAdding] = useState(false);
  const [preset, setPreset] = useState<string | null>(null);
  const [fromRecipe, setFromRecipe] = useState<string | null>(null);
  const { anadir, receta } = useLocalSearchParams<{ anadir?: string; receta?: string }>();
  const presetIngredient = data?.ingredients.find((i) => i.id === preset) ?? null;
  const photo = useFridgePhoto();
  const voice = useFridgeVoice();
  const { say } = usePucherito();

  function takePhoto() {
    void photo.start('camera');
  }

  function speak() {
    void voice.open();
  }

  async function addPhoto(entries: PhotoEntry[], fromVoice = false) {
    await warn(async () => {
      await adjustPantry(
        householdId,
        entries.map((e) => ({ ingredientId: e.ingredient.id, delta: e.amount, unit: e.ingredient.unit })),
      );
      await load();
    });
    say(fromVoice ? vozAnadida(entries.length) : fotoAnadida(entries.length), 'happy');
  }

  // Llegada desde una receta: abre «Añadir a mano» con el ingrediente elegido y limpia los parámetros
  // (la receta se guarda en estado para volver a ella al añadir).
  const ready = !!data;
  useEffect(() => {
    if (!anadir || !data) return;
    // Se aplaza un instante para no cambiar el estado de forma síncrona dentro del efecto.
    const timer = setTimeout(() => {
      if (data.ingredients.some((i) => i.id === anadir)) {
        setPreset(anadir);
        setFromRecipe(receta ?? null);
        setAdding(true);
      }
      router.setParams({ anadir: undefined, receta: undefined });
    }, 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anadir, ready]);

  function closeAdding() {
    setAdding(false);
    setPreset(null);
    setFromRecipe(null);
  }

  function backToRecipe() {
    if (!fromRecipe) return;
    if (router.canGoBack()) router.back();
    else router.replace(`/receta/${fromRecipe}` as Href);
  }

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
      void dialog.notify({
        title: 'No se pudo completar',
        message: e instanceof Error ? e.message : 'Inténtalo de nuevo.',
        mood: 'worried',
      });
      throw e;
    }
  }

  async function confirmClear() {
    const ok = await dialog.confirm({
      title: '¿Vaciar la nevera?',
      message: 'Se borra todo lo que hay apuntado en la nevera. No se puede deshacer.',
      confirmText: 'Vaciar',
      destructive: true,
    });
    if (!ok) return;
    try {
      await clear();
    } catch (e) {
      const text = e instanceof Error ? e.message : String((e as { message?: unknown })?.message ?? e);
      void dialog.notify({ title: 'No se pudo vaciar', message: text, mood: 'worried' });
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
              <Button title="📷 Hacer foto" onPress={takePhoto} />
              <Button title="🎤 Decirlo" onPress={speak} />
              <Button title="Añadir algo a mano" variant="secondary" onPress={() => setAdding(true)} />
            </PucheritoEmpty>
          </View>
        ) : (
          <>
            <NeveraHeader items={data.items} />
            <NeveraSections items={data.items} onPick={setEditing} />
            <Button title="📷 Hacer foto" onPress={takePhoto} />
            <Button title="🎤 Decirlo" onPress={speak} />
            <Button title="Añadir algo a mano" variant="secondary" onPress={() => setAdding(true)} />
            <Button
              title="Vaciar la nevera"
              variant="text"
              onPress={() => void confirmClear()}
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
        initialIngredient={presetIngredient}
        onAdd={async (ingredient, amount) => {
          await warn(() => add(ingredient, amount));
          backToRecipe();
        }}
        onClose={closeAdding}
      />
      <PhotoReviewModal
        visible={photo.phase !== 'idle'}
        phase={photo.phase}
        matches={photo.result ?? []}
        error={photo.error}
        onAdd={addPhoto}
        onRetry={takePhoto}
        onLibrary={() => void photo.start('library')}
        onClose={photo.reset}
      />
      <VoiceRecordSheet
        visible={voice.phase === 'ready' || voice.phase === 'recording'}
        phase={voice.phase}
        seconds={voice.seconds}
        level={voice.level}
        hint={voice.hint}
        onStart={() => void voice.startRecording()}
        onStop={() => void voice.stopRecording()}
        onClose={voice.reset}
      />
      <PhotoReviewModal
        mode="voice"
        visible={voice.phase === 'analyzing' || voice.phase === 'done' || voice.phase === 'error'}
        phase={voice.phase === 'analyzing' || voice.phase === 'done' || voice.phase === 'error' ? voice.phase : 'idle'}
        matches={voice.matches}
        transcript={voice.transcript}
        error={voice.error}
        onAdd={(entries) => addPhoto(entries, true)}
        onRetry={speak}
        onClose={voice.reset}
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
