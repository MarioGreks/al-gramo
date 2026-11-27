import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect, type Href } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { usePucheritoSettings } from '@/components/pucherito/usePucheritoSettings';
import { Screen } from '@/components/Screen';
import { ScreenTitle } from '@/components/ScreenTitle';
import { FontSize, FontWeight, Spacing, TouchTarget } from '@/constants/theme';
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

        <Card style={styles.inviteCard}>
          <Text style={[styles.cardTitle, { color: theme.text }]}>Invitar a alguien</Text>
          <Text style={[styles.hint, { color: theme.textSecondary }]}>
            Que escanee este QR desde su móvil, o que escriba el código.
          </Text>
          <View style={styles.qrBox}>
            <QRCode value={`algramo://unirse?codigo=${household.invite_code}`} size={200} />
          </View>
          <Text selectable style={[styles.code, { color: theme.primary }]}>
            {household.invite_code}
          </Text>
          {isAdmin ? (
            <Button title="Cambiar código" variant="secondary" onPress={changeCode} loading={busy} />
          ) : null}
        </Card>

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
              <Ionicons name="person" size={28} color={theme.primary} />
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
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: Spacing.md, paddingBottom: Spacing.xl },
  householdName: { fontSize: FontSize.title, fontWeight: FontWeight.semibold },
  inviteCard: { alignItems: 'center' },
  cardTitle: { fontSize: FontSize.title - 4, fontWeight: FontWeight.bold },
  hint: { fontSize: FontSize.body, lineHeight: 26 },
  qrBox: { backgroundColor: '#FFFFFF', padding: Spacing.md, borderRadius: Spacing.md },
  code: { fontSize: 44, fontWeight: FontWeight.bold, letterSpacing: 8 },
  person: {
    minHeight: TouchTarget + 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    borderWidth: 1,
    borderRadius: Spacing.md,
    padding: Spacing.md,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  personText: { flex: 1 },
  beepRow: {
    minHeight: TouchTarget + 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
    borderWidth: 1,
    borderRadius: Spacing.md,
    padding: Spacing.md,
  },
  beepLabel: { flex: 1, fontSize: FontSize.bodyLarge, fontWeight: FontWeight.semibold },
  personName: { fontSize: FontSize.bodyLarge, fontWeight: FontWeight.bold },
});
