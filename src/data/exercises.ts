import type {
  EquipmentTier,
  ImpactTier,
  Joint,
  Laterality,
  MovementPattern,
  MovementVariant,
  MuscleDisplayGroup,
  MuscleRole,
  Posture,
} from '../domain/types';

type MuscleSpec = readonly [MuscleDisplayGroup, MuscleRole];

interface VariantSpec {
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

const MUSCLE_IDS: Partial<Record<MuscleDisplayGroup, string>> = {
  glutes: 'glute_max',
  calves_shins: 'gastrocnemius',
  upper_back_traps: 'mid_trapezius',
  abs_obliques: 'rectus_abdominis',
  hip_flexors_adductors: 'iliopsoas',
};

const BASE_STOP_IF = ['Sharp or joint pain', 'Dizziness, chest pressure, or unusual breathlessness'];

function deepFreeze<T extends object>(value: T): T {
  for (const child of Object.values(value)) {
    if (child && typeof child === 'object') deepFreeze(child);
  }
  return Object.freeze(value);
}

function build(s: VariantSpec): MovementVariant {
  return deepFreeze({
    id: s.id,
    version: 1,
    name: s.name,
    pattern: s.pattern,
    equipmentTier: s.tier,
    requiredEquipment: s.equipment ?? [],
    impactTier: s.impact,
    difficultyScore: s.difficulty,
    posture: s.posture,
    requiresFloorTransition: s.floor ?? false,
    laterality: s.laterality ?? 'bilateral',
    jointStress: s.joints,
    contraindicationTags: [...(s.tags ?? []), ...((s.joints.knee ?? 0) >= 2 ? ['severe_knee_pain'] : [])],
    muscleRoles: s.muscles.map(([displayGroup, role]) => ({
      muscleId: MUSCLE_IDS[displayGroup] ?? displayGroup,
      displayGroup,
      role,
    })),
    instructions: {
      setup: s.setup,
      steps: s.steps,
      breathing: s.breathing,
      defaultTempo: s.tempo,
      commonMistakes: s.mistakes.map(([mistake, fix]) => ({ mistake, fix })),
      stopIf: [...BASE_STOP_IF, ...(s.stopIf ?? [])],
    },
    officeSafe: s.office ?? false,
    quiet: s.quiet ?? true,
    assetSetId: `asset_${s.id}_${s.posture}`,
  });
}

const EXHALE_EFFORT = 'Exhale through pursed lips during effort; never hold your breath (no Valsalva).';

const SPECS: VariantSpec[] = [
  // ---------- SQUAT ----------
  {
    id: 'sq_chair_sit_to_stand', name: 'High Chair Sit-to-Stand (Hand-Assisted)', pattern: 'squat',
    tier: 'BW', equipment: ['sturdy chair'], impact: 1, difficulty: 1, posture: 'seated',
    joints: { knee: 1, hip: 1 }, 
    muscles: [['quadriceps', 'primary'], ['glutes', 'primary'], ['hamstrings', 'secondary'], ['abs_obliques', 'stabilizer']],
    setup: ['Place a sturdy, non-rolling chair against a wall', 'Sit near the front edge, feet hip-width apart'],
    steps: ['Lean forward from the hips', 'Press through the feet and use hands on thighs or armrests to stand', 'Reach back and lower slowly to sit'],
    breathing: 'Inhale to lean forward, exhale as you stand. Keep breathing throughout.', tempo: '1-0-2-0',
    mistakes: [['Dropping into the chair', 'Lower for a slow 2-3 count'], ['Knees caving in', 'Push knees toward the little toes']],
    office: true,
  },
  {
    id: 'sq_box', name: 'Box Squat (Parallel)', pattern: 'squat', tier: 'BW', equipment: ['box or bench'],
    impact: 1, difficulty: 2, posture: 'standing', joints: { knee: 2, hip: 1 },
    muscles: [['quadriceps', 'primary'], ['glutes', 'primary'], ['hamstrings', 'secondary'], ['lower_back', 'stabilizer'], ['abs_obliques', 'stabilizer']],
    setup: ['Stand in front of a box at about knee height', 'Feet shoulder-width, toes slightly out'],
    steps: ['Push hips back and bend the knees', 'Lightly touch the box without relaxing', 'Drive through mid-foot to stand'],
    breathing: 'Inhale on the way down, exhale as you stand. No breath-holding.', tempo: '2-0-1-0',
    mistakes: [['Heels lifting', 'Keep weight over mid-foot'], ['Rounding the back', 'Keep chest tall, ribs down']],
    office: true,
  },
  {
    id: 'sq_goblet', name: 'Goblet Squat', pattern: 'squat', tier: 'MIN', equipment: ['dumbbell or kettlebell'],
    impact: 1, difficulty: 3, posture: 'standing', joints: { knee: 2, hip: 2, lumbar: 1 },
    muscles: [['quadriceps', 'primary'], ['glutes', 'primary'], ['abs_obliques', 'stabilizer'], ['lower_back', 'stabilizer'], ['upper_back_traps', 'stabilizer']],
    setup: ['Hold one weight vertically against the chest', 'Feet slightly wider than shoulders'],
    steps: ['Sit down between the hips with the chest tall', 'Pause at comfortable depth', 'Stand by driving the floor away'],
    breathing: 'Inhale and brace lightly on the way down, exhale up. Do not hold your breath.', tempo: '3-1-1-0',
    mistakes: [['Elbows collapsing forward', 'Keep elbows inside the knees'], ['Knees caving', 'Track knees over toes']],
    office: false,
  },
  {
    id: 'sq_leg_press', name: 'Leg Press Machine', pattern: 'squat', tier: 'GYM', equipment: ['leg press machine'],
    impact: 0, difficulty: 3, posture: 'seated', joints: { knee: 2, hip: 1 }, 
    muscles: [['quadriceps', 'primary'], ['glutes', 'primary'], ['hamstrings', 'secondary'], ['calves_shins', 'stabilizer']],
    setup: ['Adjust the seat so knees bend to about 90 degrees', 'Feet hip-width on the platform, lower back flat on pad'],
    steps: ['Press the platform away without locking the knees', 'Lower under control until knees are near 90 degrees'],
    breathing: EXHALE_EFFORT, tempo: '3-0-2-0',
    mistakes: [['Locking knees at top', 'Stop just short of full extension'], ['Hips curling off the pad', 'Shorten the range of motion']],
    stopIf: ['Lower back lifts from the pad'],
  },
  {
    id: 'sq_jump', name: 'Jump Squat', pattern: 'squat', tier: 'BW', impact: 3, difficulty: 5, posture: 'standing',
    joints: { knee: 3, ankle: 2, hip: 2, lumbar: 1 }, tags: ['osteoporosis', 'knee_oa', 'pregnancy', 'impact_restricted'],
    muscles: [['quadriceps', 'primary'], ['glutes', 'primary'], ['calves_shins', 'secondary'], ['hamstrings', 'secondary'], ['abs_obliques', 'stabilizer']],
    setup: ['Clear a non-slip area with overhead room', 'Feet shoulder-width apart'],
    steps: ['Squat to a quarter or half depth', 'Jump explosively', 'Land softly on mid-foot with bent knees and reset'],
    breathing: 'Exhale on the jump, inhale on the reset. Do not hold your breath.', tempo: '1-0-X-1', quiet: false,
    mistakes: [['Stiff-legged landing', 'Absorb the landing into a squat'], ['Knees caving on landing', 'Land with knees tracking over toes']],
    stopIf: ['Landing feels painful or uncontrolled'],
  },
  // ---------- HINGE ----------
  {
    id: 'hg_glute_bridge', name: 'Supine Glute Bridge', pattern: 'hinge', tier: 'BW', equipment: ['mat'], impact: 0, difficulty: 1,
    posture: 'supine', floor: true, joints: { hip: 1, lumbar: 1 },
    muscles: [['glutes', 'primary'], ['hamstrings', 'secondary'], ['abs_obliques', 'stabilizer'], ['lower_back', 'stabilizer']],
    setup: ['Lie on your back with knees bent, feet flat hip-width apart', 'Arms resting by your sides'],
    steps: ['Press through the heels and lift the hips', 'Pause with a straight line from shoulders to knees', 'Lower one vertebra at a time'],
    breathing: 'Exhale as you lift, inhale as you lower.', tempo: '2-1-2-0',
    mistakes: [['Arching the lower back', 'Tuck the ribs down and squeeze the glutes'], ['Pushing through toes', 'Drive through heels']],
  },
  {
    id: 'hg_wall_tap', name: 'Wall-Tap Hinge', pattern: 'hinge', tier: 'BW', impact: 0, difficulty: 1, posture: 'standing',
    joints: { hip: 1, lumbar: 1 },
    muscles: [['glutes', 'primary'], ['hamstrings', 'primary'], ['lower_back', 'stabilizer'], ['abs_obliques', 'stabilizer']],
    setup: ['Stand about one foot in front of a wall facing away', 'Soften the knees slightly'],
    steps: ['Push the hips back until the glutes tap the wall', 'Keep the spine long', 'Squeeze the glutes to stand tall'],
    breathing: 'Inhale as the hips go back, exhale as you stand.', tempo: '3-0-1-0',
    mistakes: [['Squatting instead of hinging', 'Keep shins near vertical'], ['Rounding the back', 'Hold a long neutral spine']],
    office: true,
  },
  {
    id: 'hg_db_rdl', name: 'Dumbbell Romanian Deadlift', pattern: 'hinge', tier: 'MIN', equipment: ['dumbbells'], impact: 1, difficulty: 3,
    posture: 'standing', joints: { hip: 2, lumbar: 2, knee: 1 }, tags: ['acute_lbp'],
    muscles: [['hamstrings', 'primary'], ['glutes', 'primary'], ['lower_back', 'stabilizer'], ['forearms_grip', 'stabilizer'], ['upper_back_traps', 'stabilizer']],
    setup: ['Hold dumbbells in front of the thighs', 'Feet hip-width, knees softly bent'],
    steps: ['Push hips back, sliding weights down the thighs', 'Stop at mid-shin or when the hamstrings stretch', 'Drive hips forward to stand'],
    breathing: 'Inhale and brace as you lower, exhale as you stand. No breath-holding.', tempo: '3-1-1-0',
    mistakes: [['Rounding the lower back', 'Reduce range and keep the weights close'], ['Bending the knees too much', 'Keep a soft, fixed knee angle']],
  },
  {
    id: 'hg_trap_bar_dl', name: 'Trap-Bar Deadlift', pattern: 'hinge', tier: 'GYM', equipment: ['trap bar', 'weight plates'], impact: 2, difficulty: 4,
    posture: 'standing', joints: { hip: 2, lumbar: 3, knee: 2 }, tags: ['acute_lbp', 'htn', 'heavy_axial_load'],
    muscles: [['glutes', 'primary'], ['quadriceps', 'primary'], ['hamstrings', 'secondary'], ['lower_back', 'stabilizer'], ['forearms_grip', 'stabilizer'], ['upper_back_traps', 'stabilizer']],
    setup: ['Stand centered in the trap bar, feet hip-width', 'Grip the handles with a flat back and chest up'],
    steps: ['Push the floor away to stand tall', 'Lock out with glutes, not by leaning back', 'Lower with control and reset each rep'],
    breathing: 'Use light bracing with a steady exhale through the lift; avoid prolonged breath-holds.', tempo: '1-0-2-1', quiet: false,
    mistakes: [['Hips shooting up first', 'Push the floor away with the legs'], ['Leaning back at lockout', 'Finish with the glutes only']],
    stopIf: ['Back rounds or the bar drifts forward'],
  },
  {
    id: 'hg_kb_swing', name: 'Kettlebell Swing', pattern: 'hinge', tier: 'MIN', equipment: ['kettlebell'], impact: 2, difficulty: 4,
    posture: 'standing', joints: { hip: 2, lumbar: 2, shoulder: 1 }, tags: ['acute_lbp', 'impact_restricted'],
    muscles: [['glutes', 'primary'], ['hamstrings', 'primary'], ['lower_back', 'stabilizer'], ['abs_obliques', 'stabilizer'], ['forearms_grip', 'stabilizer']],
    setup: ['Stand behind the kettlebell, feet slightly wider than the hips', 'Hinge and hike the bell back between the legs'],
    steps: ['Snap the hips forward to float the bell to chest height', 'Let it fall and hike it back, hinging at the hips'],
    breathing: 'Sharp exhale at the top, inhale as the bell swings back.', tempo: '1-0-X-0', quiet: false,
    mistakes: [['Squatting the swing', 'Drive with the hips, not the knees'], ['Lifting with the arms', 'Let the hips float the bell']],
    stopIf: ['Lower back pain'],
  },
  // ---------- LUNGE ----------
  {
    id: 'lg_step_up_low', name: 'Low Step-Up (10 cm)', pattern: 'lunge', tier: 'BW', equipment: ['low step'], impact: 1, difficulty: 1,
    posture: 'standing', laterality: 'alternating', joints: { knee: 2, hip: 1, ankle: 1 },
    muscles: [['quadriceps', 'primary'], ['glutes', 'primary'], ['calves_shins', 'stabilizer'], ['abs_obliques', 'stabilizer']],
    setup: ['Place a stable low step near a rail or wall for support', 'Stand facing the step'],
    steps: ['Place one foot fully on the step and press up', 'Stand tall, then step down with control', 'Alternate the leading leg'],
    breathing: 'Exhale as you step up, inhale as you step down.', tempo: '1-0-2-0',
    mistakes: [['Pushing off the trail foot', 'Drive through the lead heel'], ['Knee caving', 'Keep the knee over the second toe']],
    office: true,
  },
  {
    id: 'lg_split_squat_static', name: 'Static Split Squat (Rail Support)', pattern: 'lunge', tier: 'BW', impact: 1, difficulty: 2,
    posture: 'standing', laterality: 'unilateral', joints: { knee: 2, hip: 2, ankle: 1 }, 
    muscles: [['quadriceps', 'primary'], ['glutes', 'primary'], ['hip_flexors_adductors', 'secondary'], ['abs_obliques', 'stabilizer']],
    setup: ['Stand holding a rail or wall', 'Take a long split stance with the back heel lifted'],
    steps: ['Lower the back knee straight down toward the floor', 'Press through the front heel to rise', 'Finish all reps, then switch legs'],
    breathing: 'Inhale lowering, exhale rising.', tempo: '2-0-1-0',
    mistakes: [['Front knee collapsing inward', 'Track it over the middle toes'], ['Leaning forward', 'Keep the torso tall']],
  },
  {
    id: 'lg_reverse_lunge', name: 'Reverse Lunge', pattern: 'lunge', tier: 'MIN', equipment: ['dumbbells (optional)'], impact: 2, difficulty: 3,
    posture: 'standing', laterality: 'alternating', joints: { knee: 2, hip: 2, ankle: 1 }, tags: ['impact_restricted'],
    muscles: [['quadriceps', 'primary'], ['glutes', 'primary'], ['hamstrings', 'secondary'], ['hip_flexors_adductors', 'stabilizer'], ['abs_obliques', 'stabilizer']],
    setup: ['Stand tall, feet hip-width', 'Hold weights at your sides if used'],
    steps: ['Step one foot back and lower the back knee toward the floor', 'Push through the front heel to return', 'Alternate sides'],
    breathing: 'Inhale stepping back, exhale driving up.', tempo: '2-0-1-0',
    mistakes: [['Short step with knee past toes', 'Take a longer step back'], ['Wobbling sideways', 'Think of two narrow rails under the feet']],
  },
  // ---------- PUSH HORIZONTAL ----------
  {
    id: 'ph_wall_pushup', name: 'Wall Push-Up', pattern: 'push_h', tier: 'BW', impact: 1, difficulty: 1, posture: 'standing',
    joints: { shoulder: 1, wrist: 1 },
    muscles: [['chest', 'primary'], ['triceps', 'secondary'], ['front_shoulders', 'secondary'], ['abs_obliques', 'stabilizer']],
    setup: ['Face a wall at arm length, hands at chest height, slightly wider than shoulders', 'Step feet back so the body forms a slanted line'],
    steps: ['Bend the elbows and bring the chest toward the wall', 'Press back to the start'],
    breathing: 'Inhale lowering, exhale pressing away.', tempo: '2-0-1-0',
    mistakes: [['Hips sagging', 'Brace the abs and squeeze the glutes'], ['Elbows flaring wide', 'Keep elbows about 45 degrees from the torso']],
    office: true,
  },
  {
    id: 'ph_incline_pushup', name: 'Incline Push-Up (Counter or Bench)', pattern: 'push_h', tier: 'BW', equipment: ['stable counter or bench'], impact: 1, difficulty: 2,
    posture: 'standing', joints: { shoulder: 1, wrist: 2 },
    muscles: [['chest', 'primary'], ['triceps', 'secondary'], ['front_shoulders', 'secondary'], ['abs_obliques', 'stabilizer']],
    setup: ['Place hands on a stable, immovable surface', 'Walk feet back into a straight line from head to heels'],
    steps: ['Lower the chest to the edge with control', 'Press back up without locking out hard'],
    breathing: 'Inhale lowering, exhale pressing.', tempo: '2-0-1-0',
    mistakes: [['Neck jutting forward', 'Keep the head in line with the spine'], ['Surface slides', 'Use a fixed, non-rolling base']],
  },
  {
    id: 'ph_floor_pushup', name: 'Floor Push-Up', pattern: 'push_h', tier: 'BW', equipment: ['mat'], impact: 1, difficulty: 3, posture: 'prone',
    floor: true, joints: { shoulder: 2, wrist: 2 }, tags: ['wrist_pain', 'no_floor_transition'],
    muscles: [['chest', 'primary'], ['triceps', 'secondary'], ['front_shoulders', 'secondary'], ['abs_obliques', 'stabilizer'], ['rotator_cuff', 'stabilizer']],
    setup: ['Start in a high plank with hands under the shoulders', 'Body in a straight line'],
    steps: ['Lower the chest toward the floor', 'Press back up while keeping the body rigid'],
    breathing: 'Inhale lowering, exhale pressing. Do not hold your breath.', tempo: '2-0-1-0',
    mistakes: [['Sagging hips', 'Drop to knees or an incline'], ['Shoulders shrugging', 'Push the floor away at the top']],
  },
  // ---------- PULL HORIZONTAL ----------
  {
    id: 'pl_seated_band_row', name: 'Seated Light Band Row', pattern: 'pull_h', tier: 'MIN', equipment: ['resistance band'], impact: 0, difficulty: 1,
    posture: 'seated', joints: { shoulder: 1, lumbar: 1 },
    muscles: [['upper_back_traps', 'primary'], ['lats', 'primary'], ['biceps', 'secondary'], ['rear_shoulders', 'secondary'], ['forearms_grip', 'stabilizer']],
    setup: ['Sit tall at the front of a chair', 'Loop a band around a secure anchor or your feet and hold both ends'],
    steps: ['Pull elbows back, squeezing shoulder blades together', 'Return slowly with arms straight'],
    breathing: 'Exhale as you pull, inhale as you return.', tempo: '1-1-2-0',
    mistakes: [['Shrugging the shoulders', 'Keep shoulders down away from ears'], ['Leaning back', 'Stay upright']],
    office: true,
  },
  {
    id: 'pl_standing_w_squeeze', name: 'Standing W-Squeeze', pattern: 'pull_h', tier: 'BW', impact: 0, difficulty: 1, posture: 'standing',
    joints: { shoulder: 1 },
    muscles: [['upper_back_traps', 'primary'], ['rear_shoulders', 'primary'], ['rotator_cuff', 'secondary'], ['lats', 'stabilizer']],
    setup: ['Stand tall with elbows bent at your sides and palms forward'],
    steps: ['Squeeze the shoulder blades back and down so the arms form a W', 'Hold 2 seconds, then release'],
    breathing: 'Exhale as you squeeze, inhale as you release.', tempo: '1-2-1-0',
    mistakes: [['Arching the back', 'Keep the ribs down'], ['Shrugging', 'Think shoulder blades into back pockets']],
    office: true,
  },
  {
    id: 'pl_chest_supported_row', name: 'Chest-Supported Row', pattern: 'pull_h', tier: 'GYM', equipment: ['chest-supported row machine or incline bench', 'dumbbells'], impact: 0,
    difficulty: 3, posture: 'prone', joints: { shoulder: 1 },
    muscles: [['upper_back_traps', 'primary'], ['lats', 'primary'], ['rear_shoulders', 'secondary'], ['biceps', 'secondary'], ['forearms_grip', 'stabilizer']],
    setup: ['Lie chest-down on the pad with feet braced', 'Hold the handles with arms extended'],
    steps: ['Row elbows toward the hips', 'Pause and squeeze the shoulder blades', 'Lower slowly to full extension'],
    breathing: 'Exhale rowing, inhale lowering.', tempo: '1-1-3-0',
    mistakes: [['Lifting the chest off the pad', 'Lighten the load'], ['Jerking the weight', 'Slow the lowering phase']],
  },
  // ---------- PUSH VERTICAL ----------
  {
    id: 'pv_seated_wall_slide', name: 'Seated Wall Slide', pattern: 'push_v', tier: 'BW', equipment: ['chair', 'wall'], impact: 0, difficulty: 1, posture: 'seated',
    joints: { shoulder: 2 }, tags: ['overhead', 'shoulder_impingement'],
    muscles: [['side_shoulders', 'primary'], ['rotator_cuff', 'secondary'], ['upper_back_traps', 'secondary'], ['triceps', 'stabilizer']],
    setup: ['Sit tall with back, head, and forearms against a wall'],
    steps: ['Slide the arms upward only as far as comfortable without lifting the back from the wall', 'Slide back down with control'],
    breathing: 'Inhale up, exhale down. Keep breathing smoothly.', tempo: '3-0-3-0',
    mistakes: [['Arching the lower back', 'Reduce the range of motion'], ['Shrugging', 'Keep the neck long']],
    stopIf: ['Pinching in the shoulder'], office: true,
  },
  {
    id: 'pv_seated_db_press', name: 'Seated Neutral-Grip Dumbbell Press', pattern: 'push_v', tier: 'MIN', equipment: ['dumbbells', 'chair with back'], impact: 0,
    difficulty: 3, posture: 'seated', joints: { shoulder: 2, lumbar: 1 }, tags: ['overhead', 'shoulder_impingement', 'htn'],
    muscles: [['front_shoulders', 'primary'], ['side_shoulders', 'primary'], ['triceps', 'secondary'], ['rotator_cuff', 'stabilizer'], ['abs_obliques', 'stabilizer']],
    setup: ['Sit with back supported', 'Hold light dumbbells at shoulder height with palms facing each other'],
    steps: ['Press the weights overhead without arching', 'Lower under control to shoulder height'],
    breathing: EXHALE_EFFORT, tempo: '1-0-3-0',
    mistakes: [['Arching the back', 'Keep ribs down and abs braced'], ['Flaring elbows', 'Press slightly forward of the body']],
    stopIf: ['Pinching in the shoulder'],
  },
  // ---------- PULL VERTICAL ----------
  {
    id: 'pu_seated_band_pulldown', name: 'Seated Band Lat Pulldown', pattern: 'pull_v', tier: 'MIN', equipment: ['resistance band', 'secure overhead anchor'], impact: 0, difficulty: 1,
    posture: 'seated', joints: { shoulder: 1 }, tags: ['overhead'],
    muscles: [['lats', 'primary'], ['biceps', 'secondary'], ['upper_back_traps', 'secondary'], ['rear_shoulders', 'secondary'], ['forearms_grip', 'stabilizer']],
    setup: ['Anchor the band securely overhead (never a household door or loose furniture)', 'Sit tall facing the anchor and grip the band'],
    steps: ['Pull elbows down toward the ribs', 'Return slowly with control'],
    breathing: 'Exhale pulling, inhale returning.', tempo: '1-1-3-0',
    mistakes: [['Pulling with the neck', 'Keep shoulders down'], ['Leaning back too far', 'Stay tall']],
    stopIf: ['The anchor shifts or feels unsecure'],
  },
  {
    id: 'pu_lat_pulldown', name: 'Cable Lat Pulldown', pattern: 'pull_v', tier: 'GYM', equipment: ['lat pulldown machine'], impact: 0, difficulty: 3,
    posture: 'seated', joints: { shoulder: 2 }, tags: ['overhead'],
    muscles: [['lats', 'primary'], ['biceps', 'secondary'], ['upper_back_traps', 'secondary'], ['rear_shoulders', 'secondary'], ['forearms_grip', 'stabilizer']],
    setup: ['Adjust the thigh pad so the legs are locked in', 'Grip the bar slightly wider than the shoulders'],
    steps: ['Pull the bar to the upper chest', 'Control the bar back up until the arms are straight'],
    breathing: 'Exhale pulling, inhale returning.', tempo: '1-1-3-0',
    mistakes: [['Pulling behind the neck', 'Pull to the front of the chest'], ['Swinging the torso', 'Lighten the weight']],
  },
  // ---------- CORE ----------
  {
    id: 'ca_supine_heel_slide', name: 'Supine Brace with Heel Slide', pattern: 'core_anti_ext', tier: 'BW', equipment: ['mat'], impact: 0, difficulty: 1,
    posture: 'supine', floor: true, laterality: 'alternating', joints: { lumbar: 1, hip: 1 },
    muscles: [['abs_obliques', 'primary'], ['hip_flexors_adductors', 'secondary'], ['diaphragm_breathing', 'stabilizer'], ['lower_back', 'stabilizer']],
    setup: ['Lie on your back, knees bent, feet flat', 'Gently brace so the lower back stays still'],
    steps: ['Slide one heel out until the leg is nearly straight', 'Slide it back without the lower back arching', 'Alternate legs'],
    breathing: 'Exhale as the heel slides out, inhale as it returns.', tempo: '3-0-3-0',
    mistakes: [['Lower back arching', 'Shorten the slide distance'], ['Holding the breath', 'Keep breathing slowly']],
  },
  {
    id: 'ca_wall_plank', name: 'Wall Plank', pattern: 'core_anti_ext', tier: 'BW', impact: 0, difficulty: 1, posture: 'standing',
    joints: { shoulder: 1, wrist: 1 },
    muscles: [['abs_obliques', 'primary'], ['front_shoulders', 'secondary'], ['glutes', 'stabilizer'], ['lower_back', 'stabilizer']],
    setup: ['Stand an arm\'s length from a wall, forearms or hands on it at shoulder height', 'Walk feet back into a slanted line'],
    steps: ['Brace the abs and squeeze the glutes', 'Hold a straight line from head to heels'],
    breathing: 'Breathe slowly and steadily throughout the hold.', tempo: '0-20s hold-0',
    mistakes: [['Sagging hips', 'Tuck the pelvis slightly'], ['Holding the breath', 'Count out loud']],
    office: true,
  },
  {
    id: 'ca_forearm_plank', name: 'Forearm Plank', pattern: 'core_anti_ext', tier: 'BW', equipment: ['mat'], impact: 0, difficulty: 3, posture: 'prone',
    floor: true, joints: { shoulder: 2, lumbar: 1 }, tags: ['no_floor_transition'],
    muscles: [['abs_obliques', 'primary'], ['glutes', 'secondary'], ['front_shoulders', 'secondary'], ['lower_back', 'stabilizer'], ['rotator_cuff', 'stabilizer']],
    setup: ['Rest on forearms with elbows under shoulders', 'Legs extended, toes tucked'],
    steps: ['Lift the hips so the body forms a straight line', 'Brace and breathe through the hold'],
    breathing: 'Breathe steadily; never hold your breath during the plank.', tempo: '0-30s hold-0',
    mistakes: [['Hips piking or sagging', 'Squeeze glutes and ribs down'], ['Shoulders collapsing', 'Push the floor away']],
    stopIf: ['Lower back sags with pain'],
  },
  {
    id: 'cr_seated_pallof', name: 'Seated Pallof Press', pattern: 'core_anti_rot', tier: 'MIN', equipment: ['resistance band', 'secure anchor'], impact: 0, difficulty: 2,
    posture: 'seated', laterality: 'unilateral', joints: { lumbar: 1, shoulder: 1 },
    muscles: [['abs_obliques', 'primary'], ['front_shoulders', 'secondary'], ['upper_back_traps', 'stabilizer'], ['diaphragm_breathing', 'stabilizer']],
    setup: ['Anchor a band at chest height beside you', 'Sit tall and hold the band at the chest with both hands'],
    steps: ['Press hands straight out from the chest', 'Resist the band twisting you', 'Return slowly and finish all reps, then switch sides'],
    breathing: 'Exhale pressing out, inhale returning.', tempo: '1-2-2-0',
    mistakes: [['Torso rotating toward the anchor', 'Use a lighter band'], ['Shoulders hiking', 'Relax the neck']],
    office: true,
  },
  {
    id: 'cl_suitcase_carry', name: 'Suitcase Carry', pattern: 'core_anti_lat', tier: 'MIN', equipment: ['dumbbell or kettlebell'], impact: 1, difficulty: 3,
    posture: 'standing', laterality: 'unilateral', joints: { lumbar: 1, knee: 1 },
    muscles: [['abs_obliques', 'primary'], ['forearms_grip', 'secondary'], ['glutes', 'stabilizer'], ['upper_back_traps', 'stabilizer']],
    setup: ['Hold one weight at your side', 'Stand tall with shoulders level'],
    steps: ['Walk slowly without leaning toward either side', 'Switch hands after the set distance or time'],
    breathing: 'Breathe steadily; do not hold your breath.', tempo: 'steady walk',
    mistakes: [['Leaning toward the weight', 'Keep shoulders and hips level'], ['Gripping too tightly', 'Relax the free hand and shoulders']],
  },
  // ---------- CARRY ----------
  {
    id: 'cy_farmer_carry', name: 'Farmer Carry', pattern: 'carry_loco', tier: 'MIN', equipment: ['two dumbbells or kettlebells'], impact: 1, difficulty: 3,
    posture: 'standing', joints: { lumbar: 1, shoulder: 1 },
    muscles: [['forearms_grip', 'primary'], ['upper_back_traps', 'primary'], ['abs_obliques', 'stabilizer'], ['glutes', 'stabilizer'], ['calves_shins', 'stabilizer']],
    setup: ['Hold a weight in each hand at your sides', 'Stand tall with shoulders back and down'],
    steps: ['Walk with short, steady steps', 'Set the weights down under control'],
    breathing: 'Breathe steadily while walking; no breath-holding.', tempo: 'steady walk',
    mistakes: [['Shrugging the shoulders', 'Pull shoulders down and back'], ['Rushing steps', 'Take short, controlled strides']],
    stopIf: ['Grip fails'],
  },
  // ---------- CARDIO ----------
  {
    id: 'cd_seated_march', name: 'Seated March', pattern: 'cardio_cyclic', tier: 'BW', equipment: ['chair'], impact: 0, difficulty: 1, posture: 'seated',
    laterality: 'alternating', joints: { hip: 1, knee: 1 },
    muscles: [['hip_flexors_adductors', 'primary'], ['quadriceps', 'secondary'], ['abs_obliques', 'stabilizer']],
    setup: ['Sit tall near the front of a sturdy chair', 'Hands rest on the thighs or chair sides'],
    steps: ['Lift one knee, then the other, in a steady march', 'Add arm swings to raise the effort'],
    breathing: 'Breathe rhythmically; you should be able to talk in full sentences.', tempo: 'rhythmic 1-1',
    mistakes: [['Slumping', 'Sit tall and engage the abs'], ['Rushing', 'Match the pace to your talk test']],
    office: true,
  },
  {
    id: 'cd_recumbent_bike', name: 'Recumbent Bike', pattern: 'cardio_cyclic', tier: 'GYM', equipment: ['recumbent bike'], impact: 0, difficulty: 2, posture: 'seated',
    laterality: 'alternating', joints: { knee: 1, hip: 1 },
    muscles: [['quadriceps', 'primary'], ['glutes', 'secondary'], ['hamstrings', 'secondary'], ['calves_shins', 'stabilizer']],
    setup: ['Adjust the seat so the knee is slightly bent at the bottom of the stroke', 'Start at light resistance'],
    steps: ['Pedal smoothly at a steady cadence', 'Adjust resistance to hold the target effort zone'],
    breathing: 'Breathe rhythmically; keep to talk-test pace.', tempo: 'cyclic 60-80 rpm',
    mistakes: [['Seat too far away', 'Adjust so the leg never fully locks'], ['Gripping the handles hard', 'Relax the shoulders']],
  },
  {
    id: 'cd_arm_ergometer', name: 'Arm Ergometer', pattern: 'cardio_cyclic', tier: 'GYM', equipment: ['arm ergometer'], impact: 0, difficulty: 2, posture: 'seated',
    joints: { shoulder: 1 }, tags: ['shoulder_impingement'],
    muscles: [['front_shoulders', 'primary'], ['upper_back_traps', 'secondary'], ['lats', 'secondary'], ['biceps', 'stabilizer'], ['triceps', 'stabilizer']],
    setup: ['Position the unit so the crank is at shoulder height', 'Sit upright with back supported'],
    steps: ['Crank smoothly in forward circles', 'Reverse direction briefly to balance the shoulders'],
    breathing: 'Breathe rhythmically; keep to talk-test pace.', tempo: 'cyclic 50-70 rpm',
    mistakes: [['Shrugging', 'Relax the neck and shoulders'], ['Leaning in', 'Keep the back against the support']],
  },
  {
    id: 'cd_flat_walk', name: 'Flat Walk', pattern: 'cardio_cyclic', tier: 'BW', impact: 1, difficulty: 2, posture: 'standing',
    laterality: 'alternating', joints: { knee: 1, ankle: 1, hip: 1 },
    muscles: [['calves_shins', 'primary'], ['quadriceps', 'secondary'], ['glutes', 'secondary'], ['hamstrings', 'secondary']],
    setup: ['Wear supportive shoes', 'Choose a flat, even route or treadmill'],
    steps: ['Walk upright with a natural arm swing', 'Keep a pace where you can speak in full sentences'],
    breathing: 'Breathe in rhythm with your steps; use the talk test.', tempo: 'cyclic steady',
    mistakes: [['Overstriding', 'Take shorter, quicker steps'], ['Looking down', 'Look ahead']],
    office: true,
  },
  {
    id: 'cd_incline_walk', name: 'Incline Walk', pattern: 'cardio_cyclic', tier: 'GYM', equipment: ['treadmill'], impact: 1, difficulty: 3, posture: 'standing',
    laterality: 'alternating', joints: { knee: 1, ankle: 2, hip: 1 }, tags: ['achilles_pain'],
    muscles: [['calves_shins', 'primary'], ['glutes', 'primary'], ['quadriceps', 'secondary'], ['hamstrings', 'secondary']],
    setup: ['Set a modest incline (3–8%)', 'Start slow and let go of the rails once steady'],
    steps: ['Walk upright with a short stride', 'Raise the incline or speed gradually'],
    breathing: 'Breathe in rhythm; stay within the talk test.', tempo: 'cyclic steady',
    mistakes: [['Leaning on the rails', 'Lower the incline and use light touch only'], ['Leaning forward', 'Stand tall']],
  },
  // ---------- MOBILITY / BALANCE ----------
  {
    id: 'mb_seated_cat_cow', name: 'Seated Cat-Cow', pattern: 'mobility', tier: 'BW', equipment: ['chair'], impact: 0, difficulty: 1, posture: 'seated',
    joints: { lumbar: 1 },
    muscles: [['lower_back', 'target_tissue'], ['abs_obliques', 'target_tissue'], ['upper_back_traps', 'secondary']],
    setup: ['Sit tall with hands on the knees'],
    steps: ['Inhale, arch gently and lift the chest', 'Exhale, round the spine and tuck the chin', 'Move slowly through a pain-free range'],
    breathing: 'Inhale into the arch, exhale into the rounding.', tempo: '3-0-3-0',
    mistakes: [['Forcing end range', 'Stay in a comfortable range'], ['Rushing', 'Match the breath']],
    office: true,
  },
  {
    id: 'mb_seated_thoracic_turn', name: 'Seated Thoracic Turn', pattern: 'mobility', tier: 'BW', equipment: ['chair'], impact: 0, difficulty: 1, posture: 'seated',
    laterality: 'alternating', joints: { lumbar: 1, shoulder: 1 },
    muscles: [['abs_obliques', 'target_tissue'], ['upper_back_traps', 'target_tissue'], ['rear_shoulders', 'secondary']],
    setup: ['Sit tall, feet flat, arms crossed over the chest'],
    steps: ['Rotate the upper body to one side', 'Pause, return to center, then rotate the other way'],
    breathing: 'Exhale as you rotate, inhale returning to center.', tempo: '3-1-3-0',
    mistakes: [['Rotating from the lower back', 'Keep hips facing forward'], ['Holding the breath', 'Exhale into the turn']],
    office: true,
  },
  {
    id: 'mb_ankle_rock', name: 'Knee-to-Wall Ankle Rock', pattern: 'mobility', tier: 'BW', equipment: ['wall'], impact: 0, difficulty: 2, posture: 'standing',
    laterality: 'unilateral', joints: { ankle: 1, knee: 1 },
    muscles: [['calves_shins', 'target_tissue'], ['quadriceps', 'stabilizer']],
    setup: ['Stand facing a wall in a split stance, front foot a hand-width from the wall'],
    steps: ['Drive the front knee toward the wall without lifting the heel', 'Return and repeat, then switch feet'],
    breathing: 'Breathe normally; exhale as the knee travels forward.', tempo: '2-1-2-0',
    mistakes: [['Heel lifting', 'Move the foot closer to the wall'], ['Knee caving inward', 'Aim at the second toe']],
    office: true,
  },
  {
    id: 'mb_tandem_stance', name: 'Tandem Stance Balance', pattern: 'mobility', tier: 'BW', equipment: ['counter or wall for support'], impact: 0, difficulty: 2, posture: 'standing',
    joints: { ankle: 1, knee: 1 },
    muscles: [['calves_shins', 'primary'], ['glutes', 'stabilizer'], ['abs_obliques', 'stabilizer'], ['hip_flexors_adductors', 'stabilizer']],
    setup: ['Stand next to a counter or wall for fingertip support', 'Place one foot directly in front of the other, heel to toe'],
    steps: ['Hold the position while looking at a fixed point', 'Reduce hand support as stability improves', 'Switch the front foot'],
    breathing: 'Breathe slowly and evenly during the hold.', tempo: '0-20s hold-0',
    mistakes: [['Gripping the support', 'Use fingertips only'], ['Staring down', 'Look at a fixed point ahead']],
    office: true,
  },
  {
    id: 'mb_pursed_lip_breathing', name: 'Pursed-Lip Breathing', pattern: 'mobility', tier: 'BW', impact: 0, difficulty: 1, posture: 'seated',
    joints: {}, tags: ['breathing'],
    muscles: [['diaphragm_breathing', 'target_tissue'], ['abs_obliques', 'secondary']],
    setup: ['Sit comfortably with shoulders relaxed'],
    steps: ['Inhale slowly through the nose for 2 counts', 'Exhale gently through pursed lips for 4 counts'],
    breathing: 'Inhale 2 counts through the nose, exhale 4 counts through pursed lips. No forced breath-holding.', tempo: '2-0-4-0',
    mistakes: [['Forcing the exhale', 'Keep it slow and gentle'], ['Raising the shoulders', 'Breathe into the belly and ribs']],
    office: true,
  },
  {
    id: 'mb_box_breathing', name: 'Box Breathing (4-4-4-4)', pattern: 'mobility', tier: 'BW', impact: 0, difficulty: 1, posture: 'seated',
    joints: {}, tags: ['breathing', 'asthma_trigger_check'],
    muscles: [['diaphragm_breathing', 'target_tissue'], ['abs_obliques', 'secondary']],
    setup: ['Sit tall in a chair with hands relaxed'],
    steps: ['Inhale 4 counts', 'Pause comfortably 4 counts', 'Exhale 4 counts', 'Pause comfortably 4 counts'],
    breathing: 'Use gentle 4-count phases; shorten the pauses to 2 counts if you feel lightheaded.', tempo: '4-4-4-4',
    mistakes: [['Straining during pauses', 'Shorten pauses or skip them'], ['Over-breathing', 'Keep breaths small and quiet']],
    stopIf: ['Lightheadedness persists'],
    office: true,
  },
];

/** Variants that also serve as `balance` work in 65+ multicomponent plans. */
export const BALANCE_VARIANT_IDS: readonly string[] = Object.freeze([
  'mb_tandem_stance',
  'mb_ankle_rock',
  'lg_step_up_low',
  'lg_split_squat_static',
]);

export const EXERCISE_CATALOG_VERSION = 1;

export const MOVEMENT_VARIANTS: readonly MovementVariant[] = Object.freeze(SPECS.map(build));
