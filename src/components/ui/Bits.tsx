import { useEffect, useRef, type ReactNode } from 'react';
import { Animated, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { SPRING, USE_NATIVE_DRIVER, useReducedMotion, useTheme, useThemedStyles, type Theme } from '../../theme';
import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';
import { PressableScale } from './PressableScale';

/* ---------- Pill: small non-interactive tag ---------- */

export interface PillProps {
  label: string;
  tone?: 'muted' | 'primary' | 'accent' | 'success' | 'warning' | 'onHero';
  icon?: IconName;
  testID?: string;
}

export function Pill({ label, tone = 'muted', icon, testID }: PillProps) {
  const t = useTheme();
  const c = t.colors;
  const looks = {
    muted: { bg: c.surfaceMuted, fg: c.textSecondary },
    primary: { bg: c.primarySoft, fg: c.onPrimarySoft },
    accent: { bg: c.accentSoft, fg: c.onAccentSoft },
    success: { bg: c.successSoft, fg: c.success },
    warning: { bg: c.warningSoft, fg: c.warning },
    onHero: { bg: c.heroTint, fg: c.onHero },
  } as const;
  const look = looks[tone];
  return (
    <View testID={testID} style={[bitStyles.pill, { backgroundColor: look.bg }]}>
      {icon ? <Icon name={icon} size={13} color={look.fg} strokeWidth={2.6} /> : null}
      <AppText variant="caption" style={[bitStyles.pillText, { color: look.fg }]}>
        {label}
      </AppText>
    </View>
  );
}

/* ---------- SectionHeader ---------- */

export interface SectionHeaderProps {
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
  actionTestID?: string;
}

export function SectionHeader({ title, subtitle, actionLabel, onAction, actionTestID }: SectionHeaderProps) {
  const t = useTheme();
  return (
    <View style={bitStyles.sectionRow}>
      <View style={bitStyles.sectionText}>
        <AppText variant="subheading" accessibilityRole="header">
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="small" color="textMuted">
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {actionLabel && onAction ? (
        <PressableScale
          accessibilityRole="button"
          onPress={onAction}
          haptic="selection"
          testID={actionTestID}
          style={bitStyles.action}
        >
          <AppText variant="label" style={{ color: t.colors.primary }}>
            {actionLabel}
          </AppText>
          <Icon name="chevronRight" size={16} color={t.colors.primary} strokeWidth={2.6} />
        </PressableScale>
      ) : null}
    </View>
  );
}

/* ---------- IconButton ---------- */

export interface IconButtonProps {
  icon: IconName;
  label: string;
  onPress: () => void;
  tone?: 'surface' | 'muted' | 'onHero';
  size?: number;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

export function IconButton({ icon, label, onPress, tone = 'surface', size = 44, testID, style }: IconButtonProps) {
  const t = useTheme();
  const bg = { surface: t.colors.surface, muted: t.colors.surfaceMuted, onHero: t.colors.heroTint }[tone];
  const fg = tone === 'onHero' ? t.colors.onHero : t.colors.text;
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      haptic="selection"
      scaleTo={0.9}
      testID={testID}
      style={[
        bitStyles.iconBtn,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: bg, borderColor: t.colors.border },
        tone === 'surface' ? bitStyles.iconBtnBorder : null,
        style,
      ]}
    >
      <Icon name={icon} size={Math.round(size * 0.46)} color={fg} />
    </PressableScale>
  );
}

/* ---------- Toggle: springy on/off switch that looks the same on every platform ---------- */

export interface ToggleProps {
  value: boolean;
  onValueChange: (next: boolean) => void;
  accessibilityLabel: string;
  testID?: string;
}

export function Toggle({ value, onValueChange, accessibilityLabel, testID }: ToggleProps) {
  const t = useTheme();
  const reduced = useReducedMotion();
  const x = useRef(new Animated.Value(value ? 1 : 0)).current;
  useEffect(() => {
    if (reduced) {
      x.setValue(value ? 1 : 0);
      return;
    }
    Animated.spring(x, { toValue: value ? 1 : 0, useNativeDriver: USE_NATIVE_DRIVER, ...SPRING }).start();
  }, [reduced, value, x]);
  const translateX = x.interpolate({ inputRange: [0, 1], outputRange: [0, 22] });
  return (
    <PressableScale
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: value }}
      onPress={() => onValueChange(!value)}
      haptic="selection"
      scaleTo={0.92}
      hitSlop={8}
      testID={testID}
      style={[bitStyles.track, { backgroundColor: value ? t.colors.primary : t.colors.borderStrong }]}
    >
      <Animated.View style={[bitStyles.thumb, { transform: [{ translateX }] }]} />
    </PressableScale>
  );
}

/* ---------- ToggleRow ---------- */

export interface ToggleRowProps {
  title: string;
  subtitle?: string;
  value: boolean;
  onValueChange: (next: boolean) => void;
  accessibilityLabel?: string;
  testID?: string;
  children?: ReactNode;
}

export function ToggleRow({ title, subtitle, value, onValueChange, accessibilityLabel, testID, children }: ToggleRowProps) {
  const styles = useThemedStyles(createToggleStyles);
  return (
    <View style={styles.row}>
      <View style={styles.text}>
        <AppText variant="label">{title}</AppText>
        {subtitle ? (
          <AppText variant="small" color="textMuted">
            {subtitle}
          </AppText>
        ) : null}
        {children}
      </View>
      <Toggle accessibilityLabel={accessibilityLabel ?? title} value={value} onValueChange={onValueChange} testID={testID} />
    </View>
  );
}

const createToggleStyles = (t: Theme) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
      minHeight: 52,
      padding: 14,
      borderRadius: t.radii.lg,
      backgroundColor: t.colors.surfaceMuted,
    },
    text: { flex: 1, gap: 2 },
  });

const bitStyles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    maxWidth: '100%',
  },
  pillText: { flexShrink: 1 },
  sectionRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 },
  sectionText: { flex: 1, gap: 2 },
  action: { flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 44, paddingLeft: 8 },
  iconBtn: { alignItems: 'center', justifyContent: 'center' },
  iconBtnBorder: { borderWidth: 1.5 },
  track: { width: 54, height: 32, borderRadius: 16, padding: 3, justifyContent: 'center' },
  thumb: { width: 26, height: 26, borderRadius: 13, backgroundColor: '#FFFFFF', boxShadow: '0px 1px 3px rgba(0,0,0,0.25)' },
});
