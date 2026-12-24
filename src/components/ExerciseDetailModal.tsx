import { Modal, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getVariantById } from '../data/catalog';
import type { VariantSwapReason } from '../engine';
import { CONTENT_MAX_WIDTH, useTheme, useThemedStyles, type Theme } from '../theme';
import { MovementIllustration } from './MovementIllustration';
import { MuscleMapSvg } from './MuscleMapSvg';
import { AppText, Banner, Button, Card, FadeIn, IconButton, Pill, useBottomInset } from './ui';

export interface ExerciseDetailModalProps {
  variantId: string | null;
  visible: boolean;
  onClose: () => void;
  /** When provided, shows 1-tap swap buttons. */
  onSwap?: (reason: Extract<VariantSwapReason, 'joint_pain' | 'too_hard'>) => void;
  swapMessage?: string;
}

const PATTERN_WORDS: Record<string, string> = {
  squat: 'Squat',
  hinge: 'Hinge',
  lunge: 'Lunge',
  push_h: 'Push',
  pull_h: 'Pull',
  push_v: 'Overhead push',
  pull_v: 'Overhead pull',
  core_anti_ext: 'Core',
  core_anti_rot: 'Core',
  core_anti_lat: 'Core',
  carry_loco: 'Carry',
  cardio_cyclic: 'Cardio',
  mobility: 'Mobility',
};

export function ExerciseDetailModal({ variantId, visible, onClose, onSwap, swapMessage }: ExerciseDetailModalProps) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const bottomPad = useBottomInset(t.space.xl);
  const styles = useThemedStyles(createStyles);
  const variant = variantId ? getVariantById(variantId) : undefined;
  // Unmount fully when closed: a lingering web Modal portal can swallow taps.
  if (!visible || !variant) return null;
  return (
    <Modal visible animationType="slide" onRequestClose={onClose} transparent={false}>
      <View
        style={[
          styles.safe,
          {
            paddingTop: Math.max(insets.top, 0),
            paddingLeft: Math.max(insets.left, 0),
            paddingRight: Math.max(insets.right, 0),
          },
        ]}
        testID="exercise-detail-modal"
      >
        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: bottomPad }]}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.header}>
            <View style={styles.headerText}>
              <AppText variant="title" accessibilityRole="header">
                {variant.name}
              </AppText>
              <View style={styles.pills}>
                <Pill label={PATTERN_WORDS[variant.pattern] ?? variant.pattern} tone="primary" />
                <Pill label={variant.posture.charAt(0).toUpperCase() + variant.posture.slice(1)} />
                <Pill label={`Impact ${variant.impactTier}`} />
                {variant.officeSafe ? <Pill label="Office-friendly" tone="success" /> : null}
              </View>
            </View>
            <IconButton icon="close" label="Close exercise details" onPress={onClose} testID="exercise-detail-close" />
          </View>

          <FadeIn>
            <MovementIllustration assetSetId={variant.assetSetId} width={260} testID="detail-illustration" />
          </FadeIn>

          <Card>
            <AppText variant="subheading">Muscles worked</AppText>
            <View style={styles.center}>
              <MuscleMapSvg roles={variant.muscleRoles} mode="detail" showStabilizers testID="detail-muscle-map" />
            </View>
          </Card>

          <Card>
            <AppText variant="subheading">Get set up</AppText>
            {variant.instructions.setup.map((line, i) => (
              <View key={`setup-${i}`} style={styles.bulletRow}>
                <View style={[styles.dot, { backgroundColor: t.colors.primary }]} />
                <AppText style={styles.flex1}>{line}</AppText>
              </View>
            ))}
          </Card>

          <Card>
            <AppText variant="subheading">Step by step</AppText>
            {variant.instructions.steps.map((line, i) => (
              <View key={`step-${i}`} style={styles.stepRow}>
                <View style={styles.stepNum}>
                  <AppText variant="label" style={{ color: t.colors.onAccent }}>
                    {i + 1}
                  </AppText>
                </View>
                <AppText style={styles.flex1}>{line}</AppText>
              </View>
            ))}
          </Card>

          <Banner tone="success" icon="breath" title="Breathing">
            <AppText variant="small" style={{ color: t.colors.success }}>
              {variant.instructions.breathing}
            </AppText>
          </Banner>

          <Card>
            <AppText variant="subheading">Common mistakes</AppText>
            {variant.instructions.commonMistakes.map((m) => (
              <View key={m.mistake} style={styles.mistake}>
                <AppText variant="label">{m.mistake}</AppText>
                <AppText variant="small" color="textMuted">
                  {`Fix: ${m.fix}`}
                </AppText>
              </View>
            ))}
          </Card>

          <Banner tone="warning" title="Stop if" lines={variant.instructions.stopIf} testID="detail-stop-if" />

          {onSwap ? (
            <View style={styles.swapRow}>
              <Button
                label="Kinder on joints"
                icon="swap"
                variant="indigo"
                onPress={() => onSwap('joint_pain')}
                testID="detail-swap-joint"
                style={styles.swapBtn}
              />
              <Button
                label="Make it easier"
                icon="leaf"
                variant="secondary"
                onPress={() => onSwap('too_hard')}
                testID="detail-swap-easier"
                style={styles.swapBtn}
              />
            </View>
          ) : null}
          {swapMessage ? (
            <Banner tone="success" lines={[swapMessage]} live testID="detail-swap-message" />
          ) : null}
        </ScrollView>
      </View>
    </Modal>
  );
}

const createStyles = (t: Theme) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: t.colors.bg },
    content: { padding: t.space.xl, gap: 14, maxWidth: CONTENT_MAX_WIDTH, width: '100%', alignSelf: 'center' },
    header: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 },
    headerText: { flex: 1, gap: 8 },
    pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    center: { alignItems: 'center' },
    bulletRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
    dot: { width: 8, height: 8, borderRadius: 4, marginTop: 8 },
    stepRow: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
    stepNum: {
      width: 28,
      height: 28,
      borderRadius: 14,
      backgroundColor: t.colors.accent,
      alignItems: 'center',
      justifyContent: 'center',
    },
    mistake: { gap: 2, paddingVertical: 4 },
    swapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
    swapBtn: { flexGrow: 1, flexBasis: 148 },
    flex1: { flex: 1 },
  });
