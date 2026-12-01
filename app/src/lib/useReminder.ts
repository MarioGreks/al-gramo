import { router, type Href } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { useCallback, useEffect, useState } from 'react';

import { areMealRemindersEnabled, setMealRemindersEnabled, syncMealReminders } from '@/lib/mealReminders';
import { useSession } from '@/lib/session';

import {
  disableReminder,
  enableReminder,
  ensureDefaultReminder,
  isReminderEnabled,
  REMINDER_ROUTE,
} from '@/lib/reminder';

let handlerSet = false;

/** Muestra la notificación también con la app abierta (se instala una sola vez). */
function setupHandler() {
  if (handlerSet) return;
  handlerSet = true;
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: false,
        shouldSetBadge: false,
      }),
    });
  } catch {
    // Sin soporte de notificaciones.
  }
}

/** Termina cuando se ha decidido el estado inicial del recordatorio (primera vez con hogar). */
let setupDone: Promise<void> | null = null;

/** Lanza (una sola vez) la decisión inicial; la llaman las pestañas y el interruptor de Casa. */
function startSetup(): Promise<void> {
  setupDone ??= ensureDefaultReminder().catch(() => {});
  return setupDone;
}

let lastHandled: string | null = null;

function openMenu(response: Notifications.NotificationResponse | null) {
  if (!response) return;
  const id = response.notification.request.identifier + String(response.notification.date);
  if (id === lastHandled) return;
  lastHandled = id;
  router.navigate((response.notification.request.content.data?.route ?? REMINDER_ROUTE) as Href);
}

/**
 * Se usa una vez dentro de las pestañas (solo hay pestañas si hay hogar):
 * activa el recordatorio la primera vez y abre el Menú al tocar la notificación.
 */
export function useReminderSetup(householdId?: string) {
  useEffect(() => {
    setupHandler();
    // Los avisos de comidas se reprograman cuando ya se ha pedido el permiso (primera vez).
    void startSetup().then(() => { if (householdId) void syncMealReminders(householdId); });
    let sub: { remove: () => void } | undefined;
    try {
      void Notifications.getLastNotificationResponseAsync().then(openMenu).catch(() => {});
      sub = Notifications.addNotificationResponseReceivedListener(openMenu);
    } catch {
      // Sin soporte de notificaciones.
    }
    return () => sub?.remove();
  }, [householdId]);
}

/** Estado del interruptor «Recordatorio del domingo» en Casa. */
export function useReminderSwitch() {
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    let alive = true;
    void startSetup().then(isReminderEnabled).then((v) => alive && setEnabled(v));
    return () => {
      alive = false;
    };
  }, []);

  const toggle = useCallback(async (next: boolean) => {
    if (next) {
      setEnabled(await enableReminder());
    } else {
      setEnabled(false);
      await disableReminder();
    }
  }, []);

  return { enabled, toggle };
}

/** Estado del interruptor «Avisos de comidas» en Casa. */
export function useMealRemindersSwitch() {
  const { household } = useSession();
  const householdId = household?.id;
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    let alive = true;
    void startSetup().then(areMealRemindersEnabled).then((v) => alive && setEnabled(v));
    return () => {
      alive = false;
    };
  }, []);

  const toggle = useCallback(
    async (next: boolean) => {
      const on = await setMealRemindersEnabled(next);
      setEnabled(on);
      if (on && householdId) await syncMealReminders(householdId);
    },
    [householdId],
  );

  return { enabled, toggle };
}
