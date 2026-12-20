import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme, useThemedStyles, type Theme } from '../../theme';
import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';
import { PressableScale } from './PressableScale';

export interface ChipProps {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: IconName;
  /** Shows a check mark while selected (multi-select lists). */
  showCheck?: boolean;
  size?: 'sm' | 'md';
  disabled?: boolean;
  role?: 'button' | 'radio' | 'checkbox' | 'tab';
  testID?: string;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

export function Chip({
  label,
  selected = false,
  onPress,
  icon,
  showCheck,
  size = 'md',
  disabled,
  role = 'button',
  testID,
  accessibilityLabel,
  style,
}: ChipProps) {
  const t = useTheme();
  const styles = useThemedStyles(createStyles);
  const fg = selected ? t.colors.onPrimarySoft : t.colors.text;
  const state = role === 'checkbox' || role === 'radio' ? { checked: selected } : { selected };
  const leading = showCheck && selected ? 'check' : icon;

  return (
    <PressableScale
      accessibilityRole={role}
      accessibilityState={state}
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      disabled={disabled}
      haptic="selection"
      scaleTo={0.94}
      testID={testID}
      style={[styles.base, size === 'sm' ? styles.sm : styles.md, selected ? styles.selected : null, style]}
    >
      <View style={styles.row}>
        {leading ? <Icon name={leading} size={size === 'sm' ? 14 : 17} color={fg} strokeWidth={2.6} /> : null}
        <AppText variant={size === 'sm' ? 'caption' : 'label'} style={[styles.label, { color: fg }]}>
          {label}
        </AppText>
      </View>
    </PressableScale>
  );
}

const createStyles = (t: Theme) =>
  StyleSheet.create({
    base: {
      maxWidth: '100%',
      flexShrink: 1,
      borderRadius: t.radii.pill,
      borderWidth: 2,
      borderColor: t.colors.border,
      backgroundColor: t.colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    md: { minHeight: 44, paddingHorizontal: 16, paddingVertical: 9 },
    sm: { minHeight: 36, paddingHorizontal: 12, paddingVertical: 6 },
    selected: { borderColor: t.colors.primary, backgroundColor: t.colors.primarySoft },
    row: { flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: '100%' },
    label: { flexShrink: 1, textAlign: 'center' },
  });
