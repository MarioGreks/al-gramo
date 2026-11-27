import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect, type Href } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { InviteModal } from '@/components/casa/InviteModal';
import { usePucheritoSettings } from '@/components/pucherito/usePucheritoSettings';
import { Screen } from '@/components/Screen';
import { ScreenTitle } from '@/components/ScreenTitle';
import { Compact, FontSize, FontWeight, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { portionLabel } from '@/lib/allergens';
import type { Person } from '@/lib/database.types';
import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';

export default function Casa() {
  const theme = useTheme();
  const { household, isAdmin, refreshHousehold } = useSession();
  const { beep, setBeep } = usePucheritoSettings();
  const [people, setPeople] = useState<Person[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [inviting, setInviting] = useState(false);

  const loadPeople = useCallback(async () => {
    if (!household) return;
    const { data, error } = await supabase
      .from('people')
      .select('*')
      .eq('household_id', household.id)
      .order('created_at', { ascending: true });
    if (error) {
      setLoadError(true);
      return;
    }
    setLoadError(false);
    setPeople(data);
  }, [household]);

  // Recarga al volver a la pestaña (por ejemplo tras guardar una persona).
  useFocusEffect(
    useCallback(() => {
      void loadPeople();
    }, [loadPeople]),
  );

  function changeCode() {
    if (!household) return;
    Alert.alert(
      '¿Cambiar el código?',
      'El código y el QR actuales dejarán de funcionar para nuevas personas. Quienes ya están en el hogar no se verán afectados.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Cambiar',
          onPress: async () => {
            setBusy(true);
            const { error } = await supabase.rpc('regenerate_invite_code', { hid: household.id });
            if (error) {
              Alert.alert('No se pudo cambiar el código', error.message);
            } else {
              await refreshHousehold();
            }
            setBusy(false);
          },
        },
      ],
    );
  }

  if (!household) return null;

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <ScreenTitle>Casa</ScreenTitle>
        <Text style={[styles.householdName, { color: theme.text }]}>{household.name}</Text>

        <Text style={[styles.cardTitle, { color: theme.text }]}>Personas del hogar</Text>
        {loadError ? (
          <Text style={[styles.hint, { color: theme.accent }]}>
            No se pudieron cargar las personas. Comprueba tu conexión.
          </Text>
        ) : null}
        {people && people.length === 0 ? (
          <Text style={[styles.hint, { color: theme.textSecondary }]}>
            Aún no hay nadie. Añade a cada persona que come en casa para calcular bien las raciones.
          </Text>
        ) : null}
        {people?.map((p) => (
          <Pressable
            key={p.id}
            accessibilityRole="button"
            accessibilityLabel={`Editar a ${p.name}`}
            onPress={() => router.push(`/persona/${p.id}` as Href)}
            style={[styles.person, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <View style={[styles.avatar, { backgroundColor: theme.primarySoft }]}>
              <Ionicons name="person" size={24} color={theme.primary} />
            </View>
            <View style={styles.personText}>
              <Text style={[styles.personName, { color: theme.text }]}>{p.name}</Text>
              <Text style={[styles.hint, { color: theme.textSecondary }]}>
                Ración {portionLabel(p.portion_factor).toLowerCase()}
                {p.allergens.length > 0 ? ` · ${p.allergens.length} alérgeno${p.allergens.length > 1 ? 's' : ''}` : ''}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={26} color={theme.textSecondary} />
          </Pressable>
        ))}
        <Button title="Añadir persona" onPress={() => router.push('/persona/nueva' as Href)} />
        <Button title="Invitar a alguien" variant="secondary" onPress={() => setInviting(true)} />

        <View style={[styles.beepRow, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <Text style={[styles.beepLabel, { color: theme.text }]}>Bip de Pucherito al hablar</Text>
          <Switch
            accessibilityLabel="Bip de Pucherito al hablar"
            value={beep}
            onValueChange={setBeep}
            trackColor={{ true: theme.primary, false: theme.border }}
          />
        </View>
      </ScrollView>
      <InviteModal
        visible={inviting}
        code={household.invite_code}
        isAdmin={isAdmin}
        busy={busy}
        onChangeCode={changeCode}
        onClose={() => setInviting(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: Compact.gap + 2, paddingBottom: Spacing.xl },
  householdName: { fontSize: FontSize.bodyLarge, fontWeight: FontWeight.semibold },
  cardTitle: { fontSize: FontSize.bodyLarge, fontWeight: FontWeight.bold },
  hint: { fontSize: FontSize.label, lineHeight: 22 },
  person: {
    minHeight: Compact.row,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    borderWidth: 1,
    borderRadius: Spacing.md,
    paddingHorizontal: Compact.pad + 2,
    paddingVertical: Compact.rowV,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  personText: { flex: 1 },
  beepRow: {
    minHeight: Compact.row,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
    borderWidth: 1,
    borderRadius: Spacing.md,
    paddingHorizontal: Compact.pad + 2,
    paddingVertical: Compact.rowV,
  },
  beepLabel: { flex: 1, fontSize: FontSize.bodyLarge, fontWeight: FontWeight.semibold },
  personName: { fontSize: FontSize.bodyLarge, fontWeight: FontWeight.bold },
});
