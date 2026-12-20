import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { SwapChip } from '../../engine';
import { COLORS, onboardingSharedStyles as shared } from '../onboarding/theme';

export type ChipGroupKey = 'duration' | 'feel' | 'equipment' | 'focus';
export type ChipSelection = Partial<Record<ChipGroupKey, string>>;

interface ChipOption {
  id: string;
  label: string;
  chip: SwapChip;
}

export function buildChipGroups(userEquipment: readonly string[]): Array<{
  key: ChipGroupKey;
  title: string;
  options: ChipOption[];
}> {
  return [
    {
      key: 'duration',
      title: 'Duration',
      options: ([5, 10, 30, 60] as const).map((m) => ({
        id: `${m}`,
        label: `${m}m`,
        chip: { kind: 'duration', targetMinutes: m },
      })),
    },
    {
      key: 'feel',
      title: 'Feel',
      options: [
        { id: 'easy', label: 'Easy', chip: { kind: 'feel', level: 'easy' } },
        { id: 'steady', label: 'Steady', chip: { kind: 'feel', level: 'steady' } },
        { id: 'push', label: 'Push', chip: { kind: 'feel', level: 'push' } },
      ],
    },
    {
      key: 'equipment',
      title: 'Equipment',
      options: [
        { id: 'none', label: 'Bodyweight', chip: { kind: 'equipment', equipment: [] } },
        {
          id: 'mine',
          label: 'My gear',
          chip: { kind: 'equipment', equipment: [...userEquipment] },
        },
      ],
    },
    {
      key: 'focus',
      title: 'Focus',
      options: (['full', 'upper', 'lower', 'cardio', 'mobility'] as const).map((f) => ({
        id: f,
        label: f.charAt(0).toUpperCase() + f.slice(1),
        chip: { kind: 'focus', focus: f },
      })),
    },
  ];
}

export interface SwapChipsProps {
  equipment: readonly string[];
  selection: ChipSelection;
  canReset: boolean;
  advisory?: string;
  onSelect: (key: ChipGroupKey, optionId: string, chip: SwapChip) => void;
  onReset: () => void;
}

export function SwapChips({ equipment, selection, canReset, advisory, onSelect, onReset }: SwapChipsProps) {
  const groups = buildChipGroups(equipment);
  return (
    <View style={styles.wrap} testID="swap-chips">
      {groups.map((g) => (
        <View key={g.key} style={styles.group}>
          <Text style={styles.title}>{g.title}</Text>
          <View style={shared.chipRow}>
            {g.options.map((o) => {
              const selected = selection[g.key] === o.id;
              return (
                <Pressable
                  key={o.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => onSelect(g.key, o.id, o.chip)}
                  style={[shared.chip, selected && shared.chipSelected]}
                  testID={`chip-${g.key}-${o.id}`}
                >
                  <Text style={[shared.chipText, selected && shared.chipTextSelected]}>{o.label}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}
      {advisory ? <Text style={styles.advisory}>{advisory}</Text> : null}
      {canReset ? (
        <Pressable
          accessibilityRole="button"
          onPress={onReset}
          style={styles.reset}
          testID="chip-reset"
        >
          <Text style={styles.resetText}>Reset to plan</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10, marginTop: 6 },
  group: { gap: 6 },
  title: { fontSize: 12, fontWeight: '700', color: COLORS.textMuted, letterSpacing: 0.4 },
  advisory: { fontSize: 13, color: COLORS.warningText },
  reset: {
    minHeight: 44,
    alignSelf: 'flex-start',
    paddingHorizontal: 14,
    justifyContent: 'center',
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  resetText: { fontSize: 14, fontWeight: '700', color: COLORS.primary },
});
