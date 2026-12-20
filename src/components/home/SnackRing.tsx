import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { COLORS } from '../onboarding/theme';

export interface SnackRingProps {
  done: number;
  total: number;
  size?: number;
}

export function SnackRing({ done, total, size = 96 }: SnackRingProps) {
  const stroke = 10;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const frac = total > 0 ? Math.min(1, done / total) : 0;
  return (
    <View
      style={{ width: size, height: size }}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`${done} of ${total} snacks completed today`}
      testID="snack-ring"
    >
      <Svg width={size} height={size}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={COLORS.borderSubtle} strokeWidth={stroke} fill="none" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={COLORS.primaryBorder}
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={`${c * frac} ${c}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <View style={styles.label} pointerEvents="none">
        <Text style={styles.text}>{`${done}/${total}`}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  label: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, alignItems: 'center', justifyContent: 'center' },
  text: { fontSize: 20, fontWeight: '800', color: COLORS.text },
});
