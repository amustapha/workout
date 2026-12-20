import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Joint, JointFlag } from '../../domain/types';
import type { EquipmentOptionId } from '../../engine';
import { COLORS, onboardingSharedStyles as s } from './theme';

const EQUIPMENT_OPTIONS: ReadonlyArray<{ id: EquipmentOptionId; label: string }> = [
  { id: 'none', label: 'None / Bodyweight' },
  { id: 'bands_dumbbells', label: 'Bands & Dumbbells' },
  { id: 'kettlebell', label: 'Kettlebell' },
  { id: 'bench_step', label: 'Bench / Step' },
  { id: 'gym', label: 'Gym' },
  { id: 'stationary_bike', label: 'Stationary Bike' },
  { id: 'pool', label: 'Pool' },
];

const JOINT_OPTIONS: ReadonlyArray<{ id: Joint; label: string }> = [
  { id: 'knee', label: 'Knees' },
  { id: 'ankle', label: 'Ankles' },
  { id: 'hip', label: 'Hips' },
  { id: 'lumbar', label: 'Lower Back' },
  { id: 'shoulder', label: 'Shoulders' },
  { id: 'wrist', label: 'Wrists' },
];

const SEVERITY_OPTIONS: ReadonlyArray<{ value: 1 | 2 | 3; label: string }> = [
  { value: 1, label: 'Mild' },
  { value: 2, label: 'Moderate' },
  { value: 3, label: 'Severe' },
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
  return (
    <View style={s.section}>
      <Text style={s.heading}>Equipment &amp; joint comfort</Text>
      <Text style={s.lead}>Tap what you have available and any joints we should protect.</Text>

      <Text style={s.subHeading}>Available equipment</Text>
      <View style={s.chipRow}>
        {EQUIPMENT_OPTIONS.map((opt) => {
          const selected = equipmentOptions.includes(opt.id);
          return (
            <Pressable
              key={opt.id}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => onToggleEquipment(opt.id)}
              style={[s.chip, selected && s.chipSelected]}
              testID={`equip-${opt.id}`}
            >
              <Text style={[s.chipText, selected && s.chipTextSelected]}>{opt.label}</Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={s.subHeading}>Sensitive joints — optional</Text>
      <Text style={s.helperText}>
        We automatically swap high-stress moves for gentler alternatives.
      </Text>
      <View style={s.chipRow}>
        {JOINT_OPTIONS.map((joint) => {
          const activeFlag = jointFlags.find((f) => f.joint === joint.id);
          const selected = Boolean(activeFlag);
          return (
            <Pressable
              key={joint.id}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => onToggleJoint(joint.id)}
              style={[s.chip, selected && s.chipSelected]}
              testID={`joint-${joint.id}`}
            >
              <Text style={[s.chipText, selected && s.chipTextSelected]}>{joint.label}</Text>
            </Pressable>
          );
        })}
      </View>

      {jointFlags.length > 0 ? (
        <View style={styles.severityList}>
          {jointFlags.map((flag) => {
            const label = JOINT_OPTIONS.find((j) => j.id === flag.joint)?.label ?? flag.joint;
            return (
              <View key={flag.joint} style={styles.severityCard}>
                <Text style={s.cardTitle}>{label} sensitivity</Text>
                <View style={s.chipRow}>
                  {SEVERITY_OPTIONS.map((sev) => {
                    const active = flag.severity === sev.value;
                    return (
                      <Pressable
                        key={sev.value}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
                        onPress={() => onChangeJointSeverity(flag.joint, sev.value)}
                        style={[s.chip, active && s.chipSelected]}
                        testID={`joint-${flag.joint}-sev-${sev.value}`}
                      >
                        <Text style={[s.chipText, active && s.chipTextSelected]}>{sev.label}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  severityList: {
    gap: 10,
  },
  severityCard: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    backgroundColor: COLORS.surface,
    gap: 8,
  },
});
