import { useState, type ReactNode } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import type { PreferredUnit } from '../../domain/types';
import { cmToFeetInches, feetInchesToCm, kgToLb, lbToKg } from '../../domain/units';
import { useTheme, useThemedStyles, type Theme } from '../../theme';
import { AppText, Banner, IconButton, Segmented, ToggleRow } from '../ui';
import { StepIntro, stepStyles as ss } from './StepIntro';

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
  const t = useTheme();
  const styles = useThemedStyles(createStyles);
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
  const weightUnit = preferredUnit === 'imperial' ? 'lb' : 'kg';

  const bumpAge = (d: 1 | -1) => {
    const next = Math.max(1, Math.round((parsePositiveNumber(ageText) ?? ageYears ?? 30) + d));
    setAgeText(String(next));
    onChangeAge(next);
  };
  const bumpWeight = (d: 1 | -1) => {
    const next = Math.max(1, round1((parsePositiveNumber(weightText) ?? weightInput ?? 70) + d));
    setWeightText(String(next));
    onChangeWeight(next);
  };

  return (
    <View style={ss.section}>
      <StepIntro
        icon="scale"
        tint={3}
        title="A little about you"
        lead="Used only to keep impact and effort safe for your joints — never to judge."
      />

      <Segmented<PreferredUnit>
        accessibilityLabel="Units"
        value={preferredUnit}
        onChange={handleSwitchUnit}
        options={[
          { id: 'metric', label: 'Metric', hint: 'kg · cm', testID: 'unit-metric' },
          { id: 'imperial', label: 'Imperial', hint: 'lb · ft-in', testID: 'unit-imperial' },
        ]}
      />

      <Field label="Age" error={ageError} errorTestID="error-age">
        <View style={styles.stepperRow}>
          <IconButton icon="minus" label="Decrease age" onPress={() => bumpAge(-1)} tone="muted" testID="age-minus" />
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
            placeholderTextColor={t.colors.textMuted}
            style={[styles.input, styles.centerInput]}
            testID="input-age"
          />
          <IconButton icon="plus" label="Increase age" onPress={() => bumpAge(1)} tone="muted" testID="age-plus" />
        </View>
      </Field>

      <Field label={`Weight (${weightUnit})`} error={weightError} errorTestID="error-weight">
        <View style={styles.stepperRow}>
          <IconButton icon="minus" label="Decrease weight" onPress={() => bumpWeight(-1)} tone="muted" testID="weight-minus" />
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
            placeholderTextColor={t.colors.textMuted}
            style={[styles.input, styles.centerInput]}
            testID="input-weight"
          />
          <IconButton icon="plus" label="Increase weight" onPress={() => bumpWeight(1)} tone="muted" testID="weight-plus" />
        </View>
      </Field>

      <ToggleRow
        title="Hide my weight on daily screens"
        subtitle="On by default. Your weight stays private and is only used for safety checks."
        value={hideWeightOnDaily}
        onValueChange={(hide) => onChangeDisplayWeight(!hide)}
        testID="toggle-hide-weight"
      />

      <Field label={`Height — optional (${preferredUnit === 'imperial' ? 'ft / in' : 'cm'})`}>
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
            placeholderTextColor={t.colors.textMuted}
            style={styles.input}
            testID="input-height-cm"
          />
        ) : (
          <View style={styles.stepperRow}>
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
              placeholderTextColor={t.colors.textMuted}
              style={[styles.input, styles.flex1]}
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
              placeholderTextColor={t.colors.textMuted}
              style={[styles.input, styles.flex1]}
              testID="input-height-in"
            />
          </View>
        )}
      </Field>

      <Banner
        tone="safety"
        title="Why we ask"
        lines={[
          'Weight helps protect your knees and ankles from high-impact jumps too early, and reminds you to check chair or bench load ratings.',
        ]}
      />
    </View>
  );
}

function Field({
  label,
  error,
  errorTestID,
  children,
}: {
  label: string;
  error?: string;
  errorTestID?: string;
  children: ReactNode;
}) {
  return (
    <View style={fieldStyles.field}>
      <AppText variant="label">{label}</AppText>
      {children}
      {error ? (
        <AppText variant="caption" color="warning" testID={errorTestID}>
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

const fieldStyles = StyleSheet.create({ field: { gap: 8 } });

const createStyles = (t: Theme) =>
  StyleSheet.create({
    stepperRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    input: {
      flex: 1,
      flexBasis: 0,
      minWidth: 0,
      minHeight: 52,
      paddingHorizontal: 14,
      borderRadius: t.radii.md,
      borderWidth: 2,
      borderColor: t.colors.border,
      backgroundColor: t.colors.surface,
      color: t.colors.text,
      fontFamily: t.fonts.bold,
      fontSize: 18,
    },
    centerInput: { textAlign: 'center' },
    flex1: { flex: 1 },
  });
