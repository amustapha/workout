import { StyleSheet, View } from 'react-native';
import { getVariantById } from '../../data/catalog';
import type { ScheduledOccurrence, SessionBlock, SessionPhase } from '../../domain/types';
import type { VariantSwapReason } from '../../engine';
import { useTheme, useThemedStyles, type Theme } from '../../theme';
import { plainZoneText, zoneWord } from '../effort-helpers';
import { MovementThumb } from '../MovementIllustration';
import { AppText, Banner, Button, Card, Chip, Icon, Pill, PressableScale } from '../ui';

const PHASE_LABELS: Record<SessionPhase, string> = {
  warmup: 'Warm-up',
  main: 'Main work',
  finisher: 'Finisher',
  cooldown: 'Cool-down',
  mobility: 'Mobility',
};

function describeBlockStructure(block: SessionBlock): string {
  const s = block.structure;
  const feel = zoneWord(block.intensityTarget.zone).toLowerCase();
  switch (s.type) {
    case 'continuous':
      return `${Math.max(1, Math.round(s.durationSec / 60))} min continuous · ${feel}`;
    case 'intervals':
      return `${s.rounds} × ${s.workSec}s on / ${s.restSec}s off · ${feel}`;
    case 'emom':
      return `${s.rounds} min, one set every minute · ${feel}`;
    case 'amrap':
      return `${Math.round(s.capSec / 60)} min, as many rounds as feels good · ${feel}`;
    case 'circuit':
      return `${s.rounds} rounds circuit · ${feel}`;
    case 'straight_sets':
      return `${s.sets} sets · ${s.restSec}s rest · ${feel}`;
    case 'superset':
      return `${s.sets} supersets · ${s.restSec}s rest · ${feel}`;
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
  const t = useTheme();
  const styles = useThemedStyles(createStyles);
  let runningStationIndex = 0;

  return (
    <Card testID="customize-block-list">
      <View style={styles.headerRow}>
        <View style={styles.headerText}>
          <AppText variant="subheading">Moves in this session</AppText>
          <AppText variant="small" color="textMuted">
            Swaps stay within your movement pattern, equipment and safety limits
          </AppText>
        </View>
        {canUndoSwap ? (
          <Button label="Undo" icon="undo" variant="secondary" size="sm" onPress={onUndoSwap} testID="customize-undo-swap-btn" />
        ) : null}
      </View>

      {swapMessage ? (
        <Banner tone="success" icon="swap" lines={[plainZoneText(swapMessage)]} live testID="customize-swap-message" />
      ) : null}

      {occurrence.blocks.map((block) => {
        const startIdx = runningStationIndex;
        runningStationIndex += block.stations.length;

        return (
          <View key={block.id} style={styles.block} testID={`customize-block-${block.id}`}>
            <View style={styles.blockHeader}>
              <Pill label={PHASE_LABELS[block.phase]} tone={block.phase === 'main' ? 'primary' : 'muted'} />
              <AppText variant="caption" color="textMuted" style={styles.flex1}>
                {describeBlockStructure(block)}
              </AppText>
            </View>

            {block.stations.map((station, localIdx) => {
              const stationIdx = startIdx + localIdx;
              const variant = getVariantById(station.variantId);
              const name = variant?.name ?? station.variantId;

              return (
                <View key={`${block.id}-${localIdx}`} style={styles.station} testID={`customize-station-${stationIdx}`}>
                  <PressableScale
                    accessibilityRole="button"
                    accessibilityLabel={`${name}. Open form guide`}
                    onPress={() => onOpenDetail(station.variantId)}
                    haptic="selection"
                    scaleTo={0.98}
                    style={styles.stationInfo}
                  >
                    <View style={styles.thumb}>
                      {variant ? <MovementThumb assetSetId={variant.assetSetId} size={46} /> : null}
                    </View>
                    <View style={styles.flex1}>
                      <AppText variant="label">{name}</AppText>
                      <AppText variant="caption" color="textMuted">
                        {`Impact ${variant?.impactTier ?? 0} · tap for form tips`}
                      </AppText>
                    </View>
                    <Icon name="chevronRight" size={18} color={t.colors.textMuted} />
                  </PressableScale>

                  <View style={styles.swapBtns}>
                    <Chip
                      size="sm"
                      icon="heart"
                      label="Kinder on joints"
                      onPress={() => onSwapStation(stationIdx, 'joint_pain')}
                      testID={`station-swap-joint-${stationIdx}`}
                    />
                    <Chip
                      size="sm"
                      icon="swap"
                      label="Something else"
                      onPress={() => onSwapStation(stationIdx, 'dislike')}
                      testID={`station-swap-alt-${stationIdx}`}
                    />
                  </View>
                </View>
              );
            })}
          </View>
        );
      })}
    </Card>
  );
}

const createStyles = (t: Theme) =>
  StyleSheet.create({
    headerRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
    headerText: { flex: 1, gap: 2 },
    block: { gap: 8, paddingTop: 4 },
    blockHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    station: {
      padding: 10,
      gap: 8,
      borderRadius: t.radii.lg,
      backgroundColor: t.colors.surfaceMuted,
    },
    stationInfo: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 },
    thumb: {
      width: 52,
      height: 48,
      borderRadius: 12,
      backgroundColor: t.colors.plate,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
    swapBtns: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    flex1: { flex: 1 },
  });
