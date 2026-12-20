import { useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import type { PreferredUnit } from '../../domain/types';
import { cmToFeetInches, feetInchesToCm, kgToLb, lbToKg } from '../../domain/units';
import { COLORS, onboardingSharedStyles as s } from './theme';

export interface Step2BodyProps {
  ageYears: number;
  preferredUnit: PreferredUnit;
  weightInput: number;
  heightCmInput?: number;
  heightFeetInput?: number;
  heightInchesInput?: number;
  displayWeight: boolean;
  ageError?: string;
  weightError?: string;
  onChangeAge: (age: number) => void;
  onChangeUnit: (
    nextUnit: PreferredUnit,
    converted: {
      weightInput: number;
      heightCmInput?: number;
      heightFeetInput?: number;
      heightInchesInput?: number;
    },
  ) => void;
  onChangeWeight: (weight: number) => void;
  onChangeHeightCm: (cm?: number) => void;
  onChangeHeightImperial: (feet?: number, inches?: number) => void;
  onChangeDisplayWeight: (displayWeight: boolean) => void;
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

function parsePositiveNumber(text: string): number | undefined {
  const cleaned = text.replace(',', '.').trim();
  if (cleaned.length === 0) return undefined;
  const n = Number(cleaned);
  if (!Number.isFinite(n) || n <= 0) return undefined;
  return n;
}

export function Step2Body({
  ageYears,
  preferredUnit,
  weightInput,
  heightCmInput,
  heightFeetInput,
  heightInchesInput,
  displayWeight,
  ageError,
  weightError,
  onChangeAge,
  onChangeUnit,
  onChangeWeight,
  onChangeHeightCm,
  onChangeHeightImperial,
  onChangeDisplayWeight,
}: Step2BodyProps) {
  const [ageText, setAgeText] = useState(String(ageYears));
  const [weightText, setWeightText] = useState(String(weightInput));
  const [cmText, setCmText] = useState(heightCmInput ? String(heightCmInput) : '');
  const [feetText, setFeetText] = useState(heightFeetInput ? String(heightFeetInput) : '');
  const [inchesText, setInchesText] = useState(
    heightInchesInput !== undefined ? String(heightInchesInput) : '',
  );

  const handleSwitchUnit = (nextUnit: PreferredUnit) => {
    if (nextUnit === preferredUnit) return;

    const currentWeight = parsePositiveNumber(weightText) ?? weightInput;
    const nextWeight =
      nextUnit === 'imperial' ? round1(kgToLb(currentWeight)) : round1(lbToKg(currentWeight));
    setWeightText(String(nextWeight));

    if (nextUnit === 'imperial') {
      const currentCm = parsePositiveNumber(cmText) ?? heightCmInput;
      if (currentCm) {
        const fi = cmToFeetInches(currentCm);
        setFeetText(String(fi.feet));
        setInchesText(String(fi.inches));
        onChangeUnit(nextUnit, {
          weightInput: nextWeight,
          heightFeetInput: fi.feet,
          heightInchesInput: fi.inches,
          heightCmInput: undefined,
        });
      } else {
        onChangeUnit(nextUnit, { weightInput: nextWeight });
      }
      return;
    }

    const currentFeet = parsePositiveNumber(feetText) ?? heightFeetInput;
    const currentInches = Number(inchesText) || heightInchesInput || 0;
    if (currentFeet) {
      const nextCm = Math.round(feetInchesToCm(currentFeet, Math.max(0, currentInches)));
      setCmText(String(nextCm));
      onChangeUnit(nextUnit, {
        weightInput: nextWeight,
        heightCmInput: nextCm,
        heightFeetInput: undefined,
        heightInchesInput: undefined,
      });
    } else {
      onChangeUnit(nextUnit, { weightInput: nextWeight });
    }
  };

  const hideWeightOnDaily = !displayWeight;

  return (
    <View style={s.section}>
      <Text style={s.heading}>Age &amp; body basics</Text>
      <Text style={s.lead}>Used strictly for joint-impact limits and equipment safety — never judgment.</Text>

      <View style={styles.unitRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: preferredUnit === 'metric' }}
          onPress={() => handleSwitchUnit('metric')}
          style={[s.chip, styles.unitChip, preferredUnit === 'metric' && s.chipSelected]}
          testID="unit-metric"
        >
          <Text style={[s.chipText, preferredUnit === 'metric' && s.chipTextSelected]}>Metric (kg / cm)</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: preferredUnit === 'imperial' }}
          onPress={() => handleSwitchUnit('imperial')}
          style={[s.chip, styles.unitChip, preferredUnit === 'imperial' && s.chipSelected]}
          testID="unit-imperial"
        >
          <Text style={[s.chipText, preferredUnit === 'imperial' && s.chipTextSelected]}>Imperial (lb / ft-in)</Text>
        </Pressable>
      </View>

      <View style={styles.field}>
        <Text style={s.subHeading}>Age (years)</Text>
        <TextInput
          accessibilityLabel="Age in years"
          keyboardType="number-pad"
          value={ageText}
          onChangeText={(txt) => {
            setAgeText(txt);
            const parsed = parsePositiveNumber(txt);
            onChangeAge(parsed ?? Number.NaN);
          }}
          placeholder="35"
          style={s.input}
          testID="input-age"
        />
        {ageError ? (
          <Text style={styles.errorText} testID="error-age">
            {ageError}
          </Text>
        ) : null}
      </View>

      <View style={styles.field}>
        <Text style={s.subHeading}>
          Weight ({preferredUnit === 'imperial' ? 'lb' : 'kg'})
        </Text>
        <TextInput
          accessibilityLabel={`Weight in ${preferredUnit === 'imperial' ? 'pounds' : 'kilograms'}`}
          keyboardType="decimal-pad"
          value={weightText}
          onChangeText={(txt) => {
            setWeightText(txt);
            const parsed = parsePositiveNumber(txt);
            onChangeWeight(parsed ?? Number.NaN);
          }}
          placeholder={preferredUnit === 'imperial' ? '165' : '75'}
          style={s.input}
          testID="input-weight"
        />
        {weightError ? (
          <Text style={styles.errorText} testID="error-weight">
            {weightError}
          </Text>
        ) : null}
      </View>

      <View style={styles.toggleCard}>
        <View style={styles.toggleTextCol}>
          <Text style={s.cardTitle}>Hide my weight on daily screens</Text>
          <Text style={s.helperText}>
            On by default. Your weight stays private in settings and is only used for safety checks.
          </Text>
        </View>
        <Switch
          accessibilityLabel="Hide my weight on daily screens"
          value={hideWeightOnDaily}
          onValueChange={(hide) => onChangeDisplayWeight(!hide)}
          trackColor={{ false: COLORS.border, true: COLORS.primaryBorder }}
          testID="toggle-hide-weight"
        />
      </View>

      <View style={styles.field}>
        <Text style={s.subHeading}>
          Height — optional ({preferredUnit === 'imperial' ? 'ft / in' : 'cm'})
        </Text>
        {preferredUnit === 'metric' ? (
          <TextInput
            accessibilityLabel="Height in centimeters"
            keyboardType="number-pad"
            value={cmText}
            onChangeText={(txt) => {
              setCmText(txt);
              onChangeHeightCm(parsePositiveNumber(txt));
            }}
            placeholder="Optional, e.g. 175"
            style={s.input}
            testID="input-height-cm"
          />
        ) : (
          <View style={styles.imperialRow}>
            <TextInput
              accessibilityLabel="Height feet"
              keyboardType="number-pad"
              value={feetText}
              onChangeText={(txt) => {
                setFeetText(txt);
                const f = parsePositiveNumber(txt);
                const i = Number(inchesText);
                onChangeHeightImperial(f, Number.isFinite(i) && i >= 0 ? i : 0);
              }}
              placeholder="ft (e.g. 5)"
              style={[s.input, styles.imperialInput]}
              testID="input-height-ft"
            />
            <TextInput
              accessibilityLabel="Height inches"
              keyboardType="number-pad"
              value={inchesText}
              onChangeText={(txt) => {
                setInchesText(txt);
                const f = parsePositiveNumber(feetText);
                const i = Number(txt);
                onChangeHeightImperial(f, Number.isFinite(i) && i >= 0 ? i : 0);
              }}
              placeholder="in (e.g. 10)"
              style={[s.input, styles.imperialInput]}
              testID="input-height-in"
            />
          </View>
        )}
      </View>

      <View style={s.infoBanner}>
        <Text style={s.infoBannerText}>
          Why we ask: Weight helps protect your knees and ankles from premature high-impact jumps and reminds you to verify chair or bench load ratings.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  unitRow: {
    flexDirection: 'row',
    gap: 10,
  },
  unitChip: {
    flex: 1,
  },
  field: {
    gap: 6,
  },
  imperialRow: {
    flexDirection: 'row',
    gap: 10,
  },
  imperialInput: {
    flex: 1,
  },
  toggleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    backgroundColor: COLORS.surface,
  },
  toggleTextCol: {
    flex: 1,
    gap: 2,
  },
  errorText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.warningText,
  },
});
