import { Redirect, router, useLocalSearchParams, type Href } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { Button } from '@/components/Button';
import { dialog } from '@/components/dialog/DialogProvider';
import { FormScreen } from '@/components/FormScreen';
import { GoogleAccount } from '@/components/GoogleAccount';
import { PucheritoTalk } from '@/components/pucherito/PucheritoTalk';
import { TextField } from '@/components/TextField';
import { FontSize, FontWeight, Spacing } from '@/constants/theme';
import { fs } from '@/lib/fontScale';
import { useTheme } from '@/hooks/use-theme';
import { bienvenida } from '@/lib/pucherito/frases';
import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';

export default function Bienvenida() {
  const theme = useTheme();
  const { household, switchHousehold } = useSession();
  const { otro } = useLocalSearchParams<{ otro?: string }>();
  const another = otro === '1';
  const [justCreated, setJustCreated] = useState(false);
  const [creating, setCreating] = useState(another);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);

  async function createHousehold() {
    const trimmed = name.trim();
    if (!trimmed) {
      void dialog.notify({
        title: 'Falta el nombre',
        message: 'Escribe un nombre para tu hogar, por ejemplo «Casa de los abuelos».',
        mood: 'thinking',
      });
      return;
    }
    setBusy(true);
    setJustCreated(true);
    const { data, error } = await supabase.rpc('create_household', { p_name: trimmed });
    if (error) {
      setBusy(false);
      setJustCreated(false);
      void dialog.notify({ title: 'No se pudo crear el hogar', message: error.message, mood: 'worried' });
      return;
    }
    try {
      await switchHousehold(data.id);
    } finally {
      setBusy(false);
    }
    router.replace('/persona/nueva?primera=1' as Href);
  }

  if (household && !justCreated && !another) return <Redirect href={'/' as Href} />;

  return (
    <FormScreen>
      <PucheritoTalk text={bienvenida} mood="happy" size={220} />
      <Text style={[styles.title, { color: theme.text }]}>{another ? 'Crear otro hogar' : 'Bienvenido a Al Gramo'}</Text>
      {another ? null : (
        <Text style={[styles.text, { color: theme.textSecondary }]}>
          Para empezar, crea el hogar de tu familia o únete al que ya han creado otras personas.
        </Text>
      )}

      {creating ? (
        <>
          <TextField
            label="¿Cómo se llama tu hogar?"
            value={name}
            onChangeText={setName}
            placeholder="Casa de los abuelos"
            autoFocus
            maxLength={60}
            returnKeyType="done"
            onSubmitEditing={createHousehold}
          />
          <Button title="Crear mi hogar" onPress={createHousehold} loading={busy} />
          <Button title="Volver" variant="secondary" onPress={() => (another ? router.back() : setCreating(false))}
            disabled={busy}
          />
        </>
      ) : (
        <>
          <Button title="Crear mi hogar" onPress={() => setCreating(true)} />
          <Button
            title="Unirme a un hogar"
            variant="secondary"
            onPress={() => router.push('/unirse' as Href)}
          />
          {another ? null : <GoogleAccount />}
        </>
      )}
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: FontSize.display, fontWeight: FontWeight.bold, marginTop: Spacing.md },
  text: { fontSize: FontSize.bodyLarge, lineHeight: fs(28) },
});
