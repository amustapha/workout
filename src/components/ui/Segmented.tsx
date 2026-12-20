import { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { SPRING, USE_NATIVE_DRIVER, useReducedMotion, useTheme, useThemedStyles, type Theme } from '../../theme';
import { AppText } from './AppText';
import { PressableScale } from './PressableScale';

export interface SegmentOption<K extends string> {
  id: K;
  label: string;
  hint?: string;
  testID?: string;
}

export interface SegmentedProps<K extends string> {
  options: ReadonlyArray<SegmentOption<K>>;
  value: K | undefined;
  onChange: (id: K) => void;
  accessibilityLabel?: string;
  testID?: string;
}

/** Segmented control with a springy sliding thumb. */
export function Segmented<K extends string>({ options, value, onChange, accessibilityLabel, testID }: SegmentedProps<K>) {
  const t = useTheme();
  const styles = useThemedStyles(createStyles);
  const reduced = useReducedMotion();
  const [w, setW] = useState(0);
  const index = options.findIndex((o) => o.id === value);
  const x = useRef(new Animated.Value(Math.max(0, index))).current;
  const segW = options.length > 0 ? (w - 8) / options.length : 0;

  useEffect(() => {
    if (index < 0) return;
    if (reduced) {
      x.setValue(index);
      return;
    }
    Animated.spring(x, { toValue: index, useNativeDriver: USE_NATIVE_DRIVER, ...SPRING }).start();
  }, [index, reduced, x]);

  const onLayout = (e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width);
  const translateX = x.interpolate({ inputRange: [0, Math.max(1, options.length - 1)], outputRange: [0, segW * Math.max(1, options.length - 1)] });

  return (
    <View style={styles.track} onLayout={onLayout} accessibilityRole="radiogroup" accessibilityLabel={accessibilityLabel} testID={testID}>
      {index >= 0 && segW > 0 ? (
        <Animated.View style={[styles.thumb, { width: segW, transform: [{ translateX }] }]} />
      ) : null}
      {options.map((o) => {
        const on = o.id === value;
        return (
          <PressableScale
            key={o.id}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            onPress={() => onChange(o.id)}
            haptic="selection"
            scaleTo={0.95}
            testID={o.testID}
            style={styles.seg}
          >
            <AppText variant="label" numberOfLines={1} style={{ color: on ? t.colors.onPrimarySoft : t.colors.text }}>
              {o.label}
            </AppText>
            {o.hint ? (
              <AppText variant="caption" color="textMuted" numberOfLines={1}>
                {o.hint}
              </AppText>
            ) : null}
          </PressableScale>
        );
      })}
    </View>
  );
}

const createStyles = (t: Theme) =>
  StyleSheet.create({
    track: {
      flexDirection: 'row',
      padding: 4,
      borderRadius: t.radii.lg,
      backgroundColor: t.colors.surfaceMuted,
    },
    thumb: {
      position: 'absolute',
      top: 4,
      bottom: 4,
      left: 4,
      borderRadius: t.radii.md,
      backgroundColor: t.colors.surface,
      borderWidth: 2,
      borderColor: t.colors.primary,
    },
    seg: { flex: 1, minHeight: 52, alignItems: 'center', justifyContent: 'center', paddingVertical: 6, paddingHorizontal: 4, gap: 1 },
  });
