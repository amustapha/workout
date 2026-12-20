import { Pressable, StyleSheet, Text, View } from 'react-native';
import { getVariantById } from '../../data/catalog';
import type { ScheduledOccurrence, SessionBlock, SessionPhase } from '../../domain/types';
import type { VariantSwapReason } from '../../engine';
import { COLORS } from '../onboarding/theme';

const PHASE_LABELS: Record<SessionPhase, string> = {
  warmup: 'Warm-up',
  main: 'Main work',
  finisher: 'Finisher',
  cooldown: 'Cooldown',
  mobility: 'Mobility',
};

function describeBlockStructure(block: SessionBlock): string {
  const s = block.structure;
  switch (s.type) {
    case 'continuous':
      return `${Math.max(1, Math.round(s.durationSec / 60))} min continuous · Z${block.intensityTarget.zone}`;
    case 'intervals':
      return `${s.rounds} × ${s.workSec}s/${s.restSec}s · Z${block.intensityTarget.zone}`;
    case 'emom':
      return `${s.rounds} min EMOM · Z${block.intensityTarget.zone}`;
    case 'amrap':
      return `${Math.round(s.capSec / 60)} min AMRAP · Z${block.intensityTarget.zone}`;
    case 'circuit':
      return `${s.rounds} rounds circuit · Z${block.intensityTarget.zone}`;
    case 'straight_sets':
      return `${s.sets} sets · ${s.restSec}s rest · Z${block.intensityTarget.zone}`;
    case 'superset':
      return `${s.sets} supersets · ${s.restSec}s rest · Z${block.intensityTarget.zone}`;
  }
}

export interface BlockSwapListProps {
  occurrence: ScheduledOccurrence;
  swapMessage?: string;
  canUndoSwap: boolean;
  onSwapStation: (stationIndex: number, reason: VariantSwapReason) => void;
  onUndoSwap: () => void;
  onOpenDetail: (variantId: string) => void;
}

export function BlockSwapList({
  occurrence,
  swapMessage,
  canUndoSwap,
  onSwapStation,
  onUndoSwap,
  onOpenDetail,
}: BlockSwapListProps) {
  let runningStationIndex = 0;

  return (
    <View style={styles.card} testID="customize-block-list">
      <View style={styles.headerRow}>
        <View style={styles.headerText}>
          <Text style={styles.title}>Session blocks &amp; 1-tap safe swaps</Text>
          <Text style={styles.subtitle}>
            Swaps stay within your movement pattern, equipment, and safety limits
          </Text>
        </View>
        {canUndoSwap ? (
          <Pressable
            accessibilityRole="button"
            onPress={onUndoSwap}
            style={styles.undoBtn}
            testID="customize-undo-swap-btn"
          >
            <Text style={styles.undoBtnText}>Undo swap</Text>
          </Pressable>
        ) : null}
      </View>

      {swapMessage ? (
        <View style={styles.messageBanner} testID="customize-swap-message">
          <Text style={styles.messageText}>{swapMessage}</Text>
        </View>
      ) : null}

      {occurrence.blocks.map((block) => {
        const startIdx = runningStationIndex;
        runningStationIndex += block.stations.length;

        return (
          <View key={block.id} style={styles.blockCard} testID={`customize-block-${block.id}`}>
            <View style={styles.blockHeader}>
              <Text style={styles.phaseTag}>{PHASE_LABELS[block.phase]}</Text>
              <Text style={styles.blockMeta}>{describeBlockStructure(block)}</Text>
            </View>

            {block.stations.map((station, localIdx) => {
              const stationIdx = startIdx + localIdx;
              const variant = getVariantById(station.variantId);
              const name = variant?.name ?? station.variantId;
              const pattern = variant?.pattern.replace(/_/g, ' ') ?? '';

              return (
                <View
                  key={`${block.id}-${localIdx}`}
                  style={styles.stationRow}
                  testID={`customize-station-${stationIdx}`}
                >
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => onOpenDetail(station.variantId)}
                    style={styles.stationInfo}
                  >
                    <Text style={styles.stationName}>{name}</Text>
                    <Text style={styles.stationSub}>
                      {pattern} · Impact {variant?.impactTier ?? 0} · Tap for form
                    </Text>
                  </Pressable>

                  <View style={styles.swapBtns}>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => onSwapStation(stationIdx, 'joint_pain')}
                      style={styles.swapChip}
                      testID={`station-swap-joint-${stationIdx}`}
                    >
                      <Text style={styles.swapChipText}>Joint-friendly</Text>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => onSwapStation(stationIdx, 'dislike')}
                      style={styles.swapChip}
                      testID={`station-swap-alt-${stationIdx}`}
                    >
                      <Text style={styles.swapChipText}>Swap</Text>
                    </Pressable>
                  </View>
                </View>
              );
            })}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    backgroundColor: COLORS.surface,
    gap: 12,
  },
  headerRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  headerText: { flex: 1, gap: 2 },
  title: { fontSize: 17, fontWeight: '800', color: COLORS.text },
  subtitle: { fontSize: 13, color: COLORS.textSecondary },
  undoBtn: {
    minHeight: 34,
    paddingHorizontal: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  undoBtnText: { fontSize: 12, fontWeight: '700', color: COLORS.text },
  messageBanner: {
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    backgroundColor: COLORS.primarySoft,
  },
  messageText: { fontSize: 12, color: COLORS.primary, fontWeight: '600' },
  blockCard: {
    padding: 12,
    borderRadius: 12,
    backgroundColor: COLORS.surfaceMuted,
    gap: 8,
  },
  blockHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  phaseTag: { fontSize: 12, fontWeight: '800', color: COLORS.primary, textTransform: 'uppercase' },
  blockMeta: { fontSize: 12, color: COLORS.textSecondary },
  stationRow: {
    padding: 10,
    borderRadius: 10,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    gap: 8,
  },
  stationInfo: { gap: 2 },
  stationName: { fontSize: 14, fontWeight: '700', color: COLORS.text },
  stationSub: { fontSize: 12, color: COLORS.textMuted },
  swapBtns: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  swapChip: {
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swapChipText: { fontSize: 12, fontWeight: '700', color: COLORS.primary },
});
