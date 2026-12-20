import { useEffect, useRef } from 'react';
import { Animated } from 'react-native';
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '../../src/components/ui/Icon';
import { SPRING, USE_NATIVE_DRIVER, useReducedMotion, useTheme } from '../../src/theme';

function TabIcon({ name, color, focused }: { name: IconName; color: string; focused: boolean }) {
  const reduced = useReducedMotion();
  const scale = useRef(new Animated.Value(focused ? 1.12 : 1)).current;
  useEffect(() => {
    const to = focused ? 1.12 : 1;
    if (reduced) {
      scale.setValue(to);
      return;
    }
    Animated.spring(scale, { toValue: to, useNativeDriver: USE_NATIVE_DRIVER, ...SPRING }).start();
  }, [focused, reduced, scale]);
  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <Icon name={name} size={24} color={color} strokeWidth={focused ? 2.6 : 2.1} />
    </Animated.View>
  );
}

const TAB_BAR_CONTENT_HEIGHT = 68;

export default function TabsLayout() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        animation: 'fade',
        sceneStyle: { backgroundColor: t.colors.bg },
        tabBarActiveTintColor: t.colors.primary,
        tabBarInactiveTintColor: t.colors.textMuted,
        tabBarLabelStyle: { fontFamily: t.fonts.extrabold, fontSize: 12 },
        tabBarStyle: {
          backgroundColor: t.colors.surface,
          borderTopColor: t.colors.border,
          height: TAB_BAR_CONTENT_HEIGHT + insets.bottom,
          paddingTop: 6,
          paddingBottom: insets.bottom + 6,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Today',
          tabBarButtonTestID: 'tab-today',
          tabBarIcon: ({ color, focused }) => <TabIcon name="sun" color={String(color)} focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="customize"
        options={{
          title: 'Plan',
          tabBarButtonTestID: 'tab-plan',
          tabBarIcon: ({ color, focused }) => <TabIcon name="calendar" color={String(color)} focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="moves"
        options={{
          title: 'Moves',
          tabBarButtonTestID: 'tab-moves',
          tabBarIcon: ({ color, focused }) => <TabIcon name="stretch" color={String(color)} focused={focused} />,
        }}
      />
    </Tabs>
  );
}
