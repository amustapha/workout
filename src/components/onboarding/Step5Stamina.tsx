import { StyleSheet, View } from 'react-native';
import {
  deriveCapacityTier,
  type BriskWalkOption,
  type StaminaBaselineInput,
  type TwoFlightsStairsOption,
  type WeeklyActivityOption,
} from '../../engine';
import { useTheme, useThemedStyles, type Theme } from '../../theme';
import { AppText, Chip, Icon } from '../ui';
import { StepIntro, SubHeading, stepStyles as s } from './StepIntro';

const WALK_OPTIONS: ReadonlyArray<{ id: BriskWalkOption; label: string }> = [
  { id: 'under_5', label: 'Under 5 min' },
  { id: '5_to_15', label: '5–15 min' },
  { id: '15_to_30', label: '15–30 min' },
  { id: '30_plus', label: '30+ min' },
];

const STAIRS_OPTIONS: ReadonlyArray<{ id: TwoFlightsStairsOption; label: string }> = [
  { id: 'stop_to_catch_breath', label: 'Need to pause' },
  { id: 'winded_settles_fast', label: 'Winded, settles in 1–2 min' },
  { id: 'comfortable', label: 'Comfortable' },
  { id: 'easy', label: 'Easy' },
];

const ACTIVITY_OPTIONS: ReadonlyArray<{ id: WeeklyActivityOption; label: string }> = [
  { id: 'none', label: 'None right now' },
  { id: 'light_1_2', label: 'Light 1–2×/wk' },
  { id: 'moderate_3_4', label: 'Moderate 3–4×/wk' },
  { id: 'vigorous_5_plus', label: 'Vigorous 5+×/wk' },
];

const DEFAULT_BASELINE: StaminaBaselineInput = {
  briskWalk: '5_to_15',
  twoFlightsStairs: 'winded_settles_fast',
  weeklyActivity: 'light_1_2',
};

const TIER_LABELS: Record<number, { name: string; blurb: string }> = {
  0: { name: 'Gentle start', blurb: 'We’ll ease in with short, comfortable sessions.' },
  1: { name: 'Stamina builder', blurb: 'Steady steps to feel less winded, week by week.' },
  2: { name: 'Steady foundation', blurb: 'A solid base — we’ll mix strength and cardio.' },
  3: { name: 'Trained', blurb: 'You’re ready for fuller sessions and some intervals.' },
  4: { name: 'High capacity', blurb: 'Plenty in the tank — challenging work unlocked.' },
};

export interface Step5StaminaProps {
  staminaSkipped: boolean;
  staminaBaseline?: StaminaBaselineInput;
  onChangeBaseline: (baseline: StaminaBaselineInput) => void;
}

export function Step5Stamina({ staminaSkipped, staminaBaseline, onChangeBaseline }: Step5StaminaProps) {
  const t = useTheme();
  const styles = useThemedStyles(createStyles);
  const current = staminaBaseline ?? DEFAULT_BASELINE;
  const tier = deriveCapacityTier(staminaBaseline, staminaSkipped);
  const tierInfo = TIER_LABELS[tier] ?? TIER_LABELS[0];

  return (
    <View style={s.section}>
      <StepIntro
        icon="walk"
        tint={2}
        title="How’s your stamina?"
        lead="Three quick taps set your starting pace — or skip and we’ll start gently."
      />

      <SubHeading>1. How long can you walk briskly on flat ground?</SubHeading>
      <View style={s.chipRow}>
        {WALK_OPTIONS.map((opt) => (
          <Chip
            key={opt.id}
            label={opt.label}
            role="radio"
            selected={!staminaSkipped && staminaBaseline?.briskWalk === opt.id}
            onPress={() => onChangeBaseline({ ...current, briskWalk: opt.id })}
            testID={`stamina-walk-${opt.id}`}
          />
        ))}
      </View>

      <SubHeading>2. How do two flights of stairs feel?</SubHeading>
      <View style={s.chipRow}>
        {STAIRS_OPTIONS.map((opt) => (
          <Chip
            key={opt.id}
            label={opt.label}
            role="radio"
            selected={!staminaSkipped && staminaBaseline?.twoFlightsStairs === opt.id}
            onPress={() => onChangeBaseline({ ...current, twoFlightsStairs: opt.id })}
            testID={`stamina-stairs-${opt.id}`}
          />
        ))}
      </View>

      <SubHeading>3. How often do you exercise now?</SubHeading>
      <View style={s.chipRow}>
        {ACTIVITY_OPTIONS.map((opt) => (
          <Chip
            key={opt.id}
            label={opt.label}
            role="radio"
            selected={!staminaSkipped && staminaBaseline?.weeklyActivity === opt.id}
            onPress={() => onChangeBaseline({ ...current, weeklyActivity: opt.id })}
            testID={`stamina-activity-${opt.id}`}
          />
        ))}
      </View>

      <View style={styles.tierBox} accessibilityLiveRegion="polite">
        <View style={styles.tierIcon}>
          <Icon name="sparkle" size={22} color={t.colors.onAccent} />
        </View>
        <View style={styles.flex1}>
          <AppText variant="eyebrow" color="onPrimarySoft">
            Your starting level
          </AppText>
          <AppText variant="heading" color="onPrimarySoft" testID="stamina-tier-preview">
            {tierInfo?.name ?? 'Gentle start'}
          </AppText>
          <AppText variant="small" color="onPrimarySoft">
            {tierInfo?.blurb ?? ''}
          </AppText>
        </View>
      </View>
    </View>
  );
}

const createStyles = (t: Theme) =>
  StyleSheet.create({
    tierBox: {
      flexDirection: 'row',
      gap: 12,
      alignItems: 'center',
      padding: 16,
      borderRadius: t.radii.xl,
      backgroundColor: t.colors.primarySoft,
      marginTop: 6,
    },
    tierIcon: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: t.colors.accent,
      alignItems: 'center',
      justifyContent: 'center',
    },
    flex1: { flex: 1, gap: 2 },
  });
