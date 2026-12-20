import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  deriveCapacityTier,
  type BriskWalkOption,
  type StaminaBaselineInput,
  type TwoFlightsStairsOption,
  type WeeklyActivityOption,
} from '../../engine';
import { COLORS, onboardingSharedStyles as s } from './theme';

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

const TIER_LABELS: Record<number, string> = {
  0: 'T0 · Gentle familiarization',
  1: 'T1 · Stamina builder',
  2: 'T2 · Steady foundation',
  3: 'T3 · Trained conditioning',
  4: 'T4 · High-capacity athlete',
};

export interface Step5StaminaProps {
  staminaSkipped: boolean;
  staminaBaseline?: StaminaBaselineInput;
  onChangeBaseline: (baseline: StaminaBaselineInput) => void;
}

export function Step5Stamina({
  staminaSkipped,
  staminaBaseline,
  onChangeBaseline,
}: Step5StaminaProps) {
  const current = staminaBaseline ?? DEFAULT_BASELINE;
  const tier = deriveCapacityTier(staminaBaseline, staminaSkipped);

  return (
    <View style={s.section}>
      <Text style={s.heading}>Stamina baseline (optional)</Text>
      <Text style={s.lead}>
        Three quick taps set your starting pace — or tap Skip to start with gentle familiarization.
      </Text>

      <Text style={s.subHeading}>1. How long can you walk briskly on flat ground?</Text>
      <View style={s.chipRow}>
        {WALK_OPTIONS.map((opt) => {
          const selected = !staminaSkipped && staminaBaseline?.briskWalk === opt.id;
          return (
            <Pressable
              key={opt.id}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => onChangeBaseline({ ...current, briskWalk: opt.id })}
              style={[s.chip, selected && s.chipSelected]}
              testID={`stamina-walk-${opt.id}`}
            >
              <Text style={[s.chipText, selected && s.chipTextSelected]}>{opt.label}</Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={s.subHeading}>2. How do 2 flights of stairs feel?</Text>
      <View style={s.chipRow}>
        {STAIRS_OPTIONS.map((opt) => {
          const selected = !staminaSkipped && staminaBaseline?.twoFlightsStairs === opt.id;
          return (
            <Pressable
              key={opt.id}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => onChangeBaseline({ ...current, twoFlightsStairs: opt.id })}
              style={[s.chip, selected && s.chipSelected]}
              testID={`stamina-stairs-${opt.id}`}
            >
              <Text style={[s.chipText, selected && s.chipTextSelected]}>{opt.label}</Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={s.subHeading}>3. Current weekly exercise frequency</Text>
      <View style={s.chipRow}>
        {ACTIVITY_OPTIONS.map((opt) => {
          const selected = !staminaSkipped && staminaBaseline?.weeklyActivity === opt.id;
          return (
            <Pressable
              key={opt.id}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => onChangeBaseline({ ...current, weeklyActivity: opt.id })}
              style={[s.chip, selected && s.chipSelected]}
              testID={`stamina-activity-${opt.id}`}
            >
              <Text style={[s.chipText, selected && s.chipTextSelected]}>{opt.label}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.tierBox}>
        <Text style={styles.tierLabel}>Starting capacity tier</Text>
        <Text style={styles.tierValue} testID="stamina-tier-preview">
          {TIER_LABELS[tier] ?? 'T0 · Gentle familiarization'}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tierBox: {
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    backgroundColor: COLORS.primarySoft,
    gap: 2,
    marginTop: 6,
  },
  tierLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
    textTransform: 'uppercase',
  },
  tierValue: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.primary,
  },
});
