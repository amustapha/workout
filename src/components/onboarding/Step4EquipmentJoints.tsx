import { StyleSheet, View } from 'react-native';
import type { Joint, JointFlag } from '../../domain/types';
import type { EquipmentOptionId } from '../../engine';
import { useThemedStyles, type Theme } from '../../theme';
import { AppText, Chip, FadeIn, Segmented } from '../ui';
import { StepIntro, SubHeading, stepStyles as s } from './StepIntro';

const EQUIPMENT_OPTIONS: ReadonlyArray<{ id: EquipmentOptionId; label: string }> = [
  { id: 'none', label: 'None / bodyweight' },
  { id: 'bands_dumbbells', label: 'Bands & dumbbells' },
  { id: 'kettlebell', label: 'Kettlebell' },
  { id: 'bench_step', label: 'Bench / step' },
  { id: 'gym', label: 'Gym' },
  { id: 'stationary_bike', label: 'Stationary bike' },
  { id: 'pool', label: 'Pool' },
];

const JOINT_OPTIONS: ReadonlyArray<{ id: Joint; label: string }> = [
  { id: 'knee', label: 'Knees' },
  { id: 'ankle', label: 'Ankles' },
  { id: 'hip', label: 'Hips' },
  { id: 'lumbar', label: 'Lower back' },
  { id: 'shoulder', label: 'Shoulders' },
  { id: 'wrist', label: 'Wrists' },
];

const SEVERITY_OPTIONS: ReadonlyArray<{ value: '1' | '2' | '3'; label: string }> = [
  { value: '1', label: 'Mild' },
  { value: '2', label: 'Moderate' },
  { value: '3', label: 'Severe' },
];

export interface Step4EquipmentJointsProps {
  equipmentOptions: EquipmentOptionId[];
  jointFlags: JointFlag[];
  onToggleEquipment: (option: EquipmentOptionId) => void;
  onToggleJoint: (joint: Joint) => void;
  onChangeJointSeverity: (joint: Joint, severity: 1 | 2 | 3) => void;
}

export function Step4EquipmentJoints({
  equipmentOptions,
  jointFlags,
  onToggleEquipment,
  onToggleJoint,
  onChangeJointSeverity,
}: Step4EquipmentJointsProps) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={s.section}>
      <StepIntro icon="dumbbell" tint={0} title="Gear & joints" lead="Tap what you have, and any joints we should be gentle with." />

      <SubHeading>What do you have?</SubHeading>
      <View style={s.chipRow}>
        {EQUIPMENT_OPTIONS.map((opt) => (
          <Chip
            key={opt.id}
            label={opt.label}
            role="checkbox"
            showCheck
            selected={equipmentOptions.includes(opt.id)}
            onPress={() => onToggleEquipment(opt.id)}
            testID={`equip-${opt.id}`}
          />
        ))}
      </View>

      <SubHeading>Joints to protect (optional)</SubHeading>
      <AppText variant="small" color="textMuted">
        We automatically swap high-stress moves for gentler ones.
      </AppText>
      <View style={s.chipRow}>
        {JOINT_OPTIONS.map((joint) => (
          <Chip
            key={joint.id}
            label={joint.label}
            icon="heart"
            role="checkbox"
            selected={jointFlags.some((f) => f.joint === joint.id)}
            onPress={() => onToggleJoint(joint.id)}
            testID={`joint-${joint.id}`}
          />
        ))}
      </View>

      {jointFlags.length > 0 ? (
        <View style={s.list}>
          {jointFlags.map((flag) => {
            const label = JOINT_OPTIONS.find((j) => j.id === flag.joint)?.label ?? flag.joint;
            return (
              <FadeIn key={flag.joint} offset={-6} style={styles.severityCard}>
                <AppText variant="label">{`How sensitive are your ${label.toLowerCase()}?`}</AppText>
                <Segmented
                  accessibilityLabel={`${label} sensitivity`}
                  value={String(flag.severity) as '1' | '2' | '3'}
                  onChange={(v) => onChangeJointSeverity(flag.joint, Number(v) as 1 | 2 | 3)}
                  options={SEVERITY_OPTIONS.map((sev) => ({
                    id: sev.value,
                    label: sev.label,
                    testID: `joint-${flag.joint}-sev-${sev.value}`,
                  }))}
                />
              </FadeIn>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

const createStyles = (t: Theme) =>
  StyleSheet.create({
    severityCard: {
      padding: 14,
      gap: 10,
      borderRadius: t.radii.lg,
      backgroundColor: t.colors.surface,
      borderWidth: 1.5,
      borderColor: t.colors.border,
    },
  });
