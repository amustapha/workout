import { StyleSheet, View } from 'react-native';
import type { SafetyDecision, ScheduledOccurrence, UserProfile } from '../../domain/types';
import {
  INTENSITY_CURVE_PRESETS,
  previewCurvePresetZones,
  type VisualCurveShape,
} from '../../engine';
import { useTheme, useThemedStyles, type Theme } from '../../theme';
import { plainZoneText, zoneWord } from '../effort-helpers';
import { occurrenceZones, weekdayShort } from '../home/home-helpers';
import { AppText, Button, Card, EffortHill, Icon, PressableScale } from '../ui';

export interface IntensityCurvePickerProps {
  occurrence: ScheduledOccurrence;
  profile: UserProfile;
  safety: SafetyDecision;
  canReset: boolean;
  onSelectCurve: (shape: VisualCurveShape) => void;
  onReset: () => void;
}

export function IntensityCurvePicker({
  occurrence,
  profile,
  safety,
  canReset,
  onSelectCurve,
  onReset,
}: IntensityCurvePickerProps) {
  const t = useTheme();
  const styles = useThemedStyles(createStyles);
  const sessionZones = occurrenceZones(occurrence, 24);

  return (
    <Card testID="customize-curve-picker">
      <View style={styles.headerRow}>
        <View style={styles.headerText}>
          <AppText variant="subheading">How should {weekdayShort(occurrence.localDate)}’s session feel?</AppText>
          <AppText variant="small" color="textMuted">
            {`Pick an effort shape — it never goes above ${zoneWord(safety.maxZone).toLowerCase()}`}
          </AppText>
        </View>
        {canReset ? (
          <Button label="Reset" icon="undo" variant="secondary" size="sm" onPress={onReset} testID="customize-reset-btn" />
        ) : null}
      </View>

      <View style={styles.preview}>
        <EffortHill zones={sessionZones} height={64} testID="customize-live-sparkline" />
      </View>

      <View style={styles.grid}>
        {INTENSITY_CURVE_PRESETS.map((preset) => {
          const selected = occurrence.curvePreset === preset.shape;
          const zones = previewCurvePresetZones(preset.shape, profile, safety, 10);
          return (
            <PressableScale
              key={preset.shape}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              onPress={() => onSelectCurve(preset.shape)}
              haptic="selection"
              scaleTo={0.96}
              style={[styles.curveCard, selected ? styles.curveSelected : null]}
              testID={`curve-card-${preset.shape}`}
            >
              <View style={styles.curveTop}>
                <AppText variant="label" style={[styles.flex1, { color: selected ? t.colors.onPrimarySoft : t.colors.text }]}>
                  {preset.title}
                </AppText>
                {selected ? (
                  <View style={styles.check}>
                    <Icon name="check" size={13} color={t.colors.onPrimary} strokeWidth={3.2} />
                  </View>
                ) : null}
              </View>
              <EffortHill zones={zones} height={36} showLabels={false} testID={`curve-sparkline-${preset.shape}`} />
              <AppText variant="caption" color="textSecondary">
                {plainZoneText(preset.subtitle)}
              </AppText>
              <AppText variant="caption" color="textMuted">
                {plainZoneText(preset.bestFor)}
              </AppText>
            </PressableScale>
          );
        })}
      </View>
    </Card>
  );
}

const createStyles = (t: Theme) =>
  StyleSheet.create({
    headerRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
    headerText: { flex: 1, gap: 2 },
    preview: { padding: 12, borderRadius: t.radii.lg, backgroundColor: t.colors.surfaceMuted },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
    curveCard: {
      flexGrow: 1,
      flexBasis: 140,
      padding: 12,
      gap: 6,
      borderRadius: t.radii.lg,
      borderWidth: 2,
      borderColor: t.colors.border,
      backgroundColor: t.colors.surface,
    },
    curveSelected: { borderColor: t.colors.primary, backgroundColor: t.colors.primarySoft },
    curveTop: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    flex1: { flex: 1 },
    check: {
      width: 22,
      height: 22,
      borderRadius: 11,
      backgroundColor: t.colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
