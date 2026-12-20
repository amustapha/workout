import type { MuscleDisplayGroup, MuscleRole, MuscleRoleAssignment } from '../domain/types';
import { MUSCLE_DISPLAY_GROUPS } from '../domain/types';

export type MapView = 'front' | 'back';
type Pt = readonly [number, number];

export interface MuscleRegion {
  group: MuscleDisplayGroup;
  view: MapView;
  /** SVG path data (viewBox 0 0 100 200), both body sides already resolved. */
  path: string;
  /** Badge anchor. */
  center: Pt;
}

export const MUSCLE_MAP_VIEWBOX = { width: 100, height: 200 } as const;

export const MUSCLE_GROUP_LABELS: Record<MuscleDisplayGroup, string> = {
  quadriceps: 'Quadriceps',
  hamstrings: 'Hamstrings',
  glutes: 'Glutes',
  hip_flexors_adductors: 'Hip flexors & adductors',
  calves_shins: 'Calves & shins',
  chest: 'Chest',
  front_shoulders: 'Front shoulders',
  side_shoulders: 'Side shoulders',
  triceps: 'Triceps',
  lats: 'Lats',
  upper_back_traps: 'Upper back & traps',
  rear_shoulders: 'Rear shoulders',
  rotator_cuff: 'Rotator cuff',
  biceps: 'Biceps',
  forearms_grip: 'Forearms & grip',
  abs_obliques: 'Abs & obliques',
  lower_back: 'Lower back',
  diaphragm_breathing: 'Diaphragm & breathing muscles',
};

function poly(points: readonly Pt[]): string {
  return `M${points.map(([x, y]) => `${x} ${y}`).join(' L')} Z`;
}

function mirror(points: readonly Pt[]): Pt[] {
  return points.map(([x, y]): Pt => [100 - x, y]);
}

/** Left-of-centre half polygon(s) plus their mirrored twin. */
function paired(halves: readonly (readonly Pt[])[]): string {
  return halves.map((h) => `${poly(h)} ${poly(mirror(h))}`).join(' ');
}

function centred(points: readonly Pt[]): Pt {
  const x = points.reduce((s, p) => s + p[0], 0) / points.length;
  const y = points.reduce((s, p) => s + p[1], 0) / points.length;
  return [Math.round(x), Math.round(y)];
}

interface Spec {
  group: MuscleDisplayGroup;
  view: MapView;
  halves: readonly (readonly Pt[])[];
}

const SPECS: readonly Spec[] = [
  // ----- front -----
  { group: 'chest', view: 'front', halves: [[[49, 37], [37, 36], [30, 44], [38, 55], [49, 55]]] },
  { group: 'front_shoulders', view: 'front', halves: [[[29, 34], [36, 35], [30, 46], [24, 48], [22, 40]]] },
  { group: 'side_shoulders', view: 'front', halves: [[[21, 38], [16, 42], [14, 52], [21, 52], [23, 44]]] },
  { group: 'biceps', view: 'front', halves: [[[21, 54], [14, 54], [13, 74], [21, 74]]] },
  { group: 'forearms_grip', view: 'front', halves: [[[20, 78], [12, 78], [8, 110], [15, 112]]] },
  { group: 'diaphragm_breathing', view: 'front', halves: [[[49, 57], [38, 57], [39, 66], [49, 66]]] },
  { group: 'abs_obliques', view: 'front', halves: [[[49, 68], [41, 68], [36, 70], [37, 94], [49, 96]]] },
  { group: 'hip_flexors_adductors', view: 'front', halves: [[[36, 98], [48, 98], [48, 142], [41, 140], [38, 114]]] },
  { group: 'quadriceps', view: 'front', halves: [[[48, 116], [34, 116], [34, 150], [46, 152]]] },
  { group: 'calves_shins', view: 'front', halves: [[[43, 156], [35, 156], [36, 190], [42, 190]]] },
  // ----- back -----
  { group: 'upper_back_traps', view: 'back', halves: [[[50, 28], [40, 33], [34, 40], [41, 54], [50, 74]]] },
  { group: 'rotator_cuff', view: 'back', halves: [[[40, 40], [32, 42], [32, 54], [40, 56]]] },
  { group: 'rear_shoulders', view: 'back', halves: [[[29, 36], [24, 40], [23, 50], [30, 50], [31, 40]]] },
  { group: 'side_shoulders', view: 'back', halves: [[[21, 38], [16, 42], [14, 52], [21, 52], [23, 44]]] },
  { group: 'triceps', view: 'back', halves: [[[21, 54], [14, 54], [13, 74], [21, 74]]] },
  { group: 'forearms_grip', view: 'back', halves: [[[20, 78], [12, 78], [8, 110], [15, 112]]] },
  { group: 'lats', view: 'back', halves: [[[40, 58], [32, 58], [34, 80], [41, 88], [42, 70]]] },
  { group: 'lower_back', view: 'back', halves: [[[49, 88], [43, 88], [43, 106], [49, 106]]] },
  { group: 'glutes', view: 'back', halves: [[[49, 108], [34, 108], [33, 128], [49, 130]]] },
  { group: 'hamstrings', view: 'back', halves: [[[48, 132], [34, 132], [35, 154], [47, 154]]] },
  { group: 'calves_shins', view: 'back', halves: [[[44, 158], [35, 158], [36, 188], [43, 188]]] },
];

export const MUSCLE_REGIONS: readonly MuscleRegion[] = SPECS.map((s) => ({
  group: s.group,
  view: s.view,
  path: paired(s.halves),
  center: centred(s.halves[0] ?? []),
}));

/** Silhouette outline (head, torso, limbs) drawn beneath the regions. */
export const BODY_SILHOUETTE_PATHS: readonly string[] = [
  'M50 4 a10 11 0 1 0 0.01 0 Z',
  paired([[[44, 26], [50, 26], [50, 32], [38, 33], [28, 33], [20, 38], [13, 54], [12, 76], [6, 110], [14, 114], [20, 112], [23, 80], [26, 56], [30, 50], [34, 60], [36, 84], [33, 106], [33, 150], [34, 192], [43, 194], [46, 152], [50, 140], [50, 44]]]),
];

export function getMuscleRegions(view: MapView): MuscleRegion[] {
  return MUSCLE_REGIONS.filter((r) => r.view === view);
}

export const ROLE_PRIORITY: readonly MuscleRole[] = ['primary', 'secondary', 'target_tissue', 'stabilizer'];

/** Highest-priority role per display group (primary > secondary > target_tissue > stabilizer). */
export function resolveGroupRoles(
  roles: ReadonlyArray<Pick<MuscleRoleAssignment, 'displayGroup' | 'role'>>,
): Partial<Record<MuscleDisplayGroup, MuscleRole>> {
  const out: Partial<Record<MuscleDisplayGroup, MuscleRole>> = {};
  for (const r of roles) {
    const current = out[r.displayGroup];
    if (current === undefined || ROLE_PRIORITY.indexOf(r.role) < ROLE_PRIORITY.indexOf(current)) {
      out[r.displayGroup] = r.role;
    }
  }
  return out;
}

/** Screen-reader sentence enumerating primary, secondary and target tissues (stabilizers optional). */
export function describeMuscleRoles(
  roles: ReadonlyArray<Pick<MuscleRoleAssignment, 'displayGroup' | 'role'>>,
  includeStabilizers = false,
): string {
  const resolved = resolveGroupRoles(roles);
  const list = (role: MuscleRole): string => {
    const names = MUSCLE_DISPLAY_GROUPS.filter((g) => resolved[g] === role).map((g) => MUSCLE_GROUP_LABELS[g]);
    return names.length > 0 ? names.join(', ') : 'none';
  };
  const parts = [
    `Primary: ${list('primary')}`,
    `Secondary: ${list('secondary')}`,
    `Target tissue: ${list('target_tissue')}`,
  ];
  if (includeStabilizers) parts.push(`Stabilizers: ${list('stabilizer')}`);
  return `Muscle map, front and back view. ${parts.join('. ')}.`;
}
