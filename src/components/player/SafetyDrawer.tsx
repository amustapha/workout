import { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { JOINTS, type Joint } from '../../domain/types';
import { COLORS, onboardingSharedStyles as shared } from '../onboarding/theme';

export const EMERGENCY_SYMPTOMS = [
  'Chest pain or pressure',
  'Severe shortness of breath',
  'Dizzy or about to faint',
  'Racing or irregular heartbeat',
] as const;

export interface SafetyDrawerProps {
  visible: boolean;
  onClose: () => void;
  onEmergency: (symptom: string) => void;
  onPainSwap: (joint: Joint, score: number) => void;
  onPainStop: (joint: Joint, score: number) => void;
  onBreakResume: () => void;
  onBreakEnd: () => void;
}

type View_ = 'menu' | 'pain' | 'break';

const PAIN_SCORES = [4, 5, 6, 7, 8, 9, 10] as const;

export function SafetyDrawer({
  visible,
  onClose,
  onEmergency,
  onPainSwap,
  onPainStop,
  onBreakResume,
  onBreakEnd,
}: SafetyDrawerProps) {
  const [view, setView] = useState<View_>('menu');
  const [joint, setJoint] = useState<Joint>('knee');
  const [score, setScore] = useState<number>(4);

  useEffect(() => {
    if (!visible) setView('menu');
  }, [visible]);

  const close = () => {
    setView('menu');
    onClose();
  };

  if (!visible) return null;

  return (
    <Modal visible animationType="slide" transparent onRequestClose={close}>
      <View style={styles.backdrop}>
        <SafeAreaView style={styles.sheet} edges={['bottom', 'left', 'right']} testID="safety-drawer">
          <ScrollView contentContainerStyle={styles.content}>
            <Text style={styles.title} accessibilityRole="header">
              Not feeling well?
            </Text>
            <Text style={styles.lead}>The timer is paused. It will not restart until you tap Resume.</Text>

            {view === 'menu' ? (
              <>
                <Text style={styles.sectionRed}>Emergency symptoms — tap to stop now</Text>
                {EMERGENCY_SYMPTOMS.map((sym, i) => (
                  <Pressable
                    key={sym}
                    accessibilityRole="button"
                    onPress={() => onEmergency(sym)}
                    style={styles.emergencyBtn}
                    testID={`drawer-emergency-${i}`}
                  >
                    <Text style={styles.emergencyText}>{sym}</Text>
                  </Pressable>
                ))}
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setView('pain')}
                  style={styles.option}
                  testID="drawer-pain"
                >
                  <Text style={styles.optionText}>Sharp joint pain (4/10 or more)</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setView('break')}
                  style={styles.option}
                  testID="drawer-break"
                >
                  <Text style={styles.optionText}>I just need a break</Text>
                </Pressable>
                <Pressable accessibilityRole="button" onPress={close} style={styles.link} testID="drawer-close">
                  <Text style={styles.linkText}>Back to workout (stays paused)</Text>
                </Pressable>
              </>
            ) : null}

            {view === 'pain' ? (
              <>
                <Text style={styles.section}>Which joint?</Text>
                <View style={shared.chipRow}>
                  {JOINTS.map((j) => (
                    <Pressable
                      key={j}
                      accessibilityRole="button"
                      accessibilityState={{ selected: joint === j }}
                      onPress={() => setJoint(j)}
                      style={[shared.chip, joint === j && shared.chipSelected]}
                      testID={`drawer-joint-${j}`}
                    >
                      <Text style={[shared.chipText, joint === j && shared.chipTextSelected]}>{j}</Text>
                    </Pressable>
                  ))}
                </View>
                <Text style={styles.section}>Pain level (0–10)</Text>
                <View style={shared.chipRow}>
                  {PAIN_SCORES.map((n) => (
                    <Pressable
                      key={n}
                      accessibilityRole="button"
                      accessibilityState={{ selected: score === n }}
                      onPress={() => setScore(n)}
                      style={[shared.chip, score === n && shared.chipSelected]}
                      testID={`drawer-score-${n}`}
                    >
                      <Text style={[shared.chipText, score === n && shared.chipTextSelected]}>{n}</Text>
                    </Pressable>
                  ))}
                </View>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => onPainSwap(joint, score)}
                  style={styles.primary}
                  testID="drawer-pain-swap"
                >
                  <Text style={styles.primaryText}>Swap to a safer exercise</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => onPainStop(joint, score)}
                  style={styles.option}
                  testID="drawer-pain-stop"
                >
                  <Text style={styles.optionText}>Stop for today (saves your work so far)</Text>
                </Pressable>
                <Pressable accessibilityRole="button" onPress={() => setView('menu')} style={styles.link} testID="drawer-back">
                  <Text style={styles.linkText}>Back</Text>
                </Pressable>
              </>
            ) : null}

            {view === 'break' ? (
              <>
                <View style={styles.breathBox} testID="drawer-breathing-cue">
                  <Text style={styles.breathTitle}>Pursed-lip breathing</Text>
                  <Text style={styles.breathText}>Inhale 3s · Exhale 5s</Text>
                  <Text style={styles.lead}>Breathe in through your nose, then out slowly through pursed lips.</Text>
                </View>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    setView('menu');
                    onBreakResume();
                  }}
                  style={styles.primary}
                  testID="drawer-break-resume"
                >
                  <Text style={styles.primaryText}>Resume when ready</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={onBreakEnd}
                  style={styles.option}
                  testID="drawer-break-end"
                >
                  <Text style={styles.optionText}>End session for today</Text>
                </Pressable>
                <Pressable accessibilityRole="button" onPress={() => setView('menu')} style={styles.link} testID="drawer-back">
                  <Text style={styles.linkText}>Back</Text>
                </Pressable>
              </>
            ) : null}
          </ScrollView>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.55)', justifyContent: 'flex-end' },
  sheet: {
    maxHeight: '90%',
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    width: '100%',
    maxWidth: 680,
    alignSelf: 'center',
  },
  content: { padding: 20, gap: 10 },
  title: { fontSize: 22, fontWeight: '800', color: COLORS.text },
  lead: { fontSize: 14, lineHeight: 20, color: COLORS.textSecondary },
  section: { fontSize: 14, fontWeight: '700', color: COLORS.text, marginTop: 6 },
  sectionRed: { fontSize: 14, fontWeight: '800', color: COLORS.emergencyRed, marginTop: 6 },
  emergencyBtn: {
    minHeight: 52,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: COLORS.emergencyRed,
    backgroundColor: COLORS.emergencyBg,
    justifyContent: 'center',
  },
  emergencyText: { fontSize: 16, fontWeight: '700', color: COLORS.emergencyText },
  option: {
    minHeight: 52,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    justifyContent: 'center',
  },
  optionText: { fontSize: 16, fontWeight: '600', color: COLORS.text },
  primary: {
    minHeight: 52,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryText: { fontSize: 16, fontWeight: '800', color: '#FFFFFF' },
  link: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  linkText: { fontSize: 14, fontWeight: '600', color: COLORS.primary },
  breathBox: {
    padding: 16,
    borderRadius: 12,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    gap: 4,
  },
  breathTitle: { fontSize: 14, fontWeight: '700', color: COLORS.primary },
  breathText: { fontSize: 24, fontWeight: '800', color: COLORS.text },
});
