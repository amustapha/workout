import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { JOINTS, type EffortFeedback, type Joint } from '../../domain/types';
import { CONTENT_MAX_WIDTH, useTheme, useThemedStyles, type Theme } from '../../theme';
import { plainZoneText } from '../effort-helpers';
import {
  AppText,
  Banner,
  Button,
  Celebration,
  Chip,
  FadeIn,
  Icon,
  PressableScale,
  ProgressRing,
  ToggleRow,
  type IconName,
} from '../ui';

export interface FeedbackSubmission {
  effort: EffortFeedback;
  painFlags: Array<{ joint: Joint; score: number }>;
}

export interface SessionFeedbackSheetProps {
  partial: boolean;
  completionPct: number;
  /** Active minutes logged in this session (for the celebration header). */
  activeMinutes?: number;
  initialPain?: { joint: Joint; score: number };
  /** Resolves with the adaptation message once the result is saved. */
  onSubmit: (submission: FeedbackSubmission) => Promise<string>;
  onDone: () => void;
}

const EFFORTS: ReadonlyArray<{ id: EffortFeedback; label: string; hint: string; icon: IconName; tint: 0 | 1 | 2 | 3 }> = [
  { id: 'too_easy', label: 'Too easy', hint: 'I had plenty left', icon: 'leaf', tint: 2 },
  { id: 'just_right', label: 'Just right', hint: 'Challenging but doable', icon: 'target', tint: 0 },
  { id: 'too_hard', label: 'Too hard', hint: 'I struggled to keep up', icon: 'alert', tint: 1 },
];

const SCORES = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;

export function SessionFeedbackSheet({
  partial,
  completionPct,
  activeMinutes,
  initialPain,
  onSubmit,
  onDone,
}: SessionFeedbackSheetProps) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const styles = useThemedStyles(createStyles);
  const [showPain, setShowPain] = useState(Boolean(initialPain));
  const [joint, setJoint] = useState<Joint>(initialPain?.joint ?? 'knee');
  const [score, setScore] = useState<number>(initialPain?.score ?? 0);
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [picked, setPicked] = useState<EffortFeedback | null>(null);

  const submit = async (effort: EffortFeedback) => {
    if (saving || message) return;
    setPicked(effort);
    setSaving(true);
    try {
      const painFlags = showPain && score > 0 ? [{ joint, score }] : [];
      setMessage(await onSubmit({ effort, painFlags }));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView
      contentContainerStyle={[styles.content, { paddingBottom: t.space.xl + Math.max(insets.bottom, 0) }]}
      testID="session-feedback"
    >
      <View style={styles.hero}>
        {partial ? null : <Celebration size={260} />}
        <ProgressRing
          progress={completionPct / 100}
          size={148}
          stroke={14}
          color={partial ? t.colors.primary : t.colors.successStrong}
          fill={t.colors.surface}
          durationMs={1200}
          accessibilityLabel={`${completionPct}% of the session completed`}
        >
          {partial ? (
            <AppText variant="title">{`${completionPct}%`}</AppText>
          ) : (
            <Icon name="check" size={56} color={t.colors.successStrong} strokeWidth={3.2} />
          )}
        </ProgressRing>
      </View>

      <FadeIn delay={150} style={styles.headline}>
        <AppText variant="display" align="center" accessibilityRole="header">
          {partial ? 'Saved — every minute counts' : 'You did it!'}
        </AppText>
        <AppText color="textMuted" align="center">
          {partial
            ? `You completed ${completionPct}% and your partial work is recorded.`
            : `${activeMinutes ?? 0} active minutes in the bank. How did that feel?`}
        </AppText>
      </FadeIn>

      {message ? (
        <FadeIn style={styles.result} testID="feedback-result">
          <Banner tone="success" icon="sparkle" title="Thanks — noted for next time" live>
            <AppText variant="small" style={{ color: t.colors.success }}>
              {plainZoneText(message)}
            </AppText>
          </Banner>
          <Button label="Back to Today" icon="sun" size="lg" onPress={onDone} testID="feedback-done" />
        </FadeIn>
      ) : (
        <>
          <View style={styles.efforts}>
            {EFFORTS.map((e) => {
              const isPicked = picked === e.id;
              return (
                <PressableScale
                  key={e.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${e.label}. ${e.hint}`}
                  disabled={saving}
                  onPress={() => void submit(e.id)}
                  haptic="medium"
                  scaleTo={0.96}
                  style={[styles.effortCard, isPicked ? styles.effortPicked : null]}
                  testID={`feedback-${e.id}`}
                >
                  <View style={[styles.effortIcon, { backgroundColor: t.colors.tints[e.tint] }]}>
                    <Icon name={e.icon} size={24} color={t.colors.text} />
                  </View>
                  <View style={styles.flex1}>
                    <AppText variant="subheading">{e.label}</AppText>
                    <AppText variant="small" color="textMuted">
                      {e.hint}
                    </AppText>
                  </View>
                  <Icon name="chevronRight" size={20} color={t.colors.textMuted} />
                </PressableScale>
              );
            })}
          </View>

          <ToggleRow
            title="Any joint discomfort?"
            subtitle="Tell us before you pick how it felt, so we can adjust"
            value={showPain}
            onValueChange={setShowPain}
            testID="feedback-pain-toggle"
          />
          {showPain ? (
            <FadeIn offset={-6} style={styles.painBox}>
              <AppText variant="caption" color="textMuted">
                Where?
              </AppText>
              <View style={styles.chipRow}>
                {JOINTS.map((j) => (
                  <Chip
                    key={j}
                    label={j.charAt(0).toUpperCase() + j.slice(1)}
                    size="sm"
                    role="radio"
                    selected={joint === j}
                    onPress={() => setJoint(j)}
                    testID={`feedback-joint-${j}`}
                  />
                ))}
              </View>
              <AppText variant="caption" color="textMuted">{`How much? ${score} out of 10`}</AppText>
              <View style={styles.chipRow}>
                {SCORES.map((n) => (
                  <Chip
                    key={n}
                    label={String(n)}
                    size="sm"
                    role="radio"
                    accessibilityLabel={`Discomfort ${n} out of 10`}
                    selected={score === n}
                    onPress={() => setScore(n)}
                    testID={`feedback-score-${n}`}
                    style={styles.scoreChip}
                  />
                ))}
              </View>
              <AppText variant="caption" color="textMuted">
                Then tap how the session felt above.
              </AppText>
            </FadeIn>
          ) : null}
        </>
      )}
    </ScrollView>
  );
}

const createStyles = (t: Theme) =>
  StyleSheet.create({
    content: {
      padding: t.space.xl,
      paddingTop: t.space.xxl,
      gap: 16,
      maxWidth: CONTENT_MAX_WIDTH,
      width: '100%',
      alignSelf: 'center',
    },
    hero: { alignItems: 'center', justifyContent: 'center', height: 200 },
    headline: { gap: 6 },
    result: { gap: 14 },
    efforts: { gap: 10 },
    effortCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      minHeight: 72,
      padding: 14,
      borderRadius: t.radii.lg,
      borderWidth: 2,
      borderColor: t.colors.border,
      backgroundColor: t.colors.surface,
    },
    effortPicked: { borderColor: t.colors.primary, backgroundColor: t.colors.primarySoft },
    effortIcon: { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
    flex1: { flex: 1 },
    painBox: { gap: 8 },
    chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    scoreChip: { minWidth: 44 },
  });
