import { Pressable, Text, View } from 'react-native';
import type { GoalType } from '../../domain/types';
import { onboardingSharedStyles as s } from './theme';

interface GoalOption {
  id: GoalType;
  title: string;
  subtitle: string;
}

const GOAL_OPTIONS: readonly GoalOption[] = [
  { id: 'stamina', title: 'Build stamina', subtitle: 'Feel less winded on walks, stairs, and daily tasks' },
  { id: 'get_in_shape', title: 'Get in shape', subtitle: 'Balanced cardio, strength, and steady energy' },
  { id: 'lose_weight', title: 'Lose weight', subtitle: 'Sustainable weekly activity with joint-friendly pacing' },
  { id: 'strength', title: 'Get stronger', subtitle: 'Build practical full-body strength progressively' },
  { id: 'hypertrophy', title: 'Build muscle', subtitle: 'Structured resistance training with recovery guardrails' },
  { id: 'mobility', title: 'Move better / mobility', subtitle: 'Ease stiffness, improve balance and joint comfort' },
  { id: 'fit_healthy', title: 'Stay fit & healthy', subtitle: 'Long-term heart, muscle, and metabolic health' },
];

export interface Step1GoalProps {
  goalPrimary: GoalType;
  goalSecondary?: GoalType;
  onSelectPrimary: (goal: GoalType) => void;
  onSelectSecondary: (goal?: GoalType) => void;
}

export function Step1Goal({
  goalPrimary,
  goalSecondary,
  onSelectPrimary,
  onSelectSecondary,
}: Step1GoalProps) {
  const secondaryChoices = GOAL_OPTIONS.filter((g) => g.id !== goalPrimary);

  return (
    <View style={s.section}>
      <Text style={s.heading}>What is your main goal?</Text>
      <Text style={s.lead}>Pick one primary focus. You can change this anytime.</Text>

      <View style={s.cardGrid}>
        {GOAL_OPTIONS.map((option) => {
          const selected = option.id === goalPrimary;
          return (
            <Pressable
              key={option.id}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              onPress={() => onSelectPrimary(option.id)}
              style={[s.card, selected && s.cardSelected]}
              testID={`goal-primary-${option.id}`}
            >
              <Text style={[s.cardTitle, selected && s.cardTitleSelected]}>{option.title}</Text>
              <Text style={s.cardSubtitle}>{option.subtitle}</Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={s.subHeading}>Optional secondary focus</Text>
      <View style={s.chipRow}>
        {secondaryChoices.map((option) => {
          const selected = option.id === goalSecondary;
          return (
            <Pressable
              key={option.id}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => onSelectSecondary(selected ? undefined : option.id)}
              style={[s.chip, selected && s.chipSelected]}
              testID={`goal-secondary-${option.id}`}
            >
              <Text style={[s.chipText, selected && s.chipTextSelected]}>{option.title}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
