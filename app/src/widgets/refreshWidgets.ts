import AsyncStorage from '@react-native-async-storage/async-storage';
import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';
import { getWidgetInfo, requestWidgetUpdate } from 'react-native-android-widget';

import type { WidgetData } from '@/lib/widgetView';

import { loadWidgetData } from './loadWidgetData';
import { LIST_WIDGET, TODAY_WIDGET, widgetView } from './views';

const TASK = 'refrescar-widgets';
const DATA_KEY = 'algramo.widgets';
const NAMES = [TODAY_WIDGET, LIST_WIDGET];
/** Lo mínimo que admite Android; él decide cuándo se ejecuta de verdad. */
const EVERY_MINUTES = 15;
/** Android corta la tarea a los 30 s; una descarga colgada no puede bloquear las siguientes. */
const MAX_LOAD_MS = 20_000;

/** Últimos datos guardados, para dibujar sin esperar a la red. */
export async function savedWidgetData(): Promise<WidgetData | null> {
  try {
    return JSON.parse((await AsyncStorage.getItem(DATA_KEY)) ?? 'null') as WidgetData | null;
  } catch {
    return null;
  }
}

async function run(): Promise<void> {
  try {
    const placed = (await Promise.all(NAMES.map((name) => getWidgetInfo(name)))).flat();
    if (placed.length === 0) {
      if (await TaskManager.isTaskRegisteredAsync(TASK)) await BackgroundTask.unregisterTaskAsync(TASK);
      return;
    }
    // Sin conexión se queda lo guardado, con su hora.
    const tooLong = new Promise<undefined>((resolve) => setTimeout(() => resolve(undefined), MAX_LOAD_MS));
    const data = await Promise.race([loadWidgetData().catch(() => undefined), tooLong]);
    if (data !== undefined) await AsyncStorage.setItem(DATA_KEY, JSON.stringify(data));
    const shown = data === undefined ? await savedWidgetData() : data;
    await Promise.all(
      NAMES.map((widgetName) => requestWidgetUpdate({ widgetName, renderWidget: (info) => widgetView(info, shown) })),
    );
  } catch (e) {
    console.warn('No se pudieron refrescar los widgets', e);
  }
}

let current: Promise<void> = Promise.resolve();

/** Descarga los datos y redibuja los widgets puestos en la pantalla de inicio. Nunca lanza; no se solapan. */
export function refreshWidgets(): Promise<void> {
  if (Platform.OS !== 'android') return current;
  current = current.then(run);
  return current;
}

/** Empieza a refrescar en segundo plano; `run` lo para cuando no queda ningún widget. */
export async function startWidgetRefresh(): Promise<void> {
  await BackgroundTask.registerTaskAsync(TASK, { minimumInterval: EVERY_MINUTES }).catch((e) =>
    console.warn('Sin refresco de widgets en segundo plano', e),
  );
}

export function defineWidgetTask(): void {
  TaskManager.defineTask(TASK, async () => {
    await refreshWidgets();
    return BackgroundTask.BackgroundTaskResult.Success;
  });
}
