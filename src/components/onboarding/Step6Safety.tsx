import { StyleSheet, View } from 'react-native';
import type { ConditionFlag, SafetyDecision, UserProfile } from '../../domain/types';
import {
  getEffectiveSafetyGuidance,
  getLocalizedEmergencyGuidance,
  type SafetyTriageAnswers,
} from '../../engine';
import { useTheme, useThemedStyles, type Theme } from '../../theme';
import { plainZoneText } from '../effort-helpers';
import { AppText, Banner, Button, Chip, PressableScale } from '../ui';
import { StepIntro, SubHeading, stepStyles as s } from './StepIntro';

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
  const t = useTheme();
  const styles = useThemedStyles(createStyles);
  return (
    <PressableScale
      accessibilityRole="checkbox"
      accessibilityState={{ checked: active }}
      onPress={onPress}
      haptic="selection"
      scaleTo={0.98}
      style={[styles.questionRow, active ? styles.questionRowActive : null]}
      testID={testID}
    >
      <View style={styles.questionTextCol}>
        <AppText variant="label">{label}</AppText>
        {detail ? (
          <AppText variant="caption" color="textMuted">
            {detail}
          </AppText>
        ) : null}
      </View>
      <View style={[styles.pill, active ? styles.pillActive : null]}>
        <AppText variant="label" style={{ color: active ? t.colors.onPrimary : t.colors.textMuted }}>
          {active ? 'Yes' : 'No'}
        </AppText>
      </View>
    </PressableScale>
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
  const styles = useThemedStyles(createStyles);
  const emergencyInfo = getLocalizedEmergencyGuidance(profile.timezone);
  const guidanceList = getEffectiveSafetyGuidance(decision, profile);
  const isHardStop = decision.state === 'emergency' || decision.state === 'urgent';
  const isReview = decision.state === 'review';
  const isRestricted = decision.state === 'restricted';

  return (
    <View style={s.section}>
      <StepIntro
        icon="shield"
        tint={0}
        title="Quick safety check"
        lead="A short ACSM / PAR-Q+ style screen so your plan starts at a safe level. Tap any that apply."
      />

      <SubHeading>Right now</SubHeading>
      <View style={s.list}>
        {[...EMERGENCY_QUESTIONS, ...URGENT_QUESTIONS].map((q) => (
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

      <SubHeading>Breathing &amp; effort</SubHeading>
      <View style={s.list}>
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

      <SubHeading>Medications &amp; health conditions</SubHeading>
      <View style={s.chipRow}>
        {CONDITION_ITEMS.map((item) => (
          <Chip
            key={item.flag}
            label={item.label}
            role="checkbox"
            showCheck
            selected={conditionFlags.includes(item.flag)}
            onPress={() => onToggleCondition(item.flag, item.triageKey)}
            testID={item.testID}
          />
        ))}
      </View>

      <View style={s.list}>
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
        <Banner
          tone="emergency"
          title={
            decision.state === 'emergency'
              ? 'Hard Stop — Seek Emergency Care Now'
              : 'Hard Stop — Urgent Clinical Assessment Needed'
          }
          lines={[
            decision.state === 'emergency'
              ? `Stop immediately and contact emergency services (${emergencyInfo.emergencyNumber}). No workout will be generated and all timers are disabled.`
              : `Pause exercise and seek prompt medical assessment before working out. Escalate to ${emergencyInfo.emergencyNumber} if symptoms worsen.`,
            emergencyInfo.fallbackGuidance,
          ]}
          testID="safety-hard-stop-card"
        >
          <Button
            label={`Open offline emergency screen (${emergencyInfo.callActionLabel})`}
            icon="phone"
            variant="danger"
            haptic="error"
            onPress={onOpenEmergencyScreen}
            testID="open-emergency-screen-btn"
            style={styles.bannerBtn}
          />
        </Banner>
      ) : null}

      {isReview ? (
        <Banner
          tone="warning"
          title="Medical review recommended before starting"
          lines={[
            'Breathlessness at rest, while dressing, or on a slow flat walk (or unexplained dizziness / exertional chest discomfort) should be checked by a clinician before starting guided workouts.',
          ]}
          testID="safety-review-card"
        >
          <Button
            label={clinicianCleared ? 'Clinician clearance recorded ✓' : 'I’ve been cleared by a clinician to exercise'}
            icon="check"
            variant={clinicianCleared ? 'secondary' : 'indigo'}
            onPress={() => onToggleClinicianCleared(!clinicianCleared)}
            testID="clinician-cleared-btn"
            style={styles.bannerBtn}
          />
        </Banner>
      ) : null}

      {isRestricted ? (
        <Banner
          tone="safety"
          title={`Gentler plan switched on — effort stays ${plainZoneText(`Z1–Z${decision.maxZone}`)}`}
          lines={guidanceList.map(plainZoneText)}
          testID="safety-restricted-card"
        />
      ) : null}

      {decision.state === 'eligible' ? (
        <Banner
          tone="success"
          title={
            clinicianCleared
              ? 'Clinician clearance recorded — ready to preview your plan'
              : 'All clear — ready to preview your first week'
          }
          lines={guidanceList.map(plainZoneText)}
          testID="safety-eligible-card"
        />
      ) : null}
    </View>
  );
}

const createStyles = (t: Theme) =>
  StyleSheet.create({
    questionRow: {
      minHeight: 60,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
      paddingHorizontal: 14,
      paddingVertical: 12,
      borderRadius: t.radii.lg,
      borderWidth: 2,
      borderColor: t.colors.border,
      backgroundColor: t.colors.surface,
    },
    questionRowActive: { borderColor: t.colors.primary, backgroundColor: t.colors.primarySoft },
    questionTextCol: { flex: 1, gap: 2 },
    pill: {
      minWidth: 56,
      minHeight: 34,
      paddingHorizontal: 12,
      borderRadius: 999,
      backgroundColor: t.colors.surfaceMuted,
      alignItems: 'center',
      justifyContent: 'center',
    },
    pillActive: { backgroundColor: t.colors.primary },
    bannerBtn: { marginTop: 6, alignSelf: 'stretch' },
  });
