import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';
import { useThemedStyles, type Theme } from '../../theme';

export interface CardProps extends ViewProps {
  children?: ReactNode;
  tone?: 'raised' | 'flat' | 'muted' | 'hero';
  padded?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function Card({ children, tone = 'raised', padded = true, style, ...rest }: CardProps) {
  const styles = useThemedStyles(createStyles);
  return (
    <View {...rest} style={[styles.base, styles[tone], padded ? styles.padded : null, style]}>
      {children}
    </View>
  );
}

const createStyles = (t: Theme) =>
  StyleSheet.create({
    base: { borderRadius: t.radii.xl, gap: t.space.md },
    padded: { padding: t.space.lg },
    raised: {
      backgroundColor: t.colors.surface,
      boxShadow: `0px 6px 20px ${t.colors.shadow}`,
      borderWidth: t.isDark ? 1 : 0,
      borderColor: t.colors.border,
    },
    flat: { backgroundColor: t.colors.surface, borderWidth: 1, borderColor: t.colors.border },
    muted: { backgroundColor: t.colors.surfaceMuted },
    hero: { backgroundColor: t.colors.hero, borderRadius: t.radii.xxl },
  });
