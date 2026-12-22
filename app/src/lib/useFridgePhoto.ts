import AsyncStorage from '@react-native-async-storage/async-storage';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { useCallback, useRef, useState } from 'react';
import { Linking } from 'react-native';

import { dialog } from '@/components/dialog/dialogBus';
import { identifyFridgePhoto } from '@/lib/data/photo';

const PRIVACY_KEY = 'al-gramo:foto-privacidad-aceptada';
const TICKET_PRIVACY_KEY = 'al-gramo:ticket-privacidad-aceptada';
/** Lado mayor de la foto enviada: el texto pequeño de un ticket necesita más detalle. */
const MAX_SIDE = { foto: 1024, ticket: 2000 };
const JPEG_QUALITY = 0.6;

export type PhotoSource = 'camera' | 'library';
export type PhotoPhase = 'idle' | 'analyzing' | 'done' | 'error';

/**
 * Pregunta (solo la primera vez) si el usuario acepta enviar la foto o el audio a Google. Foto y
 * audio comparten la respuesta; el ticket pregunta aparte porque puede llevar datos personales.
 */
export async function confirmPrivacy(what: 'foto' | 'audio' | 'ticket' = 'foto'): Promise<boolean> {
  const key = what === 'ticket' ? TICKET_PRIVACY_KEY : PRIVACY_KEY;
  try {
    if ((await AsyncStorage.getItem(key)) === '1') return true;
  } catch {
    // Si no se puede leer, se vuelve a preguntar.
  }
  const accepted = await dialog.confirm({
    title: what === 'audio' ? 'Antes de grabar' : 'Antes de la foto',
    message: `${what === 'audio' ? 'El audio' : 'La foto'} se envía a Google (Gemini) para reconocer ${what === 'ticket' ? 'la compra. Tapa los datos de la tarjeta o del cliente si salen' : 'los alimentos'}. En el plan gratuito, Google puede usarlo para mejorar sus productos. ¿Seguimos?`,
    confirmText: 'Aceptar',
    mood: 'thinking',
  });
  if (accepted) await AsyncStorage.setItem(key, '1').catch(() => {});
  return accepted;
}

/** Reduce la foto a `maxSide` px de lado mayor y la devuelve en JPEG base64 (sin prefijo). */
async function toSmallBase64(asset: ImagePicker.ImagePickerAsset, maxSide: number): Promise<string> {
  const context = ImageManipulator.manipulate(asset.uri);
  if (Math.max(asset.width, asset.height) > maxSide) {
    context.resize(asset.width >= asset.height ? { width: maxSide } : { height: maxSide });
  }
  const rendered = await context.renderAsync();
  const result = await rendered.saveAsync({ format: SaveFormat.JPEG, compress: JPEG_QUALITY, base64: true });
  if (!result.base64) throw new Error('No se pudo preparar la foto.');
  return result.base64;
}

/**
 * Foto para la IA: aviso de privacidad, permiso, cámara o galería, reducción de la foto y lectura
 * con `read`. `start` devuelve sin hacer nada si el usuario cancela en cualquier paso.
 * `read` tiene que ser una función estable (definida fuera del componente).
 */
export function usePhotoReader<T>(what: 'foto' | 'ticket', read: (base64: string) => Promise<T>) {
  const [phase, setPhase] = useState<PhotoPhase>('idle');
  const [result, setResult] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const run = useRef(0);

  const reset = useCallback(() => {
    run.current += 1;
    setPhase('idle');
    setResult(null);
    setError(null);
  }, []);

  const start = useCallback(async (source: PhotoSource) => {
    if (!(await confirmPrivacy(what))) return;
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

      setResult(null);
      setError(null);
      setPhase('analyzing');
      const base64 = await toSmallBase64(picked.assets[0], MAX_SIDE[what]);
      const found = await read(base64);
      if (id !== run.current) return;
      setResult(found);
      setPhase('done');
    } catch (e) {
      if (id !== run.current) return;
      setError(e instanceof Error ? e.message : 'No se pudo analizar la foto. Inténtalo de nuevo.');
      setPhase('error');
    }
  }, [what, read]);

  return { phase, result, error, start, reset };
}

/** "Foto de la nevera": reconoce los alimentos de la foto. */
export const useFridgePhoto = () => usePhotoReader('foto', identifyFridgePhoto);
