import { useEffect, useRef, type ReactNode } from 'react';
import { Animated, Easing, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { USE_NATIVE_DRIVER, useReducedMotion, useTheme } from '../../theme';

/* ---------- FadeIn: content rises gently into place on mount ---------- */

export interface FadeInProps {
  children: ReactNode;
  delay?: number;
  /** Starting vertical offset (px). Negative values slide in from above. */
  offset?: number;
  /** Starting horizontal offset (px), for step-to-step transitions. */
  offsetX?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function FadeIn({ children, delay = 0, offset = 14, offsetX = 0, style, testID }: FadeInProps) {
  const reduced = useReducedMotion();
  const v = useRef(new Animated.Value(reduced ? 1 : 0)).current;

  useEffect(() => {
    if (reduced) {
      v.setValue(1);
      return undefined;
    }
    const anim = Animated.timing(v, {
      toValue: 1,
      duration: 380,
      delay,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: USE_NATIVE_DRIVER,
    });
    anim.start();
    return () => anim.stop();
  }, [delay, reduced, v]);

  const translateY = v.interpolate({ inputRange: [0, 1], outputRange: [offset, 0] });
  const translateX = v.interpolate({ inputRange: [0, 1], outputRange: [offsetX, 0] });
  return (
    <Animated.View testID={testID} style={[style, { opacity: v, transform: [{ translateY }, { translateX }] }]}>
      {children}
    </Animated.View>
  );
}

/* ---------- Celebration: a one-shot confetti burst behind a hero element ---------- */

const PIECES = 14;

export function Celebration({ size = 220 }: { size?: number }) {
  const t = useTheme();
  const reduced = useReducedMotion();
  const v = useRef(new Animated.Value(0)).current;
  const colors = [t.colors.accent, t.colors.primary, t.colors.successStrong, t.colors.tints[3]];

  useEffect(() => {
    if (reduced) return undefined;
    const anim = Animated.timing(v, {
      toValue: 1,
      duration: 1100,
      easing: Easing.out(Easing.quad),
      useNativeDriver: USE_NATIVE_DRIVER,
    });
    anim.start();
    return () => anim.stop();
  }, [reduced, v]);

  if (reduced) return null;
  const half = size / 2;
  return (
    <View pointerEvents="none" style={[styles.burst, { width: size, height: size, marginLeft: -half, marginTop: -half }]}>
      {Array.from({ length: PIECES }, (_, i) => {
        const angle = (i / PIECES) * Math.PI * 2;
        const dist = half * (0.7 + (i % 3) * 0.12);
        const tx = v.interpolate({ inputRange: [0, 1], outputRange: [0, Math.cos(angle) * dist] });
        const ty = v.interpolate({ inputRange: [0, 1], outputRange: [0, Math.sin(angle) * dist] });
        const opacity = v.interpolate({ inputRange: [0, 0.15, 0.75, 1], outputRange: [0, 1, 1, 0] });
        const rotate = v.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${(i % 2 === 0 ? 1 : -1) * 220}deg`] });
        const round = i % 3 === 0;
        return (
          <Animated.View
            key={i}
            style={[
              styles.piece,
              {
                left: half - 5,
                top: half - 5,
                backgroundColor: colors[i % colors.length],
                borderRadius: round ? 5 : 2,
                width: round ? 10 : 8,
                height: round ? 10 : 14,
                opacity,
                transform: [{ translateX: tx }, { translateY: ty }, { rotate }],
              },
            ]}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  burst: { position: 'absolute', left: '50%', top: '50%' },
  piece: { position: 'absolute' },
});
