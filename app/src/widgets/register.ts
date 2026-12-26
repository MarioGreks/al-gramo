import { Platform } from 'react-native';
import { registerWidgetTaskHandler } from 'react-native-android-widget';

import { defineWidgetTask, refreshWidgets, savedWidgetData, startWidgetRefresh } from './refreshWidgets';
import { widgetView } from './views';

// Se registra al arrancar el código, sin pantallas: Android lo ejecuta también con la app cerrada.
if (Platform.OS === 'android') {
  defineWidgetTask();
  registerWidgetTaskHandler(async ({ widgetAction, widgetInfo, renderWidget }) => {
    if (widgetAction === 'WIDGET_DELETED' || widgetAction === 'WIDGET_CLICK') return;
    renderWidget(widgetView(widgetInfo, await savedWidgetData()));
    if (widgetAction === 'WIDGET_RESIZED') return;
    // Recién puesto, móvil reiniciado o app actualizada.
    await startWidgetRefresh();
    await refreshWidgets();
  });
}
