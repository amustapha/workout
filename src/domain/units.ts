import type { PreferredUnit } from './types';

// Exact international definitions: 1 lb = 0.45359237 kg; 1 inch = 2.54 cm.
export const KG_PER_LB = 0.45359237;
export const CM_PER_INCH = 2.54;
export const INCHES_PER_FOOT = 12;

export interface FeetInches {
  feet: number;
  inches: number;
}

function assertNonNegativeFinite(value: number, label: string): void {
  if (!Number.isFinite(value) || value < 0) {
    throw new RangeError(`${label} must be a non-negative finite number`);
  }
}

function assertPositiveFinite(value: number, label: string): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new RangeError(`${label} must be a positive finite number`);
  }
}

export function kgToLb(kg: number): number {
  assertNonNegativeFinite(kg, 'kg');
  return kg / KG_PER_LB;
}

export function lbToKg(lb: number): number {
  assertNonNegativeFinite(lb, 'lb');
  return lb * KG_PER_LB;
}

export function cmToFeetInches(cm: number): FeetInches {
  assertNonNegativeFinite(cm, 'cm');
  const totalInches = Math.round(cm / CM_PER_INCH);
  const feet = Math.floor(totalInches / INCHES_PER_FOOT);
  const inches = totalInches % INCHES_PER_FOOT;
  return { feet, inches };
}

export function feetInchesToCm(feet: number, inches: number): number {
  assertNonNegativeFinite(feet, 'feet');
  assertNonNegativeFinite(inches, 'inches');
  return (feet * INCHES_PER_FOOT + inches) * CM_PER_INCH;
}

export function computeBmi(weightKg: number, heightCm: number): number {
  assertPositiveFinite(weightKg, 'weightKg');
  assertPositiveFinite(heightCm, 'heightCm');
  const heightM = heightCm / 100;
  return weightKg / (heightM * heightM);
}

export function formatWeight(weightKg: number, unit: PreferredUnit): string {
  assertNonNegativeFinite(weightKg, 'weightKg');
  if (unit === 'imperial') {
    return `${Math.round(kgToLb(weightKg) * 10) / 10} lb`;
  }
  return `${Math.round(weightKg * 10) / 10} kg`;
}

export function formatHeight(heightCm: number, unit: PreferredUnit): string {
  assertNonNegativeFinite(heightCm, 'heightCm');
  if (unit === 'imperial') {
    const { feet, inches } = cmToFeetInches(heightCm);
    return `${feet}'${inches}"`;
  }
  return `${Math.round(heightCm)} cm`;
}

export function activeAerobicMinutes(activeModerateSec: number, activeVigorousSec: number): number {
  assertNonNegativeFinite(activeModerateSec, 'activeModerateSec');
  assertNonNegativeFinite(activeVigorousSec, 'activeVigorousSec');
  return (activeModerateSec + 2 * activeVigorousSec) / 60;
}
