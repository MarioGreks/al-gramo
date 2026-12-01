import { Easing } from 'react-native';
import { Redirect, type Href } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TAB_BAR_BOTTOM_MARGIN, TAB_BAR_HEIGHT, TAB_ITEMS, TabBar } from '@/components/TabBar';
import { useTheme } from '@/hooks/use-theme';
import { useReminderSetup } from '@/lib/useReminder';
import { useSession } from '@/lib/session';

/** Aire entre el contenido y la barra flotante. */
const CONTENT_GAP = 8;

export default function TabsLayout() {
  const { household } = useSession();
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  useReminderSetup(household?.id);
  if (!household) return <Redirect href={'/bienvenida' as Href} />;
  return (
    <Tabs
      key={household.id}
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{
        headerShown: false,
        // Transición nativa de React Navigation 7: desplazamiento corto + fundido.
        // Fundido con frenado suave: sin desplazamiento lateral, que en móviles modestos se nota brusco.
        animation: 'fade',
        // Todas las pestañas se montan al entrar (sin montar en mitad de la animación)
        // y las que no se ven se congelan para no gastar trabajo mientras tanto.
        lazy: false,
        freezeOnBlur: true,
        transitionSpec: { animation: 'timing', config: { duration: 180, easing: Easing.out(Easing.cubic) } },
        // La barra flota sobre el contenido: se deja su hueco en cada pantalla.
        sceneStyle: { backgroundColor: theme.background, paddingBottom: TAB_BAR_HEIGHT + TAB_BAR_BOTTOM_MARGIN + insets.bottom + CONTENT_GAP },
      }}>
      {TAB_ITEMS.map((t) => (
        <Tabs.Screen key={t.name} name={t.name} options={{ title: t.title }} />
      ))}
    </Tabs>
  );
}
