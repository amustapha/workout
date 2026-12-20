import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { useTheme, useReducedMotion } from '../../theme';

export interface ProgressRingProps {
  /** 0..1 */
  progress: number;
  size?: number;
  stroke?: number;
  color?: string;
  trackColor?: string;
  /** Fill of the inner disc. */
  fill?: string;
  /** Animate changes (fill-up on mount, smooth steps after). */
  animate?: boolean;
  durationMs?: number;
  accessibilityLabel?: string;
  testID?: string;
  children?: ReactNode;
}

export function ProgressRing({
  progress,
  size = 72,
  stroke = 10,
  color,
  trackColor,
  fill = 'none',
  animate = true,
  durationMs = 900,
  accessibilityLabel,
  testID,
  children,
}: ProgressRingProps) {
  const t = useTheme();
  const reduced = useReducedMotion();
  const target = Math.min(1, Math.max(0, Number.isFinite(progress) ? progress : 0));
  const anim = useRef(new Animated.Value(animate && !reduced ? 0 : target)).current;
  const [shown, setShown] = useState(animate && !reduced ? 0 : target);

  useEffect(() => {
    const id = anim.addListener(({ value }) => setShown(value));
    return () => anim.removeListener(id);
  }, [anim]);

  useEffect(() => {
    if (!animate || reduced) {
      anim.setValue(target);
      setShown(target);
      return;
    }
    Animated.timing(anim, {
      toValue: target,
      duration: durationMs,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [anim, animate, durationMs, reduced, target]);

  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const mid = size / 2;

  return (
    <View
      accessible={Boolean(accessibilityLabel)}
      accessibilityRole={accessibilityLabel ? 'progressbar' : undefined}
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(target * 100) }}
      testID={testID}
      style={{ width: size, height: size }}
    >
      <Svg width={size} height={size}>
        <Circle cx={mid} cy={mid} r={r} stroke={trackColor ?? t.colors.surfaceSunken} strokeWidth={stroke} fill={fill} />
        {shown > 0.001 ? (
          <Circle
            cx={mid}
            cy={mid}
            r={r}
            stroke={color ?? t.colors.primary}
            strokeWidth={stroke}
            strokeLinecap="round"
            fill="none"
            strokeDasharray={`${c * shown} ${c}`}
            transform={`rotate(-90 ${mid} ${mid})`}
          />
        ) : null}
      </Svg>
      {children ? (
        <View style={styles.center} pointerEvents="none">
          {children}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
});
