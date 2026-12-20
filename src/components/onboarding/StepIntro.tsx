import { StyleSheet, View } from 'react-native';
import { useTheme } from '../../theme';
import { AppText, Icon, type IconName } from '../ui';

export interface StepIntroProps {
  icon: IconName;
  title: string;
  lead: string;
  tint?: 0 | 1 | 2 | 3;
}

/** Friendly step heading: icon bubble, big title, one-line explanation. */
export function StepIntro({ icon, title, lead, tint = 0 }: StepIntroProps) {
  const t = useTheme();
  return (
    <View style={styles.wrap}>
      <View style={[styles.bubble, { backgroundColor: t.colors.tints[tint] }]}>
        <Icon name={icon} size={28} color={t.colors.text} />
      </View>
      <AppText variant="title" accessibilityRole="header">
        {title}
      </AppText>
      <AppText color="textMuted">{lead}</AppText>
    </View>
  );
}

export function SubHeading({ children }: { children: string }) {
  return (
    <AppText variant="subheading" style={styles.sub}>
      {children}
    </AppText>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8, marginBottom: 4 },
  bubble: { width: 56, height: 56, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  sub: { marginTop: 8 },
});

export const stepStyles = StyleSheet.create({
  section: { gap: 14 },
  list: { gap: 10 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
