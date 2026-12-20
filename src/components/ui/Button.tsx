import { ActivityIndicator, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme, useThemedStyles, type Theme } from '../../theme';
import type { HapticKind } from '../../platform/haptics';
import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';
import { PressableScale } from './PressableScale';

export type ButtonVariant =
  | 'primary'
  | 'indigo'
  | 'secondary'
  | 'outline'
  | 'ghost'
  | 'danger'
  | 'dangerSoft'
  | 'onHero';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps {
  label: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: IconName;
  iconRight?: IconName;
  disabled?: boolean;
  loading?: boolean;
  fullWidth?: boolean;
  haptic?: HapticKind;
  testID?: string;
  accessibilityLabel?: string;
  numberOfLines?: number;
  style?: StyleProp<ViewStyle>;
}

interface VariantLook {
  bg: string;
  fg: string;
  border: string;
  edge?: string;
}

function lookFor(variant: ButtonVariant, t: Theme): VariantLook {
  const c = t.colors;
  switch (variant) {
    case 'primary':
      return { bg: c.accent, fg: c.onAccent, border: c.accent, edge: c.accentShadow };
    case 'indigo':
      return { bg: c.hero, fg: c.onHero, border: c.hero };
    case 'secondary':
      return { bg: c.primarySoft, fg: c.onPrimarySoft, border: c.primarySoft };
    case 'outline':
      return { bg: c.surface, fg: c.text, border: c.border };
    case 'ghost':
      return { bg: 'transparent', fg: c.primary, border: 'transparent' };
    case 'danger':
      return { bg: c.emergency, fg: c.onEmergency, border: c.emergency };
    case 'dangerSoft':
      return { bg: c.emergencySoft, fg: c.emergencyText, border: c.emergency };
    case 'onHero':
      return { bg: c.heroTint, fg: c.onHero, border: 'transparent' };
  }
}

const HEIGHT: Record<ButtonSize, number> = { sm: 40, md: 50, lg: 58 };
const ICON: Record<ButtonSize, number> = { sm: 16, md: 19, lg: 21 };

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  iconRight,
  disabled,
  loading,
  fullWidth,
  haptic = 'light',
  testID,
  accessibilityLabel,
  numberOfLines,
  style,
}: ButtonProps) {
  const t = useTheme();
  const styles = useThemedStyles(createStyles);
  const look = lookFor(variant, t);
  const textVariant = size === 'lg' ? 'subheading' : 'label';

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      disabled={disabled || loading}
      onPress={onPress}
      haptic={haptic}
      testID={testID}
      style={[
        styles.base,
        {
          minHeight: HEIGHT[size],
          backgroundColor: look.bg,
          borderColor: look.border,
          borderBottomColor: look.edge ?? look.border,
          borderBottomWidth: look.edge ? 4 : 1.5,
          paddingHorizontal: size === 'sm' ? 14 : 20,
          paddingVertical: size === 'sm' ? 8 : 10,
          borderRadius: size === 'lg' ? t.radii.lg : t.radii.md,
        },
        fullWidth ? styles.full : null,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={look.fg} />
      ) : (
        <View style={styles.row}>
          {icon ? <Icon name={icon} size={ICON[size]} color={look.fg} /> : null}
          <AppText
            variant={textVariant}
            numberOfLines={numberOfLines}
            style={[styles.label, { color: look.fg, fontSize: size === 'sm' ? 14 : undefined }]}
          >
            {label}
          </AppText>
          {iconRight ? <Icon name={iconRight} size={ICON[size]} color={look.fg} /> : null}
        </View>
      )}
    </PressableScale>
  );
}

const createStyles = (_t: Theme) =>
  StyleSheet.create({
    base: {
      borderWidth: 1.5,
      alignItems: 'center',
      justifyContent: 'center',
    },
    full: { alignSelf: 'stretch' },
    row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, maxWidth: '100%' },
    label: { textAlign: 'center', flexShrink: 1 },
  });
