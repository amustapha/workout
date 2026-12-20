import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme, useThemedStyles, type Theme } from '../../theme';
import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';
import { PressableScale } from './PressableScale';

export interface ChoiceCardProps {
  title: string;
  subtitle?: string;
  selected: boolean;
  onPress: () => void;
  icon?: IconName;
  /** Index into the palette's tint list for the icon bubble. */
  tint?: 0 | 1 | 2 | 3;
  role?: 'radio' | 'checkbox';
  testID?: string;
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
}

/** Large tappable option card with an icon bubble and a check mark that pops in when chosen. */
export function ChoiceCard({
  title,
  subtitle,
  selected,
  onPress,
  icon,
  tint = 0,
  role = 'radio',
  testID,
  children,
  style,
}: ChoiceCardProps) {
  const t = useTheme();
  const styles = useThemedStyles(createStyles);
  return (
    <PressableScale
      accessibilityRole={role}
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      haptic="selection"
      scaleTo={0.97}
      testID={testID}
      style={[styles.card, selected ? styles.selected : null, style]}
    >
      <View style={styles.row}>
        {icon ? (
          <View style={[styles.bubble, { backgroundColor: t.colors.tints[tint] }]}>
            <Icon name={icon} size={22} color={t.colors.text} />
          </View>
        ) : null}
        <View style={styles.text}>
          <AppText variant="subheading" color={selected ? 'onPrimarySoft' : 'text'}>
            {title}
          </AppText>
          {subtitle ? (
            <AppText variant="small" color="textMuted">
              {subtitle}
            </AppText>
          ) : null}
        </View>
        <View style={[styles.check, selected ? styles.checkOn : null]}>
          {selected ? <Icon name="check" size={16} color={t.colors.onPrimary} strokeWidth={3} /> : null}
        </View>
      </View>
      {children}
    </PressableScale>
  );
}

const createStyles = (t: Theme) =>
  StyleSheet.create({
    card: {
      minHeight: 64,
      paddingHorizontal: 14,
      paddingVertical: 12,
      borderRadius: t.radii.lg,
      borderWidth: 2,
      borderColor: t.colors.border,
      backgroundColor: t.colors.surface,
      justifyContent: 'center',
      gap: 10,
    },
    selected: { borderColor: t.colors.primary, backgroundColor: t.colors.primarySoft },
    row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    bubble: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
    text: { flex: 1, gap: 2 },
    check: {
      width: 26,
      height: 26,
      borderRadius: 13,
      borderWidth: 2,
      borderColor: t.colors.borderStrong,
      alignItems: 'center',
      justifyContent: 'center',
    },
    checkOn: { backgroundColor: t.colors.primary, borderColor: t.colors.primary },
  });
