import AsyncStorage from '@react-native-async-storage/async-storage';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { useCallback, useRef, useState } from 'react';
import { Linking } from 'react-native';

import { dialog } from '@/components/dialog/dialogBus';
import { identifyFridgePhoto } from '@/lib/data/photo';
import { readTicketOnPhone, readTicketWithGemini, type Ticket } from '@/lib/data/ticket';

const PRIVACY_KEY = 'al-gramo:foto-privacidad-aceptada';
const TICKET_PRIVACY_KEY = 'al-gramo:ticket-privacidad-aceptada';
/** Lado mayor de la foto: el texto pequeño de un ticket necesita más detalle, y en el móvil no hay que enviarla. */
const MAX_SIDE = { foto: 1024, ticketGemini: 2000, ticketPhone: 3000 };
const JPEG_QUALITY = 0.6;

/** Foto elegida, sin reducir. */
export type Photo = { uri: string; width: number; height: number };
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

/** Reduce la foto a `maxSide` px de lado mayor. */
async function shrink(photo: Photo, maxSide: number) {
  const context = ImageManipulator.manipulate(photo.uri);
  if (Math.max(photo.width, photo.height) > maxSide) {
    context.resize(photo.width >= photo.height ? { width: maxSide } : { height: maxSide });
  }
  return context.renderAsync();
}

/** La foto reducida, en JPEG base64 (sin prefijo). */
async function toSmallBase64(photo: Photo, maxSide: number): Promise<string> {
  const rendered = await shrink(photo, maxSide);
  const result = await rendered.saveAsync({ format: SaveFormat.JPEG, compress: JPEG_QUALITY, base64: true });
  if (!result.base64) throw new Error('No se pudo preparar la foto.');
  return result.base64;
}

/**
 * Hace o elige una foto y la lee con `read`. `start` devuelve sin hacer nada si el usuario cancela en
 * cualquier paso; `readAgain` lee la misma foto de otra forma. `confirm` pregunta antes de la foto.
 * `read` y `confirm` tienen que ser funciones estables (definidas fuera del componente).
 */
function usePhotoReader<T>(read: (photo: Photo) => Promise<T>, confirm?: () => Promise<boolean>) {
  const [phase, setPhase] = useState<PhotoPhase>('idle');
  const [result, setResult] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const run = useRef(0);
  const last = useRef<Photo | null>(null);

  const reset = useCallback(() => {
    run.current += 1;
    last.current = null;
    setPhase('idle');
    setResult(null);
    setError(null);
  }, []);

  const analyze = useCallback(async (photo: Photo, readPhoto: (photo: Photo) => Promise<T>) => {
    const id = ++run.current;
    last.current = photo;
    setResult(null);
    setError(null);
    setPhase('analyzing');
    try {
      const found = await readPhoto(photo);
      if (id !== run.current) return;
      setResult(found);
      setPhase('done');
    } catch (e) {
      if (id !== run.current) return;
      setError(errorText(e));
      setPhase('error');
    }
  }, []);

  const start = useCallback(async (source: PhotoSource) => {
    if (confirm && !(await confirm())) return;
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
      if (picked.canceled || picked.assets.length === 0 || id !== run.current) return;
      await analyze(picked.assets[0], read);
    } catch (e) {
      if (id !== run.current) return;
      setError(errorText(e));
      setPhase('error');
    }
  }, [read, confirm, analyze]);

  const readAgain = useCallback(
    async (readPhoto: (photo: Photo) => Promise<T>) => {
      if (last.current) await analyze(last.current, readPhoto);
    },
    [analyze],
  );

  return { phase, result, error, start, readAgain, reset };
}

const errorText = (e: unknown) =>
  e instanceof Error ? e.message : 'No se pudo analizar la foto. Inténtalo de nuevo.';

const readFridge = async (photo: Photo) => identifyFridgePhoto(await toSmallBase64(photo, MAX_SIDE.foto));

/** "Foto de la nevera": reconoce los alimentos de la foto. */
export const useFridgePhoto = () => usePhotoReader(readFridge, confirmPrivacy);

async function readOnPhone(photo: Photo): Promise<Ticket> {
  const rendered = await shrink(photo, MAX_SIDE.ticketPhone);
  return readTicketOnPhone((await rendered.saveAsync({ format: SaveFormat.JPEG, compress: 0.9 })).uri);
}

const readWithGemini = async (photo: Photo) => readTicketWithGemini(await toSmallBase64(photo, MAX_SIDE.ticketGemini));

/** Foto del ticket: la lee el móvil. Solo `sendToGemini` la envía a Google, y lo pregunta la primera vez. */
export function useTicketPhoto() {
  const { readAgain, ...photo } = usePhotoReader(readOnPhone);
  const sendToGemini = useCallback(async () => {
    if (await confirmPrivacy('ticket')) await readAgain(readWithGemini);
  }, [readAgain]);
  return { ...photo, sendToGemini };
}
