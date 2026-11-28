import AsyncStorage from '@react-native-async-storage/async-storage';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { useCallback, useRef, useState } from 'react';
import { Linking } from 'react-native';

import { dialog } from '@/components/dialog/dialogBus';
import { identifyFridgePhoto, type PhotoMatch } from '@/lib/data/photo';

const PRIVACY_KEY = 'al-gramo:foto-privacidad-aceptada';
const MAX_SIDE = 1024;
const JPEG_QUALITY = 0.6;

export type PhotoSource = 'camera' | 'library';
export type PhotoPhase = 'idle' | 'analyzing' | 'done' | 'error';

/**
 * Pregunta (solo la primera vez, para foto y audio a la vez) si el usuario acepta enviar la
 * foto o el audio a Google.
 */
export async function confirmPrivacy(what: 'foto' | 'audio' = 'foto'): Promise<boolean> {
  try {
    if ((await AsyncStorage.getItem(PRIVACY_KEY)) === '1') return true;
  } catch {
    // Si no se puede leer, se vuelve a preguntar.
  }
  const accepted = await dialog.confirm({
    title: what === 'audio' ? 'Antes de grabar' : 'Antes de la foto',
    message: `${what === 'audio' ? 'El audio' : 'La foto'} se envía a Google (Gemini) para reconocer los alimentos. En el plan gratuito, Google puede usarlo para mejorar sus productos. ¿Seguimos?`,
    confirmText: 'Aceptar',
    mood: 'thinking',
  });
  if (accepted) await AsyncStorage.setItem(PRIVACY_KEY, '1').catch(() => {});
  return accepted;
}

/** Reduce la foto a ~1024 px de lado mayor y la devuelve en JPEG base64 (sin prefijo). */
async function toSmallBase64(asset: ImagePicker.ImagePickerAsset): Promise<string> {
  const context = ImageManipulator.manipulate(asset.uri);
  if (Math.max(asset.width, asset.height) > MAX_SIDE) {
    context.resize(asset.width >= asset.height ? { width: MAX_SIDE } : { height: MAX_SIDE });
  }
  const rendered = await context.renderAsync();
  const result = await rendered.saveAsync({ format: SaveFormat.JPEG, compress: JPEG_QUALITY, base64: true });
  if (!result.base64) throw new Error('No se pudo preparar la foto.');
  return result.base64;
}

/**
 * "Foto de la nevera": aviso de privacidad, permiso, cámara o galería, reducción de la foto
 * y reconocimiento. `start` devuelve sin hacer nada si el usuario cancela en cualquier paso.
 */
export function useFridgePhoto() {
  const [phase, setPhase] = useState<PhotoPhase>('idle');
  const [matches, setMatches] = useState<PhotoMatch[]>([]);
  const [error, setError] = useState<string | null>(null);
  const run = useRef(0);

  const reset = useCallback(() => {
    run.current += 1;
    setPhase('idle');
    setMatches([]);
    setError(null);
  }, []);

  const start = useCallback(async (source: PhotoSource) => {
    if (!(await confirmPrivacy('foto'))) return;
    const id = ++run.current;
    try {
      let picked: ImagePicker.ImagePickerResult;
      if (source === 'camera') {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) {
          void dialog
            .confirm({
              title: 'Falta el permiso de la cámara',
              message: 'Actívalo en los ajustes del móvil para poder hacer fotos.',
              confirmText: 'Abrir ajustes',
              cancelText: 'Ahora no',
              mood: 'worried',
            })
            .then((open) => {
              if (open) void Linking.openSettings();
            });
          return;
        }
        picked = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 });
      } else {
        picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
      }
      if (picked.canceled || picked.assets.length === 0) return;

      setMatches([]);
      setError(null);
      setPhase('analyzing');
      const base64 = await toSmallBase64(picked.assets[0]);
      const found = await identifyFridgePhoto(base64);
      if (id !== run.current) return;
      setMatches(found);
      setPhase('done');
    } catch (e) {
      if (id !== run.current) return;
      setError(e instanceof Error ? e.message : 'No se pudo analizar la foto. Inténtalo de nuevo.');
      setPhase('error');
    }
  }, []);

  return { phase, matches, error, start, reset };
}
