import { useTheme } from '../../theme';
import { AppText } from '../ui/AppText';
import { ProgressRing } from '../ui/ProgressRing';

export interface SnackRingProps {
  done: number;
  total: number;
  size?: number;
}

export function SnackRing({ done, total, size = 88 }: SnackRingProps) {
  const t = useTheme();
  return (
    <ProgressRing
      progress={total > 0 ? done / total : 0}
      size={size}
      stroke={11}
      color={t.colors.accent}
      trackColor={t.colors.surfaceSunken}
      accessibilityLabel={`${done} of ${total} snacks completed today`}
      testID="snack-ring"
    >
      <AppText variant="heading">{`${done}/${total}`}</AppText>
    </ProgressRing>
  );
}
