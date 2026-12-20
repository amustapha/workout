import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme, useThemedStyles, type Palette, type Theme } from '../../theme';
import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';

export type BannerTone = 'info' | 'success' | 'warning' | 'safety' | 'emergency' | 'accent';

interface ToneLook {
  bg: keyof Palette;
  fg: keyof Palette;
  border: keyof Palette;
  icon: IconName;
}

const TONES: Record<BannerTone, ToneLook> = {
  info: { bg: 'surfaceMuted', fg: 'textSecondary', border: 'surfaceMuted', icon: 'info' },
  success: { bg: 'successSoft', fg: 'success', border: 'successSoft', icon: 'check' },
  warning: { bg: 'warningSoft', fg: 'warning', border: 'warningBorder', icon: 'alert' },
  safety: { bg: 'primarySoft', fg: 'onPrimarySoft', border: 'primarySoft', icon: 'shield' },
  emergency: { bg: 'emergencySoft', fg: 'emergencyText', border: 'emergency', icon: 'alert' },
  accent: { bg: 'accentSoft', fg: 'onAccentSoft', border: 'accentSoft', icon: 'sparkle' },
};

export interface BannerProps {
  tone?: BannerTone;
  title?: string;
  /** Plain lines rendered as body text (one per line). */
  lines?: readonly string[];
  children?: ReactNode;
  icon?: IconName;
  testID?: string;
  live?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function Banner({ tone = 'info', title, lines, children, icon, testID, live, style }: BannerProps) {
  const t = useTheme();
  const styles = useThemedStyles(createStyles);
  const look = TONES[tone];
  const fg = t.colors[look.fg] as string;
  return (
    <View
      testID={testID}
      accessibilityLiveRegion={live ? 'polite' : undefined}
      style={[
        styles.wrap,
        { backgroundColor: t.colors[look.bg] as string, borderColor: t.colors[look.border] as string },
        style,
      ]}
    >
      <View style={styles.icon}>
        <Icon name={icon ?? look.icon} size={20} color={fg} />
      </View>
      <View style={styles.body}>
        {title ? (
          <AppText variant="label" style={{ color: fg }}>
            {title}
          </AppText>
        ) : null}
        {(lines ?? []).map((line) => (
          <AppText key={line} variant="small" style={{ color: fg }}>
            {line}
          </AppText>
        ))}
        {children}
      </View>
    </View>
  );
}

const createStyles = (t: Theme) =>
  StyleSheet.create({
    wrap: {
      flexDirection: 'row',
      gap: 10,
      padding: 14,
      borderRadius: t.radii.lg,
      borderWidth: 1.5,
    },
    icon: { paddingTop: 1 },
    body: { flex: 1, gap: 4 },
  });
