import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

/**
 * Recordatorio semanal del domingo: notificación LOCAL (no necesita servidor ni push).
 * Todo falla en silencio: si el sistema no lo permite (p. ej. Expo Go en algunos móviles),
 * el interruptor simplemente queda desactivado.
 */

const KEY = 'reminder.sunday';
export const CHANNEL_ID = 'recordatorios';
const IDENTIFIER = 'recordatorio-domingo';

/** En el calendario de notificaciones el domingo es el día 1. */
const SUNDAY = 1;
const HOUR = 18;

export const REMINDER_TITLE = '¿Preparamos el menú de la semana?';
export const REMINDER_BODY = 'Pucherito te ayuda en un minuto';

/** Ruta que se abre al tocar la notificación. */
export const REMINDER_ROUTE = '/';

type Stored = 'on' | 'off' | null;

async function readStored(): Promise<Stored> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw === 'on' || raw === 'off' ? raw : null;
  } catch {
    return null;
  }
}

async function writeStored(value: 'on' | 'off'): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, value);
  } catch {
    // Sin almacenamiento no se recuerda la preferencia.
  }
}

/** Si el usuario ya decidió (true) o es la primera vez (false). */
export async function hasReminderChoice(): Promise<boolean> {
  return (await readStored()) !== null;
}

/** Estado guardado del interruptor (desactivado si nunca se activó). */
export async function isReminderEnabled(): Promise<boolean> {
  return (await readStored()) === 'on';
}

export async function ensurePermission(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const asked = await Notifications.requestPermissionsAsync();
  return asked.granted;
}

async function schedule(): Promise<void> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Recordatorios',
      importance: AndroidImportance.DEFAULT,
    });
  }
  // Se cancela antes para no acumular avisos duplicados.
  await Notifications.cancelScheduledNotificationAsync(IDENTIFIER).catch(() => {});
  await Notifications.scheduleNotificationAsync({
    identifier: IDENTIFIER,
    content: { title: REMINDER_TITLE, body: REMINDER_BODY, data: { route: REMINDER_ROUTE } },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
      weekday: SUNDAY,
      hour: HOUR,
      minute: 0,
      channelId: CHANNEL_ID,
    },
  });
}

/** Activa el recordatorio pidiendo permiso si hace falta. Devuelve si ha quedado activo. */
export async function enableReminder(): Promise<boolean> {
  try {
    if (!(await ensurePermission())) {
      await writeStored('off');
      return false;
    }
    await schedule();
    await writeStored('on');
    return true;
  } catch {
    await writeStored('off');
    return false;
  }
}

/** Desactiva el recordatorio y cancela la notificación programada. */
export async function disableReminder(): Promise<void> {
  try {
    await Notifications.cancelScheduledNotificationAsync(IDENTIFIER);
  } catch {
    // Nada que cancelar o no disponible.
  }
  await writeStored('off');
}

/**
 * Primera vez con hogar: lo activa pidiendo permiso. Si se deniega queda desactivado
 * y no se vuelve a insistir. Si ya estaba activo, reprograma por si el sistema lo perdió.
 */
export async function ensureDefaultReminder(): Promise<void> {
  const stored = await readStored();
  if (stored === null) {
    await enableReminder();
  } else if (stored === 'on') {
    try {
      if ((await Notifications.getPermissionsAsync()).granted) await schedule();
    } catch {
      // Sin notificaciones disponibles: se ignora.
    }
  }
}
