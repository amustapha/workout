import { View } from 'react-native';
import type { GoalType } from '../../domain/types';
import { Chip, ChoiceCard, FadeIn, type IconName } from '../ui';
import { StepIntro, SubHeading, stepStyles as s } from './StepIntro';

interface GoalOption {
  id: GoalType;
  title: string;
  subtitle: string;
  icon: IconName;
  tint: 0 | 1 | 2 | 3;
}

const GOAL_OPTIONS: readonly GoalOption[] = [
  { id: 'stamina', title: 'Build stamina', subtitle: 'Feel less winded on walks, stairs and daily tasks', icon: 'walk', tint: 2 },
  { id: 'get_in_shape', title: 'Get in shape', subtitle: 'Balanced cardio, strength and steady energy', icon: 'sparkle', tint: 1 },
  { id: 'lose_weight', title: 'Lose weight', subtitle: 'Sustainable weekly activity with joint-friendly pacing', icon: 'scale', tint: 3 },
  { id: 'strength', title: 'Get stronger', subtitle: 'Build practical full-body strength, step by step', icon: 'dumbbell', tint: 0 },
  { id: 'hypertrophy', title: 'Build muscle', subtitle: 'Structured resistance training with recovery built in', icon: 'bolt', tint: 1 },
  { id: 'mobility', title: 'Move better', subtitle: 'Ease stiffness, improve balance and joint comfort', icon: 'stretch', tint: 2 },
  { id: 'fit_healthy', title: 'Stay fit & healthy', subtitle: 'Long-term heart, muscle and metabolic health', icon: 'heart', tint: 3 },
];

export interface Step1GoalProps {
  goalPrimary: GoalType;
  goalSecondary?: GoalType;
  onSelectPrimary: (goal: GoalType) => void;
  onSelectSecondary: (goal?: GoalType) => void;
}

export function Step1Goal({ goalPrimary, goalSecondary, onSelectPrimary, onSelectSecondary }: Step1GoalProps) {
  const secondaryChoices = GOAL_OPTIONS.filter((g) => g.id !== goalPrimary);

  return (
    <View style={s.section}>
      <StepIntro icon="target" title="What brings you here?" lead="Pick your main goal. You can change it anytime." />

      <View style={s.list} accessibilityRole="radiogroup">
        {GOAL_OPTIONS.map((option, i) => (
          <FadeIn key={option.id} delay={i * 40}>
            <ChoiceCard
              title={option.title}
              subtitle={option.subtitle}
              icon={option.icon}
              tint={option.tint}
              selected={option.id === goalPrimary}
              onPress={() => onSelectPrimary(option.id)}
              testID={`goal-primary-${option.id}`}
            />
          </FadeIn>
        ))}
      </View>

      <SubHeading>Anything else? (optional)</SubHeading>
      <View style={s.chipRow}>
        {secondaryChoices.map((option) => {
          const selected = option.id === goalSecondary;
          return (
            <Chip
              key={option.id}
              label={option.title}
              icon={option.icon}
              selected={selected}
              onPress={() => onSelectSecondary(selected ? undefined : option.id)}
              testID={`goal-secondary-${option.id}`}
            />
          );
        })}
      </View>
    </View>
  );
}
