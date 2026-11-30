import { CameraView, useCameraPermissions } from 'expo-camera';
import { Redirect, router, useLocalSearchParams, type Href } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { dialog } from '@/components/dialog/DialogProvider';
import { FormScreen } from '@/components/FormScreen';
import { TextField } from '@/components/TextField';
import { FontSize, FontWeight, Radius, Spacing } from '@/constants/theme';
import { fs } from '@/lib/fontScale';
import { useTheme } from '@/hooks/use-theme';
import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';

/** Extrae el código de 6 caracteres de un QR (enlace algramo://unirse?codigo=XXXXXX o el código a secas). */
function extractCode(raw: string): string | null {
  const text = raw.trim();
  const match = /codigo=([A-Za-z0-9]{6})/.exec(text);
  if (match) return match[1].toUpperCase();
  if (/^[A-Za-z0-9]{6}$/.test(text)) return text.toUpperCase();
  return null;
}

export default function Unirse() {
  const theme = useTheme();
  const { household, switchHousehold } = useSession();
  const params = useLocalSearchParams<{ codigo?: string; otro?: string }>();
  const another = params.otro === '1';
  const [permission, requestPermission] = useCameraPermissions();
  // Enlace profundo: algramo://unirse?codigo=XXXXXX
  const linkCode = typeof params.codigo === 'string' ? params.codigo : undefined;
  const linkCodeClean = linkCode ? extractCode(linkCode) : null;
  const [manual, setManual] = useState(!!linkCodeClean);
  const [code, setCode] = useState(linkCodeClean ?? '');
  const [busy, setBusy] = useState(false);
  const scanning = useRef(false);

  async function join(rawCode: string) {
    const clean = rawCode.trim().toUpperCase();
    if (clean.length !== 6) {
      void dialog.notify({
        title: 'Código incompleto',
        message: 'El código tiene 6 letras y números.',
        mood: 'thinking',
      });
      return;
    }
    setBusy(true);
    const { data, error } = await supabase.rpc('join_household', { p_code: clean });
    if (error) {
      setBusy(false);
      scanning.current = false;
      void dialog.notify({ title: 'No se pudo unir', message: error.message, mood: 'worried' });
      return;
    }
    // Al cargar el hogar, esta pantalla redirige sola a las pestañas (o, con «otro», vamos a Casa).
    try {
      await switchHousehold(data.id);
    } finally {
      setBusy(false);
    }
    if (another) router.replace('/casa' as Href);
  }

  // Si llega por enlace, se une directamente (el código ya está en el estado inicial).
  useEffect(() => {
    if (!linkCodeClean) return;
    // Se aplaza un instante para no cambiar el estado de forma síncrona dentro del efecto.
    const timer = setTimeout(() => void join(linkCodeClean), 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linkCodeClean]);

  // Ya pertenece a un hogar (p. ej. justo después de unirse): a las pestañas.
  if (household && !another) return <Redirect href={'/' as Href} />;

  function onScanned(data: string) {
    if (scanning.current) return;
    const c = extractCode(data);
    scanning.current = true;
    if (!c) {
      void dialog
        .notify({
          title: 'Ese QR no es de Al Gramo',
          message: 'Pide que te enseñen el QR de «Invitar a alguien» en la pestaña Casa.',
          mood: 'thinking',
        })
        .then(() => {
          scanning.current = false;
        });
      return;
    }
    void join(c);
  }

  const cameraAvailable = permission?.granted && !manual;

  return (
    <FormScreen>
      <Text style={[styles.title, { color: theme.text }]}>Unirme a un hogar</Text>

      {manual ? (
        <>
          <Text style={[styles.text, { color: theme.textSecondary }]}>
            Escribe el código de 6 letras y números que aparece en la pestaña Casa del otro móvil.
          </Text>
          <TextField
            label="Código del hogar"
            value={code}
            onChangeText={(t) => setCode(t.toUpperCase())}
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={6}
            placeholder="ABC234"
            style={styles.codeInput}
          />
          <Button title="Unirme" onPress={() => join(code)} loading={busy} />
          <Button
            title="Escanear el QR"
            variant="secondary"
            onPress={() => setManual(false)}
            disabled={busy}
          />
        </>
      ) : !permission ? null : permission.granted ? (
        <>
          <Text style={[styles.text, { color: theme.textSecondary }]}>
            Apunta la cámara al QR que aparece en la pestaña Casa del otro móvil.
          </Text>
          {cameraAvailable ? (
            <View style={[styles.camera, { borderColor: theme.primary }]}>
              <CameraView
                style={StyleSheet.absoluteFill}
                facing="back"
                barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                onBarcodeScanned={busy ? undefined : ({ data }) => onScanned(data)}
              />
            </View>
          ) : null}
          <Button title="Prefiero escribir el código" variant="secondary" onPress={() => setManual(true)} />
        </>
      ) : (
        <>
          <Text style={[styles.text, { color: theme.textSecondary }]}>
            Para leer el QR necesitamos usar la cámara. Solo se usa para escanear el código, no se
            guarda ninguna foto.
          </Text>
          {permission.canAskAgain ? (
            <Button title="Permitir la cámara" onPress={requestPermission} />
          ) : (
            <Text style={[styles.text, { color: theme.accent }]}>
              La cámara está bloqueada. Puedes escribir el código a mano.
            </Text>
          )}
          <Button title="Escribir el código" variant="secondary" onPress={() => setManual(true)} />
        </>
      )}

      <Button title="Volver" variant="secondary" onPress={() => (router.canGoBack() ? router.back() : router.replace('/bienvenida' as Href))} disabled={busy} />
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: FontSize.display, fontWeight: FontWeight.bold, marginTop: Spacing.lg },
  text: { fontSize: FontSize.bodyLarge, lineHeight: fs(28) },
  codeInput: { fontSize: fs(32), letterSpacing: 6, textAlign: 'center', fontWeight: FontWeight.bold },
  camera: {
    height: 320,
    borderRadius: Radius.lg,
    borderWidth: 3,
    overflow: 'hidden',
  },
});
