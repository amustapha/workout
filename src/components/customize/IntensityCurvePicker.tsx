import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { SafetyDecision, ScheduledOccurrence, UserProfile } from '../../domain/types';
import {
  INTENSITY_CURVE_PRESETS,
  previewCurvePresetZones,
  type VisualCurveShape,
} from '../../engine';
import { occurrenceZones } from '../home/home-helpers';
import { IntensitySparkline } from '../IntensitySparkline';
import { COLORS } from '../onboarding/theme';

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
  const sessionZones = occurrenceZones(occurrence);

  return (
    <View style={styles.card} testID="customize-curve-picker">
      <View style={styles.headerRow}>
        <View style={styles.headerText}>
          <Text style={styles.title}>Intensity curve (Energy Shape)</Text>
          <Text style={styles.subtitle}>
            Pick how effort flows — peak stays capped at Z{safety.maxZone}
          </Text>
        </View>
        {canReset ? (
          <Pressable
            accessibilityRole="button"
            onPress={onReset}
            style={styles.resetBtn}
            testID="customize-reset-btn"
          >
            <Text style={styles.resetBtnText}>Reset to plan</Text>
          </Pressable>
        ) : null}
      </View>

      <View style={styles.previewBox}>
        <Text style={styles.previewLabel}>Selected session preview ({occurrence.localDate})</Text>
        <IntensitySparkline
          zones={sessionZones}
          width={296}
          height={64}
          testID="customize-live-sparkline"
        />
      </View>

      <View style={styles.grid}>
        {INTENSITY_CURVE_PRESETS.map((preset) => {
          const selected = occurrence.curvePreset === preset.shape;
          const zones = previewCurvePresetZones(preset.shape, profile, safety, 10);
          return (
            <Pressable
              key={preset.shape}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => onSelectCurve(preset.shape)}
              style={[styles.curveCard, selected ? styles.curveCardSelected : null]}
              testID={`curve-card-${preset.shape}`}
            >
              <View style={styles.curveTop}>
                <Text style={[styles.curveTitle, selected ? styles.curveTitleSelected : null]}>
                  {preset.title}
                </Text>
                {selected ? <Text style={styles.activePill}>Active</Text> : null}
              </View>
              <IntensitySparkline
                zones={zones}
                width={136}
                height={38}
                compact
                testID={`curve-sparkline-${preset.shape}`}
              />
              <Text style={styles.curveSubtitle}>{preset.subtitle}</Text>
              <Text style={styles.curveBestFor}>{preset.bestFor}</Text>
            </Pressable>
          );
        })}
      </View>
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
  resetBtn: {
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resetBtnText: { fontSize: 12, fontWeight: '700', color: COLORS.text },
  previewBox: {
    padding: 12,
    borderRadius: 12,
    backgroundColor: COLORS.surfaceMuted,
    alignItems: 'center',
    gap: 6,
  },
  previewLabel: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  curveCard: {
    flexGrow: 1,
    minWidth: 150,
    flexBasis: '46%',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    gap: 6,
  },
  curveCardSelected: {
    borderColor: COLORS.primaryBorder,
    backgroundColor: COLORS.primarySoft,
  },
  curveTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  curveTitle: { fontSize: 14, fontWeight: '700', color: COLORS.text, flexShrink: 1 },
  curveTitleSelected: { color: COLORS.primary },
  activePill: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primary,
    backgroundColor: '#DBEAFE',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 999,
  },
  curveSubtitle: { fontSize: 12, color: COLORS.textSecondary },
  curveBestFor: { fontSize: 11, color: COLORS.textMuted },
});
