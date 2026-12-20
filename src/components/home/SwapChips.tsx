import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { SwapChip } from '../../engine';
import { useTheme, useThemedStyles, type Theme } from '../../theme';
import { plainZoneText } from '../effort-helpers';
import { AppText } from '../ui/AppText';
import { Banner } from '../ui/Banner';
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
import { Icon } from '../ui/Icon';
import { PressableScale } from '../ui/PressableScale';
import { Segmented } from '../ui/Segmented';

export type ChipGroupKey = 'duration' | 'feel' | 'equipment' | 'focus';
export type ChipSelection = Partial<Record<ChipGroupKey, string>>;

interface ChipOption {
  id: string;
  label: string;
  hint?: string;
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
      title: 'How much time do you have?',
      options: ([5, 10, 30, 60] as const).map((m) => ({
        id: `${m}`,
        label: `${m} min`,
        chip: { kind: 'duration', targetMinutes: m },
      })),
    },
    {
      key: 'feel',
      title: 'How’s your energy today?',
      options: [
        { id: 'easy', label: 'Low', hint: 'Go easy', chip: { kind: 'feel', level: 'easy' } },
        { id: 'steady', label: 'Okay', hint: 'As planned', chip: { kind: 'feel', level: 'steady' } },
        { id: 'push', label: 'Great', hint: 'Push a bit', chip: { kind: 'feel', level: 'push' } },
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
        label: f === 'full' ? 'Full body' : f.charAt(0).toUpperCase() + f.slice(1),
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

/** Energy check-in up front; time, gear and focus tweaks tucked behind a disclosure. */
export function SwapChips({ equipment, selection, canReset, advisory, onSelect, onReset }: SwapChipsProps) {
  const t = useTheme();
  const styles = useThemedStyles(createStyles);
  const [open, setOpen] = useState(false);
  const groups = buildChipGroups(equipment);
  const feel = groups.find((g) => g.key === 'feel');
  const others = groups.filter((g) => g.key !== 'feel');

  return (
    <View style={styles.wrap} testID="swap-chips">
      {feel ? (
        <View style={styles.group}>
          <AppText variant="subheading">{feel.title}</AppText>
          <Segmented
            accessibilityLabel={feel.title}
            options={feel.options.map((o) => ({ id: o.id, label: o.label, hint: o.hint, testID: `chip-feel-${o.id}` }))}
            value={selection.feel}
            onChange={(id) => {
              const opt = feel.options.find((o) => o.id === id);
              if (opt) onSelect('feel', opt.id, opt.chip);
            }}
          />
        </View>
      ) : null}

      <PressableScale
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((v) => !v)}
        haptic="selection"
        scaleTo={0.98}
        style={styles.disclosure}
        testID="chip-more-toggle"
      >
        <Icon name="sparkle" size={18} color={t.colors.primary} />
        <AppText variant="label" style={styles.disclosureText}>
          Tweak time, gear or focus
        </AppText>
        <View style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}>
          <Icon name="chevronDown" size={18} color={t.colors.primary} strokeWidth={2.6} />
        </View>
      </PressableScale>

      {open
        ? others.map((g) => (
            <View key={g.key} style={styles.group}>
              <AppText variant="caption" color="textMuted">
                {g.title}
              </AppText>
              <View style={styles.chipRow}>
                {g.options.map((o) => (
                  <Chip
                    key={o.id}
                    label={o.label}
                    selected={selection[g.key] === o.id}
                    onPress={() => onSelect(g.key, o.id, o.chip)}
                    testID={`chip-${g.key}-${o.id}`}
                  />
                ))}
              </View>
            </View>
          ))
        : null}

      {advisory ? <Banner tone="warning" lines={[plainZoneText(advisory)]} live /> : null}
      {canReset ? (
        <Button label="Back to the original plan" icon="undo" variant="secondary" size="sm" onPress={onReset} testID="chip-reset" style={styles.reset} />
      ) : null}
    </View>
  );
}

const createStyles = (t: Theme) =>
  StyleSheet.create({
    wrap: { gap: 12 },
    group: { gap: 8 },
    chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    disclosure: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      minHeight: 48,
      paddingHorizontal: 14,
      borderRadius: t.radii.md,
      backgroundColor: t.colors.primarySoft,
    },
    disclosureText: { flex: 1, color: t.colors.onPrimarySoft },
    reset: { alignSelf: 'flex-start' },
  });
