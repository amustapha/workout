import { StyleSheet, View } from 'react-native';
import type { Zone } from '../../domain/types';
import { useThemedStyles, type Theme } from '../../theme';
import { AppText } from '../ui/AppText';
import { Pill } from '../ui/Bits';
import { Button } from '../ui/Button';
import { EffortHill } from '../ui/EffortHill';
import type { IconName } from '../ui/Icon';
import { FadeIn } from '../ui/Motion';

export interface TodayCardProps {
  eyebrow: string;
  title: string;
  meta: string;
  badges: readonly string[];
  zones: readonly Zone[];
  startLabel: string;
  startIcon?: IconName;
  done?: boolean;
  onStart: () => void;
  /** Changes whenever the shown session changes so the card replays its entrance. */
  animationKey: string;
}

/** The big indigo "your session" card with the effort hill and the start button. */
export function TodayCard({
  eyebrow,
  title,
  meta,
  badges,
  zones,
  startLabel,
  startIcon = 'play',
  done,
  onStart,
  animationKey,
}: TodayCardProps) {
  const styles = useThemedStyles(createStyles);
  return (
    <FadeIn key={animationKey} offset={10}>
      <View style={styles.card} testID="home-today-card">
        <View style={styles.topRow}>
          <AppText variant="eyebrow" style={styles.eyebrow}>
            {eyebrow}
          </AppText>
          {done ? <Pill label="Done" icon="check" tone="onHero" /> : null}
        </View>
        <View style={styles.titleBlock}>
          <AppText variant="display" style={styles.onHero} accessibilityRole="header">
            {title}
          </AppText>
          <AppText variant="bodyStrong" style={styles.muted} testID="today-summary">
            {meta}
          </AppText>
        </View>
        {badges.length > 0 ? (
          <View style={styles.badges}>
            {badges.map((b) => (
              <Pill key={b} label={b} tone="onHero" icon="shield" />
            ))}
          </View>
        ) : null}
        {zones.length > 0 ? <EffortHill zones={zones} tone="hero" height={70} testID="today-sparkline" /> : null}
        <Button
          label={startLabel}
          icon={startIcon}
          size="lg"
          variant="primary"
          haptic="medium"
          onPress={onStart}
          testID="start-workout-btn"
        />
      </View>
    </FadeIn>
  );
}

const createStyles = (t: Theme) =>
  StyleSheet.create({
    card: {
      backgroundColor: t.colors.hero,
      borderRadius: t.radii.xxl,
      padding: t.space.xl,
      gap: 14,
      boxShadow: `0px 10px 28px ${t.isDark ? 'rgba(0,0,0,0.4)' : 'rgba(67,56,202,0.28)'}`,
    },
    topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    eyebrow: { color: t.colors.onHeroMuted },
    titleBlock: { gap: 4 },
    onHero: { color: t.colors.onHero },
    muted: { color: t.colors.onHeroMuted },
    badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  });
