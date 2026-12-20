import { useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Step1Goal } from '../src/components/onboarding/Step1Goal';
import { Step2Body } from '../src/components/onboarding/Step2Body';
import { Step3Schedule } from '../src/components/onboarding/Step3Schedule';
import { Step4EquipmentJoints } from '../src/components/onboarding/Step4EquipmentJoints';
import { Step5Stamina } from '../src/components/onboarding/Step5Stamina';
import { Step6Safety, type BooleanTriageKey } from '../src/components/onboarding/Step6Safety';
import { Step7Preview } from '../src/components/onboarding/Step7Preview';
import { COLORS } from '../src/components/onboarding/theme';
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
import { useWorkoutStore } from '../src/state/workout-store';

const TOTAL_STEPS = 7;

export default function OnboardingScreen() {
  const router = useRouter();
  const { completeOnboarding, recordSafetyDecision } = useWorkoutStore();
  const [step, setStep] = useState(1);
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
    setStep((s) => Math.min(TOTAL_STEPS, s + 1));
  };

  const handleNext = () => {
    if (step === 2 && !step2Validation.valid) {
      return;
    }
    if (step === 6 && !canAdvanceFromStep6) {
      return;
    }
    setStep((s) => Math.min(TOTAL_STEPS, s + 1));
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

  const progressPct = Math.round((step / TOTAL_STEPS) * 100);

  let primaryLabel = 'Continue';
  if (step === TOTAL_STEPS) {
    primaryLabel = saving ? 'Saving plan...' : 'Start Day 1';
  }
  const primaryDisabled =
    (step === 2 && !step2Validation.valid) ||
    (step === 6 && !canAdvanceFromStep6) ||
    saving;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom', 'left', 'right']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.header}>
          <View style={styles.headerRow}>
            <Text style={styles.stepLabel} testID="onboarding-step-label">
              Step {step} of {TOTAL_STEPS}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push('/emergency')}
              style={styles.emergencyLink}
              testID="onboarding-emergency-shortcut"
            >
              <Text style={styles.emergencyLinkText}>Emergency Help</Text>
            </Pressable>
          </View>
          <View style={styles.progressTrack} accessibilityRole="progressbar">
            <View style={[styles.progressFill, { width: `${progressPct}%` }]} />
          </View>
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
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
        </ScrollView>

        <View style={styles.footer}>
          {step > 1 ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => setStep((s) => Math.max(1, s - 1))}
              style={styles.secondaryBtn}
              testID="onboarding-back-btn"
            >
              <Text style={styles.secondaryBtnText}>Back</Text>
            </Pressable>
          ) : null}

          {isOptionalStep ? (
            <Pressable
              accessibilityRole="button"
              onPress={handleSkip}
              style={styles.skipBtn}
              testID="onboarding-skip-btn"
            >
              <Text style={styles.skipBtnText}>Skip</Text>
            </Pressable>
          ) : null}

          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: primaryDisabled }}
            disabled={primaryDisabled}
            onPress={step === TOTAL_STEPS ? () => void handleStartDay1() : handleNext}
            style={[styles.primaryBtn, primaryDisabled && styles.primaryBtnDisabled]}
            testID={step === TOTAL_STEPS ? 'onboarding-start-day-1-btn' : 'onboarding-next-btn'}
          >
            <Text style={styles.primaryBtnText}>{primaryLabel}</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  flex: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 12,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderSubtle,
    gap: 8,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stepLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  emergencyLink: {
    minHeight: 36,
    paddingHorizontal: 10,
    justifyContent: 'center',
  },
  emergencyLinkText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.emergencyRed,
  },
  progressTrack: {
    height: 6,
    borderRadius: 999,
    backgroundColor: COLORS.surfaceMuted,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: COLORS.primaryBorder,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 32,
    maxWidth: 680,
    width: '100%',
    alignSelf: 'center',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 20,
    paddingVertical: 14,
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderSubtle,
  },
  secondaryBtn: {
    minHeight: 48,
    paddingHorizontal: 16,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.text,
  },
  skipBtn: {
    minHeight: 48,
    paddingHorizontal: 14,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skipBtnText: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  primaryBtn: {
    flex: 1,
    minHeight: 48,
    paddingHorizontal: 20,
    borderRadius: 10,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnDisabled: {
    opacity: 0.45,
  },
  primaryBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
