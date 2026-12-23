import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { router, useFocusEffect, type Href } from 'expo-router';
import * as Updates from 'expo-updates';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { afterTransition } from '@/lib/afterTransition';

import { Button } from '@/components/Button';
import { dialog } from '@/components/dialog/DialogProvider';
import { FontScalePicker } from '@/components/casa/FontScalePicker';
import { InviteModal } from '@/components/casa/InviteModal';
import { usePucheritoSettings } from '@/components/pucherito/usePucheritoSettings';
import { Screen } from '@/components/Screen';
import { ScreenTitle } from '@/components/ScreenTitle';
import { Compact, FontSize, FontWeight, Radius, Spacing, TouchTarget } from '@/constants/theme';
import { fs } from '@/lib/fontScale';
import { useTheme } from '@/hooks/use-theme';
import { portionLabel } from '@/lib/allergens';
import type { Person } from '@/lib/database.types';
import { cancelMealReminders } from '@/lib/mealReminders';
import { useMealRemindersSwitch, useReminderSwitch } from '@/lib/useReminder';
import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';

export default function Casa() {
  const theme = useTheme();
  const { household, households, isAdmin, refreshHousehold, switchHousehold } = useSession();
  const { beep, setBeep } = usePucheritoSettings();
  const reminder = useReminderSwitch();
  const mealReminders = useMealRemindersSwitch();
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
    useCallback(() => afterTransition(() => void loadPeople()), [loadPeople]),
  );

  async function changeCode() {
    if (!household) return;
    const ok = await dialog.confirm({
      title: '¿Cambiar el código?',
      message:
        'El código y el QR de ahora dejarán de valer para quien quiera unirse. Quienes ya están en el hogar no notarán nada.',
      confirmText: 'Cambiar',
      mood: 'thinking',
    });
    if (!ok) return;
    setBusy(true);
    const { error } = await supabase.rpc('regenerate_invite_code', { hid: household.id });
    if (error) {
      void dialog.notify({ title: 'No se pudo cambiar el código', message: error.message, mood: 'worried' });
    } else {
      await refreshHousehold();
    }
    setBusy(false);
  }

  async function leave() {
    if (!household) return;
    const { count, error: countError } = await supabase
      .from('household_members')
      .select('user_id', { count: 'exact', head: true })
      .eq('household_id', household.id);
    if (countError) {
      void dialog.notify({ title: 'No se pudo comprobar el hogar', message: countError.message, mood: 'worried' });
      return;
    }
    const alone = (count ?? 0) <= 1;
    const ok = await dialog.confirm({
      title: '¿Salir de este hogar?',
      message: alone
        ? 'Eres la única persona en este hogar. Si sales, se borrará con su nevera, menús y lista. No se puede deshacer.'
        : 'Dejarás de ver este hogar. Podrás volver con su código de invitación.',
      confirmText: 'Salir',
      destructive: true,
      mood: 'worried',
    });
    if (!ok) return;
    setBusy(true);
    try {
      const { error } = await supabase.rpc('leave_household', { hid: household.id });
      if (error) throw error;
      // Los avisos eran de este hogar; si queda otro, las pestañas los reprograman con el nuevo.
      await cancelMealReminders();
      await AsyncStorage.removeItem('algramo.activeHousehold');
      // Pasa al siguiente hogar o, si no queda ninguno, las pestañas llevan a la bienvenida.
      await refreshHousehold();
    } catch (e) {
      void dialog.notify({ title: 'No se pudo salir', message: (e as Error).message ?? String(e), mood: 'worried' });
    } finally {
      setBusy(false);
    }
  }

  async function switchTo(id: string) {
    try {
      await switchHousehold(id);
    } catch (e) {
      void dialog.notify({ title: 'No se pudo cambiar de hogar', message: String((e as Error).message ?? e), mood: 'worried' });
    }
  }

  if (!household) return null;

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <View>
          <ScreenTitle>Casa</ScreenTitle>
          <Text style={[styles.householdName, { color: theme.text }]}>{household.name}</Text>
        </View>

        <Section title="Personas del hogar">
          {loadError ? (
            <Text style={[styles.hint, { color: theme.text }]}>
              No se pudieron cargar las personas. Comprueba tu conexión.
            </Text>
          ) : null}
          {people && people.length === 0 ? (
            <Text style={[styles.hint, { color: theme.textSecondary }]}>
              Aún no hay nadie. Añade a cada persona que come en casa para calcular bien las raciones.
            </Text>
          ) : null}
          {people?.map((p) => {
            const count = p.allergens.length;
            const portion = `Ración ${portionLabel(p.portion_factor).toLowerCase()}`;
            const detail = count > 0 ? `${portion} · ${count} alérgeno${count > 1 ? 's' : ''}` : portion;
            return (
              <Pressable
                key={p.id}
                accessibilityRole="button"
                accessibilityLabel={`${p.name}. ${detail}`}
                accessibilityHint="Editar"
                onPress={() => router.push(`/persona/${p.id}` as Href)}
                style={[styles.row, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                <View style={[styles.avatar, { backgroundColor: theme.primarySoft }]}>
                  {p.icon ? (
                    <Text style={styles.avatarEmoji} allowFontScaling={false}>
                      {p.icon}
                    </Text>
                  ) : (
                    <Ionicons name="person" size={24} color={theme.primary} />
                  )}
                </View>
                <View style={styles.rowText}>
                  <Text style={[styles.rowName, { color: theme.text }]}>{p.name}</Text>
                  <Text style={[styles.hint, { color: theme.textSecondary }]}>{detail}</Text>
                </View>
                <Ionicons name="chevron-forward" size={26} color={theme.textSecondary} />
              </Pressable>
            );
          })}
          <Button title="Añadir persona" onPress={() => router.push('/persona/nueva' as Href)} />
          <Text style={[styles.hint, styles.inviteHint, { color: theme.textSecondary }]}>
            Para que otra persona use este hogar en su móvil:
          </Text>
          <Button title="Invitar a alguien" variant="secondary" onPress={() => setInviting(true)} />
        </Section>

        <Section title="Avisos">
          <SwitchRow
            label="Recordatorio del domingo"
            hint="A las 18:00, para preparar el menú de la semana."
            value={reminder.enabled}
            onChange={(v) => void reminder.toggle(v)}
          />
          <SwitchRow
            label="Avisos de comidas"
            hint="Qué toca desayunar a las 9:00, comer a las 12:00 y cenar a las 20:00."
            value={mealReminders.enabled}
            onChange={(v) => void mealReminders.toggle(v)}
          />
        </Section>

        <Section title="Letra y sonido">
          <FontScalePicker />
          <SwitchRow
            label="Bip de Pucherito al hablar"
            hint="Un sonido corto cuando habla la mascota."
            value={beep}
            onChange={setBeep}
          />
        </Section>

        <Section title="Mis hogares">
          {/* Con un solo hogar no hay nada que elegir y su nombre ya está arriba. */}
          {households.length > 1 ? (
            <View accessibilityRole="radiogroup" style={styles.section}>
              {households.map((h) => {
                const active = h.id === household.id;
                return (
                  <Pressable
                    key={h.id}
                    accessibilityRole="radio"
                    accessibilityLabel={h.name}
                    accessibilityState={{ checked: active, disabled: busy }}
                    disabled={active || busy}
                    onPress={() => void switchTo(h.id)}
                    style={[styles.row, { backgroundColor: theme.surface, borderColor: active ? theme.primary : theme.border }]}>
                    <Ionicons
                      name={active ? 'checkmark-circle' : 'ellipse-outline'}
                      size={26}
                      color={active ? theme.primary : theme.textSecondary}
                    />
                    <Text style={[styles.rowName, styles.rowText, { color: theme.text }]}>{h.name}</Text>
                    {active ? <Text style={[styles.hint, { color: theme.primary }]}>activo</Text> : null}
                  </Pressable>
                );
              })}
            </View>
          ) : null}
          <Button title="Unirme a otro hogar" variant="secondary" onPress={() => router.push('/unirse?otro=1' as Href)} />
          <Button title="Crear otro hogar" variant="secondary" onPress={() => router.push('/bienvenida?otro=1' as Href)} />
        </Section>

        <View style={[styles.leave, { borderTopColor: theme.border }]}>
          <Text style={[styles.hint, { color: theme.textSecondary }]}>Saldrás de «{household.name}».</Text>
          <Button title="Salir de este hogar" variant="danger" onPress={() => void leave()} disabled={busy} />
        </View>
        <Text style={[styles.version, { color: theme.textSecondary }]}>{versionLabel()}</Text>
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

/** Grupo de opciones con su título, que TalkBack anuncia como encabezado. */
function Section({ title, children }: { title: string; children: ReactNode }) {
  const theme = useTheme();
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={[styles.sectionTitle, { color: theme.text }]}>
        {title}
      </Text>
      {children}
    </View>
  );
}

type SwitchRowProps = { label: string; hint: string; value: boolean; onChange: (value: boolean) => void };

/** Interruptor con explicación. Se toca la fila entera; el Switch solo muestra el estado. */
function SwitchRow({ label, hint, value, onChange }: SwitchRowProps) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ checked: value }}
      onPress={() => onChange(!value)}
      style={[styles.row, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <View style={styles.rowText}>
        <Text style={[styles.switchLabel, { color: theme.text }]}>{label}</Text>
        <Text style={[styles.hint, { color: theme.textSecondary }]}>{hint}</Text>
      </View>
      <View pointerEvents="none" importantForAccessibility="no-hide-descendants">
        <Switch value={value} trackColor={{ true: theme.primary, false: theme.borderStrong }} />
      </View>
    </Pressable>
  );
}

/** «Versión 1.1.2 · 29/11/2026»: la versión que corre ahora y la fecha de la actualización aplicada. */
function versionLabel(): string {
  const version = Constants.expoConfig?.version ?? '?';
  const date = Updates.createdAt;
  return date ? `Versión ${version} · ${date.toLocaleDateString('es-ES')}` : `Versión ${version}`;
}

const styles = StyleSheet.create({
  version: { fontSize: FontSize.label, textAlign: 'center' },
  content: { gap: Spacing.lg, paddingBottom: Spacing.xl },
  householdName: { fontSize: FontSize.bodyLarge, fontWeight: FontWeight.semibold },
  section: { gap: Spacing.sm },
  sectionTitle: { fontSize: FontSize.bodyLarge, fontWeight: FontWeight.bold },
  hint: { fontSize: FontSize.label, lineHeight: fs(22) },
  inviteHint: { marginTop: Spacing.sm },
  row: {
    minHeight: TouchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: Compact.pad + 2,
    paddingVertical: Compact.rowV,
  },
  rowText: { flex: 1 },
  rowName: { fontSize: FontSize.bodyLarge, fontWeight: FontWeight.bold },
  switchLabel: { fontSize: FontSize.bodyLarge, fontWeight: FontWeight.semibold },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarEmoji: { fontSize: 24 },
  leave: { gap: Spacing.sm, marginTop: Spacing.sm, paddingTop: Spacing.xl, borderTopWidth: 1 },
});
