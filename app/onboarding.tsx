import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Step1Goal } from '../src/components/onboarding/Step1Goal';
import { Step2Body } from '../src/components/onboarding/Step2Body';
import { Step3Schedule } from '../src/components/onboarding/Step3Schedule';
import { Step4EquipmentJoints } from '../src/components/onboarding/Step4EquipmentJoints';
import { Step5Stamina } from '../src/components/onboarding/Step5Stamina';
import { Step6Safety, type BooleanTriageKey } from '../src/components/onboarding/Step6Safety';
import { Step7Preview } from '../src/components/onboarding/Step7Preview';
import { AppText, Button, FadeIn } from '../src/components/ui';
import type { ConditionFlag, Joint, TimeWindow } from '../src/domain/types';
import {
  canGenerateWorkout,
  compileWeekPlan,
  createDefaultOnboardingDraft,
  evaluateOnboardingSafety,
  getCurrentWeekStartDate,
  validateStep2Body,
  type EquipmentOptionId,
  type OnboardingDraft,
  type SafetyTriageAnswers,
} from '../src/engine';
import { useWorkoutActions } from '../src/state/workout-store';
import { CONTENT_MAX_WIDTH, useReducedMotion, useThemedStyles, type Theme } from '../src/theme';

const TOTAL_STEPS = 7;

export default function OnboardingScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { completeOnboarding, recordSafetyDecision } = useWorkoutActions();
  const styles = useThemedStyles(createStyles);
  const reduced = useReducedMotion();
  const [step, setStep] = useState(1);
  const [direction, setDirection] = useState<1 | -1>(1);
  const progress = useRef(new Animated.Value(1 / TOTAL_STEPS)).current;
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState<OnboardingDraft>(() => createDefaultOnboardingDraft());

  const { profile, decision } = useMemo(() => evaluateOnboardingSafety(draft), [draft]);
  const weekStartDate = useMemo(() => getCurrentWeekStartDate(), []);
  const previewPlan = useMemo(
    () => compileWeekPlan(profile, decision, weekStartDate),
    [profile, decision, weekStartDate],
  );

  const canAdvanceFromStep6 = canGenerateWorkout(decision);
  const step2Validation = useMemo(() => validateStep2Body(draft), [draft]);
  const isOptionalStep = step === 4 || step === 5;

  const handleToggleWindow = (win: TimeWindow) => {
    setDraft((prev) => {
      const exists = prev.preferredWindows.includes(win);
      if (exists && prev.preferredWindows.length === 1) {
        return prev;
      }
      const next = exists
        ? prev.preferredWindows.filter((w) => w !== win)
        : [...prev.preferredWindows, win];
      return { ...prev, preferredWindows: next };
    });
  };

  const handleToggleEquipment = (opt: EquipmentOptionId) => {
    setDraft((prev) => {
      if (opt === 'none') {
        return { ...prev, equipmentOptions: ['none'] };
      }
      const withoutNone = prev.equipmentOptions.filter((e) => e !== 'none');
      const exists = withoutNone.includes(opt);
      const next = exists ? withoutNone.filter((e) => e !== opt) : [...withoutNone, opt];
      return { ...prev, equipmentOptions: next.length === 0 ? ['none'] : next };
    });
  };

  const handleToggleJoint = (joint: Joint) => {
    setDraft((prev) => {
      const exists = prev.jointFlags.some((f) => f.joint === joint);
      const next = exists
        ? prev.jointFlags.filter((f) => f.joint !== joint)
        : [...prev.jointFlags, { joint, severity: 1 as const }];
      return { ...prev, jointFlags: next };
    });
  };

  const handleChangeJointSeverity = (joint: Joint, severity: 1 | 2 | 3) => {
    setDraft((prev) => ({
      ...prev,
      jointFlags: prev.jointFlags.map((f) => (f.joint === joint ? { ...f, severity } : f)),
    }));
  };

  const handleToggleSafetyAnswer = (key: BooleanTriageKey) => {
    setDraft((prev) => {
      const currentVal = Boolean(prev.safetyAnswers[key]);
      return {
        ...prev,
        clinicianCleared: currentVal ? prev.clinicianCleared : false,
        safetyAnswers: {
          ...prev.safetyAnswers,
          [key]: !currentVal,
        },
      };
    });
  };

  const handleToggleCondition = (flag: ConditionFlag, triageKey?: BooleanTriageKey) => {
    setDraft((prev) => {
      const exists = prev.conditionFlags.includes(flag);
      const nextFlags = exists
        ? prev.conditionFlags.filter((f) => f !== flag)
        : [...prev.conditionFlags, flag];
      const nextAnswers: SafetyTriageAnswers = { ...prev.safetyAnswers };
      if (triageKey) {
        nextAnswers[triageKey] = !exists;
      }
      return {
        ...prev,
        conditionFlags: nextFlags,
        safetyAnswers: nextAnswers,
      };
    });
  };

  const handleOpenEmergencyScreen = async () => {
    await recordSafetyDecision(decision, profile, draft.safetyAnswers);
    router.replace('/emergency');
  };

  const handleSkip = () => {
    if (step === 5) {
      setDraft((prev) => ({ ...prev, staminaSkipped: true }));
    }
    goTo(step + 1);
  };

  const handleNext = () => {
    if (step === 2 && !step2Validation.valid) {
      return;
    }
    if (step === 6 && !canAdvanceFromStep6) {
      return;
    }
    goTo(step + 1);
  };

  const handleStartDay1 = async () => {
    if (saving || !canAdvanceFromStep6) return;
    setSaving(true);
    try {
      await completeOnboarding(profile, decision, previewPlan);
      router.replace('/');
    } finally {
      setSaving(false);
    }
  };

  useEffect(() => {
    const to = step / TOTAL_STEPS;
    if (reduced) {
      progress.setValue(to);
      return;
    }
    Animated.timing(progress, { toValue: to, duration: 420, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [progress, reduced, step]);
  const progressWidth = progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });

  const goTo = (next: number) => {
    setDirection(next >= step ? 1 : -1);
    setStep(Math.min(TOTAL_STEPS, Math.max(1, next)));
  };

  let primaryLabel = 'Continue';
  if (step === TOTAL_STEPS) {
    primaryLabel = saving ? 'Saving your plan…' : 'Start Day 1';
  }
  const primaryDisabled =
    (step === 2 && !step2Validation.valid) ||
    (step === 6 && !canAdvanceFromStep6) ||
    saving;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.header}>
          <View style={styles.headerRow}>
            <AppText variant="label" color="textMuted" testID="onboarding-step-label">
              Step {step} of {TOTAL_STEPS}
            </AppText>
            <Button
              label="Emergency help"
              icon="phone"
              variant="dangerSoft"
              size="sm"
              haptic="warning"
              onPress={() => router.push('/emergency')}
              testID="onboarding-emergency-shortcut"
            />
          </View>
          <View
            style={styles.progressTrack}
            accessibilityRole="progressbar"
            accessibilityValue={{ min: 1, max: TOTAL_STEPS, now: step }}
          >
            <Animated.View style={[styles.progressFill, { width: progressWidth }]} />
          </View>
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <FadeIn key={step} offset={0} offsetX={direction * 28}>
          {step === 1 ? (
            <Step1Goal
              goalPrimary={draft.goalPrimary}
              goalSecondary={draft.goalSecondary}
              onSelectPrimary={(goalPrimary) =>
                setDraft((prev) => ({
                  ...prev,
                  goalPrimary,
                  goalSecondary: prev.goalSecondary === goalPrimary ? undefined : prev.goalSecondary,
                }))
              }
              onSelectSecondary={(goalSecondary) =>
                setDraft((prev) => ({ ...prev, goalSecondary }))
              }
            />
          ) : null}

          {step === 2 ? (
            <Step2Body
              ageYears={draft.ageYears}
              preferredUnit={draft.preferredUnit}
              weightInput={draft.weightInput}
              heightCmInput={draft.heightCmInput}
              heightFeetInput={draft.heightFeetInput}
              heightInchesInput={draft.heightInchesInput}
              displayWeight={draft.displayWeight}
              ageError={step2Validation.ageError}
              weightError={step2Validation.weightError}
              onChangeAge={(ageYears) => setDraft((prev) => ({ ...prev, ageYears }))}
              onChangeUnit={(preferredUnit, converted) =>
                setDraft((prev) => ({
                  ...prev,
                  preferredUnit,
                  ...converted,
                }))
              }
              onChangeWeight={(weightInput) => setDraft((prev) => ({ ...prev, weightInput }))}
              onChangeHeightCm={(heightCmInput) => setDraft((prev) => ({ ...prev, heightCmInput }))}
              onChangeHeightImperial={(heightFeetInput, heightInchesInput) =>
                setDraft((prev) => ({ ...prev, heightFeetInput, heightInchesInput }))
              }
              onChangeDisplayWeight={(displayWeight) =>
                setDraft((prev) => ({ ...prev, displayWeight }))
              }
            />
          ) : null}

          {step === 3 ? (
            <Step3Schedule
              sessionFormat={draft.sessionFormat}
              daysPerWeek={draft.daysPerWeek}
              preferredWindows={draft.preferredWindows}
              bedtimeLocal={draft.bedtimeLocal}
              onChangeFormat={(sessionFormat) => setDraft((prev) => ({ ...prev, sessionFormat }))}
              onChangeDays={(daysPerWeek) => setDraft((prev) => ({ ...prev, daysPerWeek }))}
              onToggleWindow={handleToggleWindow}
              onChangeBedtime={(bedtimeLocal) => setDraft((prev) => ({ ...prev, bedtimeLocal }))}
            />
          ) : null}

          {step === 4 ? (
            <Step4EquipmentJoints
              equipmentOptions={draft.equipmentOptions}
              jointFlags={draft.jointFlags}
              onToggleEquipment={handleToggleEquipment}
              onToggleJoint={handleToggleJoint}
              onChangeJointSeverity={handleChangeJointSeverity}
            />
          ) : null}

          {step === 5 ? (
            <Step5Stamina
              staminaSkipped={draft.staminaSkipped}
              staminaBaseline={draft.staminaBaseline}
              onChangeBaseline={(staminaBaseline) =>
                setDraft((prev) => ({ ...prev, staminaSkipped: false, staminaBaseline }))
              }
            />
          ) : null}

          {step === 6 ? (
            <Step6Safety
              answers={draft.safetyAnswers}
              conditionFlags={draft.conditionFlags}
              clinicianCleared={draft.clinicianCleared}
              profile={profile}
              decision={decision}
              onToggleAnswer={handleToggleSafetyAnswer}
              onToggleCondition={handleToggleCondition}
              onToggleClinicianCleared={(clinicianCleared) =>
                setDraft((prev) => ({ ...prev, clinicianCleared }))
              }
              onOpenEmergencyScreen={() => {
                void handleOpenEmergencyScreen();
              }}
            />
          ) : null}

          {step === 7 ? (
            <Step7Preview profile={profile} safety={decision} weekPlan={previewPlan} />
          ) : null}
          </FadeIn>
        </ScrollView>

        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 0) }]}>
          <View style={styles.footerInner}>
            {step > 1 ? (
              <Button
                label="Back"
                icon="chevronLeft"
                variant="outline"
                numberOfLines={1}
                onPress={() => goTo(step - 1)}
                testID="onboarding-back-btn"
                style={styles.compactBtn}
              />
            ) : null}

            {isOptionalStep ? (
              <Button
                label="Skip"
                variant="ghost"
                numberOfLines={1}
                onPress={handleSkip}
                testID="onboarding-skip-btn"
                style={styles.compactBtn}
              />
            ) : null}

            <Button
              label={primaryLabel}
              iconRight={step === TOTAL_STEPS ? 'sparkle' : 'chevronRight'}
              disabled={primaryDisabled}
              loading={saving}
              numberOfLines={1}
              haptic={step === TOTAL_STEPS ? 'success' : 'light'}
              onPress={step === TOTAL_STEPS ? () => void handleStartDay1() : handleNext}
              testID={step === TOTAL_STEPS ? 'onboarding-start-day-1-btn' : 'onboarding-next-btn'}
              style={styles.primary}
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const createStyles = (t: Theme) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: t.colors.bg },
    flex: { flex: 1 },
    header: {
      paddingHorizontal: t.space.xl,
      paddingTop: t.space.md,
      paddingBottom: t.space.md,
      gap: 10,
      maxWidth: CONTENT_MAX_WIDTH,
      width: '100%',
      alignSelf: 'center',
    },
    headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    progressTrack: { height: 10, borderRadius: 999, backgroundColor: t.colors.surfaceSunken, overflow: 'hidden' },
    progressFill: { height: '100%', borderRadius: 999, backgroundColor: t.colors.primary },
    scrollContent: {
      padding: t.space.xl,
      paddingBottom: 32,
      maxWidth: CONTENT_MAX_WIDTH,
      width: '100%',
      alignSelf: 'center',
    },
    footer: {
      backgroundColor: t.colors.surface,
      borderTopLeftRadius: t.radii.xxl,
      borderTopRightRadius: t.radii.xxl,
      boxShadow: `0px -6px 20px ${t.colors.shadow}`,
    },
    footerInner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      padding: 14,
      maxWidth: CONTENT_MAX_WIDTH,
      width: '100%',
      alignSelf: 'center',
    },
    compactBtn: { paddingHorizontal: 12 },
    primary: { flex: 1, paddingHorizontal: 14 },
  });
