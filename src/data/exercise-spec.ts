import type {
  EquipmentTier,
  ImpactTier,
  Joint,
  Laterality,
  MovementPattern,
  MuscleDisplayGroup,
  MuscleRole,
  Posture,
} from '../domain/types';

export type MuscleSpec = readonly [MuscleDisplayGroup, MuscleRole];

export interface VariantSpec {
  id: string;
  name: string;
  pattern: MovementPattern;
  tier: EquipmentTier;
  equipment?: string[];
  impact: ImpactTier;
  difficulty: number;
  posture: Posture;
  floor?: boolean;
  laterality?: Laterality;
  joints: Partial<Record<Joint, 0 | 1 | 2 | 3>>;
  tags?: string[];
  muscles: MuscleSpec[];
  setup: string[];
  steps: string[];
  breathing: string;
  tempo?: string;
  mistakes: Array<[string, string]>;
  stopIf?: string[];
  office?: boolean;
  quiet?: boolean;
}

export const EXHALE_EFFORT = 'Exhale through pursed lips during effort; never hold your breath (no Valsalva).';
