import { useRef, type ReactNode } from 'react';
import {
  Animated,
  Pressable,
  type GestureResponderEvent,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { triggerHaptic, type HapticKind } from '../../platform/haptics';
import { SPRING, USE_NATIVE_DRIVER, useReducedMotion } from '../../theme';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export interface PressableScaleProps extends Omit<PressableProps, 'style' | 'children'> {
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
  /** Scale reached while pressed. */
  scaleTo?: number;
  /** Haptic fired on press (no-op on web). */
  haptic?: HapticKind;
}

/** Pressable that squishes on touch with a spring and settles back on release. */
export function PressableScale({
  style,
  children,
  scaleTo = 0.96,
  haptic,
  disabled,
  onPressIn,
  onPressOut,
  onPress,
  ...rest
}: PressableScaleProps) {
  const reduced = useReducedMotion();
  const scale = useRef(new Animated.Value(1)).current;

  const springTo = (toValue: number) => {
    if (reduced) return;
    Animated.spring(scale, { toValue, useNativeDriver: USE_NATIVE_DRIVER, ...SPRING }).start();
  };

  return (
    <AnimatedPressable
      {...rest}
      disabled={disabled}
      accessibilityState={{ disabled: Boolean(disabled), ...rest.accessibilityState }}
      onPressIn={(e: GestureResponderEvent) => {
        springTo(scaleTo);
        onPressIn?.(e);
      }}
      onPressOut={(e: GestureResponderEvent) => {
        springTo(1);
        onPressOut?.(e);
      }}
      onPress={(e: GestureResponderEvent) => {
        if (haptic) void triggerHaptic(haptic);
        onPress?.(e);
      }}
      style={[style, { transform: [{ scale }] }, disabled ? { opacity: 0.45 } : null]}
    >
      {children}
    </AnimatedPressable>
  );
}
