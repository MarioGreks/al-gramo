import { Ionicons } from '@expo/vector-icons';
import { Redirect, Tabs, type Href } from 'expo-router';

import { FontSize, FontWeight } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useSession } from '@/lib/session';

type IconName = keyof typeof Ionicons.glyphMap;

const tabs: { name: string; title: string; icon: IconName; iconActive: IconName }[] = [
  { name: 'index', title: 'Menú', icon: 'restaurant-outline', iconActive: 'restaurant' },
  { name: 'lista', title: 'Lista', icon: 'cart-outline', iconActive: 'cart' },
  { name: 'nevera', title: 'Nevera', icon: 'snow-outline', iconActive: 'snow' },
  { name: 'casa', title: 'Casa', icon: 'home-outline', iconActive: 'home' },
];

export default function TabsLayout() {
  const theme = useTheme();
  const { household } = useSession();
  if (!household) return <Redirect href={'/bienvenida' as Href} />;
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.primary,
        tabBarInactiveTintColor: theme.textSecondary,
        tabBarLabelStyle: { fontSize: FontSize.label, fontWeight: FontWeight.semibold },
        tabBarStyle: {
          backgroundColor: theme.surface,
          borderTopColor: theme.border,
          height: 72,
          paddingTop: 6,
          paddingBottom: 8,
        },
      }}>
      {tabs.map((t) => (
        <Tabs.Screen
          key={t.name}
          name={t.name}
          options={{
            title: t.title,
            tabBarIcon: ({ color, focused, size }) => (
              <Ionicons name={focused ? t.iconActive : t.icon} size={size + 4} color={color as string} />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
