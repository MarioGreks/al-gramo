import { Ionicons } from '@expo/vector-icons';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { Radius } from '@/constants/theme';
import { fs, fsm } from '@/lib/fontScale';
import { useTheme } from '@/hooks/use-theme';

type IconName = keyof typeof Ionicons.glyphMap;

/** Pestañas de la barra: nombre de ruta, etiqueta e iconos (contorno / relleno). */
export const TAB_ITEMS: { name: string; title: string; icon: IconName; iconActive: IconName }[] = [
  { name: 'index', title: 'Menú', icon: 'restaurant-outline', iconActive: 'restaurant' },
  { name: 'lista', title: 'Lista', icon: 'cart-outline', iconActive: 'cart' },
  { name: 'nevera', title: 'Nevera', icon: 'snow-outline', iconActive: 'snow' },
  { name: 'casa', title: 'Casa', icon: 'home-outline', iconActive: 'home' },
];

const BAR_PADDING = 4;
/** Altura total de la barra flotante (alto táctil de cada pestaña = alto - 2 * relleno). */
export const TAB_BAR_HEIGHT = fsm(68);
export const TAB_BAR_SIDE_MARGIN = 16;
export const TAB_BAR_BOTTOM_MARGIN = 12;

const SPRING = { damping: 22, stiffness: 240, mass: 0.9 };

type ItemProps = {
  title: string;
  icon: IconName;
  iconActive: IconName;
  focused: boolean;
  reduceMotion: boolean;
  onPress: () => void;
  onLongPress: () => void;
  testID?: string;
};

function TabItem({ title, icon, iconActive, focused, reduceMotion, onPress, onLongPress, testID }: ItemProps) {
  const theme = useTheme();
  const scale = useSharedValue(focused ? 1.12 : 1);

  useEffect(() => {
    const target = focused ? 1.12 : 1;
    scale.value = reduceMotion ? target : withSpring(target, SPRING);
  }, [focused, reduceMotion, scale]);

  const iconStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const color = focused ? theme.primary : theme.textSecondary;

  return (
    <Pressable
      role="tab"
      accessibilityLabel={title}
      accessibilityState={{ selected: focused }}
      testID={testID}
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => [styles.item, { opacity: pressed ? 0.6 : 1 }]}>
      <Animated.View style={iconStyle}>
        <Ionicons name={focused ? iconActive : icon} size={fsm(28)} color={color} />
      </Animated.View>
      <Text style={[styles.label, { color, fontWeight: focused ? '700' : '600' }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
        {title}
      </Text>
    </Pressable>
  );
}

/** Barra inferior flotante con una píldora que se desliza hasta la pestaña activa. */
export function TabBar({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const [innerWidth, setInnerWidth] = useState(0);
  const itemWidth = innerWidth / state.routes.length;
  const offset = useSharedValue(state.index * itemWidth);

  useEffect(() => {
    const target = state.index * itemWidth;
    offset.value = reduceMotion || innerWidth === 0 ? target : withSpring(target, SPRING);
  }, [state.index, itemWidth, innerWidth, reduceMotion, offset]);

  const pillStyle = useAnimatedStyle(() => ({ transform: [{ translateX: offset.value }] }));

  const onLayout = (e: LayoutChangeEvent) => setInnerWidth(e.nativeEvent.layout.width);

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.wrapper,
        { left: TAB_BAR_SIDE_MARGIN, right: TAB_BAR_SIDE_MARGIN, bottom: TAB_BAR_BOTTOM_MARGIN + insets.bottom },
      ]}>
      <View style={[styles.bar, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <View role="tablist" style={styles.inner} onLayout={onLayout}>
          {innerWidth > 0 ? (
            <Animated.View
              pointerEvents="none"
              style={[styles.pill, { width: itemWidth, backgroundColor: theme.primarySoft }, pillStyle]}
            />
          ) : null}
          {state.routes.map((route, index) => {
            const item = TAB_ITEMS.find((t) => t.name === route.name);
            const options = descriptors[route.key].options;
            const title = item?.title ?? (typeof options.title === 'string' ? options.title : route.name);
            const focused = state.index === index;
            return (
              <TabItem
                key={route.key}
                title={title}
                icon={item?.icon ?? 'ellipse-outline'}
                iconActive={item?.iconActive ?? 'ellipse'}
                focused={focused}
                reduceMotion={reduceMotion}
                testID={options.tabBarButtonTestID}
                onPress={() => {
                  const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                  if (!focused && !event.defaultPrevented) navigateToTab(route.key);
                }}
                onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
              />
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { position: 'absolute' },
  bar: {
    height: TAB_BAR_HEIGHT,
    borderRadius: 28,
    borderWidth: StyleSheet.hairlineWidth * 2,
    padding: BAR_PADDING,
    elevation: 8,
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
  },
  inner: { flex: 1, flexDirection: 'row' },
  pill: { position: 'absolute', top: 0, bottom: 0, left: 0, borderRadius: Radius.lg },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2, minHeight: fsm(56) },
  label: { fontSize: fs(13) },
});
