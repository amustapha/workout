import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { ConditionFlag, SafetyDecision, UserProfile } from '../../domain/types';
import {
  getEffectiveSafetyGuidance,
  getLocalizedEmergencyGuidance,
  type SafetyTriageAnswers,
} from '../../engine';
import { COLORS, onboardingSharedStyles as s } from './theme';

export type BooleanTriageKey = Exclude<keyof SafetyTriageAnswers, 'assessedAt'>;

interface SafetyQuestionItem {
  key: BooleanTriageKey;
  label: string;
  detail: string;
  testID: string;
}

const EMERGENCY_QUESTIONS: readonly SafetyQuestionItem[] = [
  {
    key: 'chestPainAtRest',
    label: 'Chest pain, pressure, or tightness right now or at rest',
    detail: 'Including pain radiating to jaw, neck, or arm',
    testID: 'safety-chest-pain',
  },
  {
    key: 'severeBreathlessnessAtRest',
    label: 'Severe breathlessness right now, blue/gray lips, fainting, or stroke signs',
    detail: 'Immediate medical emergency signs',
    testID: 'safety-severe-distress',
  },
];

const URGENT_QUESTIONS: readonly SafetyQuestionItem[] = [
  {
    key: 'newOrWorseningBreathlessness',
    label: 'New or suddenly worsening breathlessness, coughing blood, or new palpitations',
    detail: 'Or one-sided calf swelling paired with shortness of breath',
    testID: 'safety-urgent-signs',
  },
];

const BREATHLESSNESS_BRANCH: readonly SafetyQuestionItem[] = [
  {
    key: 'breathlessAtRestOrDressing',
    label: 'Breathless at rest, while dressing, or on a slow flat walk',
    detail: 'Needs medical review before starting guided workouts',
    testID: 'safety-breathless-dressing',
  },
  {
    key: 'unexplainedDizziness',
    label: 'Trouble breathing lying flat, unexplained dizziness, exertional chest discomfort, or ankle swelling',
    detail: 'Needs clinical check before starting',
    testID: 'safety-review-other',
  },
  {
    key: 'ordinaryExertionBreathlessness',
    label: 'Only winded when hurrying or climbing stairs, settling within 1–2 minutes',
    detail: 'Common when building stamina — safe to start gently',
    testID: 'safety-ordinary-exertion',
  },
];

interface ConditionItem {
  flag: ConditionFlag;
  label: string;
  triageKey?: BooleanTriageKey;
  testID: string;
}

const CONDITION_ITEMS: readonly ConditionItem[] = [
  { flag: 'beta_blocker', label: 'Beta-blocker medication', testID: 'cond-beta-blocker' },
  {
    flag: 'htn',
    label: 'High blood pressure',
    triageKey: 'uncontrolledHypertension',
    testID: 'cond-htn',
  },
  { flag: 't2d', label: 'Diabetes', testID: 'cond-t2d' },
  { flag: 'pregnancy', label: 'Pregnant', triageKey: 'pregnant', testID: 'cond-pregnancy' },
  {
    flag: 'pem',
    label: 'Post-exertional malaise / post-viral fatigue (PEM)',
    triageKey: 'pemOrPostViralFatigue',
    testID: 'cond-pem',
  },
];

const OTHER_RESTRICTED_ITEMS: readonly SafetyQuestionItem[] = [
  {
    key: 'knownCardiovascularMetabolicRenalInactive',
    label: 'Known heart, metabolic, or kidney condition (and currently inactive)',
    detail: 'Caps initial sessions to gentle-to-moderate effort',
    testID: 'safety-cv-inactive',
  },
  {
    key: 'acuteIllnessOrFever',
    label: 'Current fever, acute illness, or recent surgery / injury',
    detail: 'Caps initial training until recovered',
    testID: 'safety-acute-illness',
  },
];

export interface Step6SafetyProps {
  answers: SafetyTriageAnswers;
  conditionFlags: ConditionFlag[];
  clinicianCleared: boolean;
  profile: UserProfile;
  decision: SafetyDecision;
  onToggleAnswer: (key: BooleanTriageKey) => void;
  onToggleCondition: (flag: ConditionFlag, triageKey?: BooleanTriageKey) => void;
  onToggleClinicianCleared: (cleared: boolean) => void;
  onOpenEmergencyScreen: () => void;
}

function YesNoRow({
  label,
  detail,
  active,
  onPress,
  testID,
}: {
  label: string;
  detail?: string;
  active: boolean;
  onPress: () => void;
  testID: string;
}) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: active }}
      onPress={onPress}
      style={[styles.questionRow, active && styles.questionRowActive]}
      testID={testID}
    >
      <View style={styles.questionTextCol}>
        <Text style={styles.questionLabel}>{label}</Text>
        {detail ? <Text style={s.helperText}>{detail}</Text> : null}
      </View>
      <View style={[styles.pill, active && styles.pillActive]}>
        <Text style={[styles.pillText, active && styles.pillTextActive]}>{active ? 'Yes' : 'No'}</Text>
      </View>
    </Pressable>
  );
}

export function Step6Safety({
  answers,
  conditionFlags,
  clinicianCleared,
  profile,
  decision,
  onToggleAnswer,
  onToggleCondition,
  onToggleClinicianCleared,
  onOpenEmergencyScreen,
}: Step6SafetyProps) {
  const emergencyInfo = getLocalizedEmergencyGuidance(profile.timezone);
  const guidanceList = getEffectiveSafetyGuidance(decision, profile);
  const isHardStop = decision.state === 'emergency' || decision.state === 'urgent';
  const isReview = decision.state === 'review';
  const isRestricted = decision.state === 'restricted';

  return (
    <View style={s.section}>
      <Text style={s.heading}>Health &amp; safety check</Text>
      <Text style={s.lead}>
        Quick ACSM / PAR-Q+ screen so your plan matches your safe starting zone. Tap any that apply.
      </Text>

      <Text style={s.subHeading}>Immediate red flags</Text>
      <View style={styles.list}>
        {EMERGENCY_QUESTIONS.map((q) => (
          <YesNoRow
            key={q.key}
            label={q.label}
            detail={q.detail}
            active={Boolean(answers[q.key])}
            onPress={() => onToggleAnswer(q.key)}
            testID={q.testID}
          />
        ))}
        {URGENT_QUESTIONS.map((q) => (
          <YesNoRow
            key={q.key}
            label={q.label}
            detail={q.detail}
            active={Boolean(answers[q.key])}
            onPress={() => onToggleAnswer(q.key)}
            testID={q.testID}
          />
        ))}
      </View>

      <Text style={s.subHeading}>Breathing &amp; exertion check</Text>
      <View style={styles.list}>
        {BREATHLESSNESS_BRANCH.map((q) => (
          <YesNoRow
            key={q.key}
            label={q.label}
            detail={q.detail}
            active={Boolean(answers[q.key])}
            onPress={() => onToggleAnswer(q.key)}
            testID={q.testID}
          />
        ))}
      </View>

      <Text style={s.subHeading}>Medications &amp; health conditions</Text>
      <View style={s.chipRow}>
        {CONDITION_ITEMS.map((item) => {
          const selected = conditionFlags.includes(item.flag);
          return (
            <Pressable
              key={item.flag}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => onToggleCondition(item.flag, item.triageKey)}
              style={[s.chip, selected && s.chipSelected]}
              testID={item.testID}
            >
              <Text style={[s.chipText, selected && s.chipTextSelected]}>{item.label}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.list}>
        {OTHER_RESTRICTED_ITEMS.map((q) => (
          <YesNoRow
            key={q.key}
            label={q.label}
            detail={q.detail}
            active={Boolean(answers[q.key])}
            onPress={() => onToggleAnswer(q.key)}
            testID={q.testID}
          />
        ))}
      </View>

      {isHardStop ? (
        <View style={styles.emergencyCard} testID="safety-hard-stop-card">
          <Text style={styles.emergencyTitle}>
            {decision.state === 'emergency'
              ? 'Hard Stop — Seek Emergency Care Now'
              : 'Hard Stop — Urgent Clinical Assessment Needed'}
          </Text>
          <Text style={styles.emergencyBody}>
            {decision.state === 'emergency'
              ? `Stop immediately and contact emergency services (${emergencyInfo.emergencyNumber}). No workout will be generated and all timers are disabled.`
              : `Pause exercise and seek prompt medical assessment before working out. Escalate to ${emergencyInfo.emergencyNumber} if symptoms worsen.`}
          </Text>
          <Text style={styles.emergencyFallback}>{emergencyInfo.fallbackGuidance}</Text>
          <Pressable
            accessibilityRole="button"
            onPress={onOpenEmergencyScreen}
            style={styles.emergencyButton}
            testID="open-emergency-screen-btn"
          >
            <Text style={styles.emergencyButtonText}>
              Open Offline Emergency Screen ({emergencyInfo.callActionLabel})
            </Text>
          </Pressable>
        </View>
      ) : null}

      {isReview ? (
        <View style={styles.reviewCard} testID="safety-review-card">
          <Text style={styles.reviewTitle}>Medical review recommended before starting</Text>
          <Text style={styles.reviewBody}>
            Breathlessness at rest, while dressing, or on a slow flat walk (or unexplained dizziness / exertional chest discomfort) should be checked by a clinician before starting guided workouts.
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => onToggleClinicianCleared(!clinicianCleared)}
            style={styles.clearanceButton}
            testID="clinician-cleared-btn"
          >
            <Text style={styles.clearanceButtonText}>
              I&apos;ve been cleared by a clinician to exercise
            </Text>
          </Pressable>
        </View>
      ) : null}

      {isRestricted ? (
        <View style={styles.restrictedCard} testID="safety-restricted-card">
          <Text style={styles.restrictedTitle}>
            Safe restricted plan active (capped at Z1–Z{decision.maxZone})
          </Text>
          {guidanceList.map((line) => (
            <Text key={line} style={styles.restrictedBody}>
              • {line}
            </Text>
          ))}
        </View>
      ) : null}

      {decision.state === 'eligible' ? (
        <View style={styles.eligibleCard} testID="safety-eligible-card">
          <Text style={styles.eligibleTitle}>
            {clinicianCleared
              ? 'Clinician clearance recorded — ready to preview your plan'
              : 'Screen clear — ready to preview your first week'}
          </Text>
          {guidanceList.map((line) => (
            <Text key={line} style={styles.eligibleBody}>
              • {line}
            </Text>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: 8,
  },
  questionRow: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  questionRowActive: {
    borderColor: COLORS.primaryBorder,
    backgroundColor: COLORS.primarySoft,
  },
  questionTextCol: {
    flex: 1,
    gap: 2,
  },
  questionLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
  },
  pill: {
    minWidth: 48,
    minHeight: 32,
    paddingHorizontal: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillActive: {
    borderColor: COLORS.primaryBorder,
    backgroundColor: COLORS.primary,
  },
  pillText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  pillTextActive: {
    color: '#FFFFFF',
  },
  emergencyCard: {
    padding: 16,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: COLORS.emergencyRed,
    backgroundColor: COLORS.emergencyBg,
    gap: 10,
    marginTop: 8,
  },
  emergencyTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.emergencyRed,
  },
  emergencyBody: {
    fontSize: 14,
    lineHeight: 21,
    color: COLORS.emergencyText,
  },
  emergencyFallback: {
    fontSize: 13,
    color: COLORS.emergencyText,
  },
  emergencyButton: {
    minHeight: 48,
    borderRadius: 10,
    backgroundColor: COLORS.emergencyRed,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    marginTop: 4,
  },
  emergencyButtonText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  reviewCard: {
    padding: 16,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: COLORS.warningBorder,
    backgroundColor: COLORS.warningBg,
    gap: 10,
    marginTop: 8,
  },
  reviewTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.warningText,
  },
  reviewBody: {
    fontSize: 14,
    lineHeight: 20,
    color: COLORS.warningText,
  },
  clearanceButton: {
    minHeight: 48,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: COLORS.warningBorder,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  clearanceButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.warningText,
  },
  restrictedCard: {
    padding: 14,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: COLORS.primaryBorder,
    backgroundColor: COLORS.primarySoft,
    gap: 6,
    marginTop: 8,
  },
  restrictedTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.primary,
  },
  restrictedBody: {
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.text,
  },
  eligibleCard: {
    padding: 14,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: COLORS.successBorder,
    backgroundColor: COLORS.successBg,
    gap: 4,
    marginTop: 8,
  },
  eligibleTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.successText,
  },
  eligibleBody: {
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.successText,
  },
});
