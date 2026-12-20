import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { JOINTS, type EffortFeedback, type Joint } from '../../domain/types';
import { COLORS, onboardingSharedStyles as shared } from '../onboarding/theme';

export interface FeedbackSubmission {
  effort: EffortFeedback;
  painFlags: Array<{ joint: Joint; score: number }>;
}

export interface SessionFeedbackSheetProps {
  partial: boolean;
  completionPct: number;
  initialPain?: { joint: Joint; score: number };
  /** Resolves with the adaptation message once the result is saved. */
  onSubmit: (submission: FeedbackSubmission) => Promise<string>;
  onDone: () => void;
}

const EFFORTS: ReadonlyArray<{ id: EffortFeedback; label: string }> = [
  { id: 'too_easy', label: 'Too easy' },
  { id: 'just_right', label: 'Just right' },
  { id: 'too_hard', label: 'Too hard' },
];

const SCORES = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;

export function SessionFeedbackSheet({
  partial,
  completionPct,
  initialPain,
  onSubmit,
  onDone,
}: SessionFeedbackSheetProps) {
  const [showPain, setShowPain] = useState(Boolean(initialPain));
  const [joint, setJoint] = useState<Joint>(initialPain?.joint ?? 'knee');
  const [score, setScore] = useState<number>(initialPain?.score ?? 0);
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async (effort: EffortFeedback) => {
    if (saving || message) return;
    setSaving(true);
    try {
      const painFlags = showPain && score > 0 ? [{ joint, score }] : [];
      setMessage(await onSubmit({ effort, painFlags }));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.content} testID="session-feedback">
      <Text style={styles.title} accessibilityRole="header">
        {partial ? 'Session saved' : 'Nice work'}
      </Text>
      <Text style={styles.lead}>
        {partial ? `You completed ${completionPct}% — your partial work is recorded.` : 'How did that feel?'}
      </Text>

      {message ? (
        <View style={styles.resultBox} testID="feedback-result">
          <Text style={styles.resultText} accessibilityLiveRegion="polite">
            {message}
          </Text>
          <Pressable accessibilityRole="button" onPress={onDone} style={styles.primary} testID="feedback-done">
            <Text style={styles.primaryText}>Back to Home</Text>
          </Pressable>
        </View>
      ) : (
        <>
          <View style={styles.effortRow}>
            {EFFORTS.map((e) => (
              <Pressable
                key={e.id}
                accessibilityRole="button"
                disabled={saving}
                onPress={() => void submit(e.id)}
                style={styles.effortBtn}
                testID={`feedback-${e.id}`}
              >
                <Text style={styles.effortText}>{e.label}</Text>
              </Pressable>
            ))}
          </View>

          <View style={styles.painToggle}>
            <Text style={styles.painLabel}>Any joint discomfort?</Text>
            <Switch
              value={showPain}
              onValueChange={setShowPain}
              accessibilityLabel="Any joint discomfort?"
              testID="feedback-pain-toggle"
            />
          </View>
          {showPain ? (
            <View style={styles.painBox}>
              <View style={shared.chipRow}>
                {JOINTS.map((j) => (
                  <Pressable
                    key={j}
                    accessibilityRole="button"
                    accessibilityState={{ selected: joint === j }}
                    onPress={() => setJoint(j)}
                    style={[shared.chip, joint === j && shared.chipSelected]}
                    testID={`feedback-joint-${j}`}
                  >
                    <Text style={[shared.chipText, joint === j && shared.chipTextSelected]}>{j}</Text>
                  </Pressable>
                ))}
              </View>
              <Text style={styles.painLabel}>Discomfort 0–10: {score}</Text>
              <View style={styles.scoreRow}>
                {SCORES.map((n) => (
                  <Pressable
                    key={n}
                    accessibilityRole="button"
                    accessibilityLabel={`Discomfort ${n} out of 10`}
                    accessibilityState={{ selected: score === n }}
                    onPress={() => setScore(n)}
                    style={[styles.scoreBtn, score === n && styles.scoreBtnSelected]}
                    testID={`feedback-score-${n}`}
                  >
                    <Text style={[styles.scoreText, score === n && styles.scoreTextSelected]}>{n}</Text>
                  </Pressable>
                ))}
              </View>
              <Text style={shared.helperText}>Then tap how the session felt above.</Text>
            </View>
          ) : null}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, gap: 14, maxWidth: 680, width: '100%', alignSelf: 'center' },
  title: { fontSize: 26, fontWeight: '800', color: COLORS.text },
  lead: { fontSize: 15, lineHeight: 22, color: COLORS.textSecondary },
  effortRow: { gap: 10 },
  effortBtn: {
    minHeight: 60,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: COLORS.primaryBorder,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  effortText: { fontSize: 18, fontWeight: '800', color: COLORS.primary },
  painToggle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 },
  painLabel: { fontSize: 15, fontWeight: '600', color: COLORS.text },
  painBox: { gap: 10 },
  scoreRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  scoreBtn: {
    minWidth: 44,
    minHeight: 44,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scoreBtnSelected: { borderColor: COLORS.primaryBorder, backgroundColor: COLORS.primarySoft },
  scoreText: { fontSize: 15, fontWeight: '600', color: COLORS.text },
  scoreTextSelected: { color: COLORS.primary },
  resultBox: {
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.successBorder,
    backgroundColor: COLORS.successBg,
    gap: 12,
  },
  resultText: { fontSize: 15, lineHeight: 22, color: COLORS.successText },
  primary: {
    minHeight: 52,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryText: { fontSize: 16, fontWeight: '800', color: '#FFFFFF' },
});
