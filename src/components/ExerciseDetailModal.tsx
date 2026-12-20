import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getVariantById } from '../data/catalog';
import type { VariantSwapReason } from '../engine';
import { MovementIllustration } from './MovementIllustration';
import { MuscleMapSvg } from './MuscleMapSvg';
import { COLORS } from './onboarding/theme';

export interface ExerciseDetailModalProps {
  variantId: string | null;
  visible: boolean;
  onClose: () => void;
  /** When provided, shows 1-tap swap buttons. */
  onSwap?: (reason: Extract<VariantSwapReason, 'joint_pain' | 'too_hard'>) => void;
  swapMessage?: string;
}

export function ExerciseDetailModal({ variantId, visible, onClose, onSwap, swapMessage }: ExerciseDetailModalProps) {
  const variant = variantId ? getVariantById(variantId) : undefined;
  // Unmount fully when closed: a lingering web Modal portal can swallow taps.
  if (!visible || !variant) return null;
  return (
    <Modal visible animationType="slide" onRequestClose={onClose} transparent={false}>
      <SafeAreaView style={styles.safe} edges={['top', 'bottom', 'left', 'right']} testID="exercise-detail-modal">
        {variant ? (
          <ScrollView contentContainerStyle={styles.content}>
            <View style={styles.header}>
              <Text style={styles.title} accessibilityRole="header">
                {variant.name}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close exercise details"
                onPress={onClose}
                style={styles.closeBtn}
                testID="exercise-detail-close"
              >
                <Text style={styles.closeText}>Close</Text>
              </Pressable>
            </View>

            <View style={styles.center}>
              <MovementIllustration assetSetId={variant.assetSetId} width={300} testID="detail-illustration" />
            </View>
            <View style={styles.center}>
              <MuscleMapSvg roles={variant.muscleRoles} mode="detail" showStabilizers testID="detail-muscle-map" />
            </View>

            <Section title="Setup" lines={variant.instructions.setup} />
            <Section title="Steps" lines={variant.instructions.steps} numbered />
            <View style={styles.block}>
              <Text style={styles.sectionTitle}>Breathing</Text>
              <Text style={styles.line}>{variant.instructions.breathing}</Text>
            </View>
            <View style={styles.block}>
              <Text style={styles.sectionTitle}>Common mistakes</Text>
              {variant.instructions.commonMistakes.map((m) => (
                <Text key={m.mistake} style={styles.line}>
                  • {m.mistake} — {m.fix}
                </Text>
              ))}
            </View>
            <View style={styles.stopBlock} testID="detail-stop-if">
              <Text style={styles.stopTitle}>Stop if</Text>
              {variant.instructions.stopIf.map((line) => (
                <Text key={line} style={styles.stopLine}>
                  • {line}
                </Text>
              ))}
            </View>

            {onSwap ? (
              <View style={styles.swapRow}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => onSwap('joint_pain')}
                  style={styles.swapBtn}
                  testID="detail-swap-joint"
                >
                  <Text style={styles.swapText}>Swap for Joint Comfort</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => onSwap('too_hard')}
                  style={styles.swapBtn}
                  testID="detail-swap-easier"
                >
                  <Text style={styles.swapText}>Easier</Text>
                </Pressable>
              </View>
            ) : null}
            {swapMessage ? (
              <Text style={styles.swapMessage} accessibilityLiveRegion="polite" testID="detail-swap-message">
                {swapMessage}
              </Text>
            ) : null}
          </ScrollView>
        ) : null}
      </SafeAreaView>
    </Modal>
  );
}

function Section({ title, lines, numbered }: { title: string; lines: readonly string[]; numbered?: boolean }) {
  return (
    <View style={styles.block}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {lines.map((line, i) => (
        <Text key={`${title}-${i}`} style={styles.line}>
          {numbered ? `${i + 1}. ` : '• '}
          {line}
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 20, gap: 14, maxWidth: 680, width: '100%', alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  title: { flex: 1, fontSize: 22, fontWeight: '800', color: COLORS.text },
  closeBtn: {
    minHeight: 44,
    minWidth: 64,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: { fontSize: 14, fontWeight: '700', color: COLORS.text },
  center: { alignItems: 'center' },
  block: { gap: 4 },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: COLORS.text },
  line: { fontSize: 14, lineHeight: 21, color: COLORS.textSecondary },
  stopBlock: {
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.warningBorder,
    backgroundColor: COLORS.warningBg,
    gap: 4,
  },
  stopTitle: { fontSize: 15, fontWeight: '700', color: COLORS.warningText },
  stopLine: { fontSize: 14, lineHeight: 20, color: COLORS.warningText },
  swapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  swapBtn: {
    flexGrow: 1,
    minHeight: 48,
    paddingHorizontal: 16,
    borderRadius: 10,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swapText: { fontSize: 15, fontWeight: '700', color: '#FFFFFF' },
  swapMessage: { fontSize: 13, color: COLORS.textSecondary },
});
