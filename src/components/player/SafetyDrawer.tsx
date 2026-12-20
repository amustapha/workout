import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Modal, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { JOINTS, type Joint } from '../../domain/types';
import { CONTENT_MAX_WIDTH, USE_NATIVE_DRIVER, useReducedMotion, useTheme, useThemedStyles, type Theme } from '../../theme';
import { AppText, Button, Chip, Icon, PressableScale, type IconName } from '../ui';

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
const INHALE_MS = 3000;
const EXHALE_MS = 5000;

/** Pursed-lip breathing pacer: the circle grows for 3 s (in) and shrinks for 5 s (out). */
function BreathingGuide() {
  const t = useTheme();
  const reduced = useReducedMotion();
  const scale = useRef(new Animated.Value(0.6)).current;
  const [phase, setPhase] = useState<'in' | 'out'>('in');

  useEffect(() => {
    if (reduced) return undefined;
    let alive = true;
    const cycle = () => {
      if (!alive) return;
      setPhase('in');
      Animated.timing(scale, { toValue: 1, duration: INHALE_MS, easing: Easing.inOut(Easing.sin), useNativeDriver: USE_NATIVE_DRIVER }).start(() => {
        if (!alive) return;
        setPhase('out');
        Animated.timing(scale, { toValue: 0.6, duration: EXHALE_MS, easing: Easing.inOut(Easing.sin), useNativeDriver: USE_NATIVE_DRIVER }).start(cycle);
      });
    };
    cycle();
    return () => {
      alive = false;
      scale.stopAnimation();
    };
  }, [reduced, scale]);

  let cue = phase === 'in' ? 'Breathe in' : 'Breathe out';
  if (reduced) cue = 'In 3 · Out 5';

  return (
    <View style={guideStyles.wrap}>
      <Animated.View
        style={[guideStyles.circle, { backgroundColor: t.colors.successSoft, borderColor: t.colors.successStrong, transform: [{ scale }] }]}
      />
      <View style={guideStyles.label} pointerEvents="none">
        <AppText variant="heading" style={{ color: t.colors.success }}>
          {cue}
        </AppText>
      </View>
    </View>
  );
}

function OptionRow({ icon, label, onPress, testID }: { icon: IconName; label: string; onPress: () => void; testID: string }) {
  const t = useTheme();
  const styles = useThemedStyles(createStyles);
  return (
    <PressableScale accessibilityRole="button" onPress={onPress} haptic="selection" scaleTo={0.97} style={styles.option} testID={testID}>
      <View style={[styles.optionIcon, { backgroundColor: t.colors.primarySoft }]}>
        <Icon name={icon} size={22} color={t.colors.onPrimarySoft} />
      </View>
      <AppText variant="label" style={styles.flex1}>
        {label}
      </AppText>
      <Icon name="chevronRight" size={20} color={t.colors.textMuted} />
    </PressableScale>
  );
}

export function SafetyDrawer({
  visible,
  onClose,
  onEmergency,
  onPainSwap,
  onPainStop,
  onBreakResume,
  onBreakEnd,
}: SafetyDrawerProps) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const styles = useThemedStyles(createStyles);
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
        <View
          style={[
            styles.sheet,
            {
              paddingBottom: Math.max(insets.bottom, 0),
              paddingLeft: Math.max(insets.left, 0),
              paddingRight: Math.max(insets.right, 0),
            },
          ]}
          testID="safety-drawer"
        >
          <View style={styles.handle} />
          <ScrollView contentContainerStyle={styles.content}>
            <AppText variant="title" accessibilityRole="header">
              Not feeling well?
            </AppText>
            <AppText color="textMuted">The timer is paused. It will not restart until you tap Resume.</AppText>

            {view === 'menu' ? (
              <>
                <AppText variant="eyebrow" style={{ color: t.colors.emergencyText }}>
                  Emergency symptoms — tap to stop now
                </AppText>
                <View style={styles.list}>
                  {EMERGENCY_SYMPTOMS.map((sym, i) => (
                    <Button
                      key={sym}
                      label={sym}
                      icon="alert"
                      variant="dangerSoft"
                      haptic="error"
                      onPress={() => onEmergency(sym)}
                      testID={`drawer-emergency-${i}`}
                    />
                  ))}
                </View>
                <AppText variant="eyebrow" color="textMuted">
                  Something else
                </AppText>
                <View style={styles.list}>
                  <OptionRow icon="heart" label="Sharp joint pain (4/10 or more)" onPress={() => setView('pain')} testID="drawer-pain" />
                  <OptionRow icon="breath" label="I just need a break" onPress={() => setView('break')} testID="drawer-break" />
                </View>
                <Button label="Back to workout (stays paused)" variant="ghost" onPress={close} testID="drawer-close" />
              </>
            ) : null}

            {view === 'pain' ? (
              <>
                <AppText variant="subheading">Which joint?</AppText>
                <View style={styles.chipRow}>
                  {JOINTS.map((j) => (
                    <Chip
                      key={j}
                      role="radio"
                      label={j.charAt(0).toUpperCase() + j.slice(1)}
                      selected={joint === j}
                      onPress={() => setJoint(j)}
                      testID={`drawer-joint-${j}`}
                    />
                  ))}
                </View>
                <AppText variant="subheading">How bad is it? (0–10)</AppText>
                <View style={styles.chipRow}>
                  {PAIN_SCORES.map((n) => (
                    <Chip
                      key={n}
                      role="radio"
                      label={String(n)}
                      selected={score === n}
                      onPress={() => setScore(n)}
                      testID={`drawer-score-${n}`}
                      style={styles.scoreChip}
                    />
                  ))}
                </View>
                <Button label="Swap to a safer exercise" icon="swap" variant="indigo" size="lg" onPress={() => onPainSwap(joint, score)} testID="drawer-pain-swap" />
                <Button label="Stop for today (saves your work so far)" variant="outline" onPress={() => onPainStop(joint, score)} testID="drawer-pain-stop" />
                <Button label="Back" icon="chevronLeft" variant="ghost" onPress={() => setView('menu')} testID="drawer-back" />
              </>
            ) : null}

            {view === 'break' ? (
              <>
                <View style={styles.breathBox} testID="drawer-breathing-cue">
                  <AppText variant="subheading" align="center">
                    Pursed-lip breathing
                  </AppText>
                  <BreathingGuide />
                  <AppText variant="label" align="center" style={{ color: t.colors.success }}>
                    Inhale 3s · Exhale 5s
                  </AppText>
                  <AppText color="textMuted" align="center">
                    Breathe in through your nose, then out slowly through pursed lips.
                  </AppText>
                </View>
                <Button
                  label="Resume when ready"
                  icon="play"
                  size="lg"
                  onPress={() => {
                    setView('menu');
                    onBreakResume();
                  }}
                  testID="drawer-break-resume"
                />
                <Button label="End session for today" variant="outline" onPress={onBreakEnd} testID="drawer-break-end" />
                <Button label="Back" icon="chevronLeft" variant="ghost" onPress={() => setView('menu')} testID="drawer-back" />
              </>
            ) : null}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const guideStyles = StyleSheet.create({
  wrap: { width: 170, height: 170, alignSelf: 'center', alignItems: 'center', justifyContent: 'center' },
  circle: { position: 'absolute', width: 170, height: 170, borderRadius: 85, borderWidth: 3 },
  label: { alignItems: 'center', justifyContent: 'center' },
});

const createStyles = (t: Theme) =>
  StyleSheet.create({
    backdrop: { flex: 1, backgroundColor: t.colors.backdrop, justifyContent: 'flex-end' },
    sheet: {
      maxHeight: '92%',
      backgroundColor: t.colors.bg,
      borderTopLeftRadius: t.radii.xxl,
      borderTopRightRadius: t.radii.xxl,
      width: '100%',
      maxWidth: CONTENT_MAX_WIDTH,
      alignSelf: 'center',
    },
    handle: {
      width: 44,
      height: 5,
      borderRadius: 3,
      backgroundColor: t.colors.borderStrong,
      alignSelf: 'center',
      marginTop: 10,
    },
    content: { padding: t.space.xl, gap: 12 },
    list: { gap: 8 },
    option: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      minHeight: 60,
      paddingHorizontal: 12,
      borderRadius: t.radii.lg,
      backgroundColor: t.colors.surface,
      borderWidth: 1.5,
      borderColor: t.colors.border,
    },
    optionIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
    flex1: { flex: 1 },
    chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    scoreChip: { minWidth: 48 },
    breathBox: { gap: 10, padding: 16, borderRadius: t.radii.xl, backgroundColor: t.colors.surface },
  });
