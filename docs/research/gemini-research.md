# Workout Project — Phase 1 Domain Research Report

> **Scope:** Independent exercise-science, biomechanics, programming, safety, and product-architecture research covering all five pillars of the Workout product brief. Designed to serve directly as an evidence-based foundation for data modeling, algorithm design, content production, and UX architecture.

---

## Table of Contents

1. [Pillar 1: Movement & Exercise Library](#pillar-1-movement--exercise-library)
2. [Pillar 2: Weekly Calendar, Splits, Rest Days & Time-of-Day Science](#pillar-2-weekly-calendar-splits-rest-days--time-of-day-science)
3. [Pillar 3: Interval, Bout & Intensity-Curve Design](#pillar-3-interval-bout--intensity-curve-design)
4. [Pillar 4: Safety, Side Effects & Contraindications](#pillar-4-safety-side-effects--contraindications)
5. [Pillar 5: Goal-to-Routine Mapping & Anti-Bloat UX Architecture](#pillar-5-goal-to-routine-mapping--anti-bloat-ux-architecture)
6. [Key Evidence & References Summary](#key-evidence--references-summary)

---

## Pillar 1: Movement & Exercise Library

### 1.1 Fundamental Movement Pattern Taxonomy

Organizing exercises primarily by **biomechanical movement pattern** (rather than isolated "body-part" lists) prevents structural imbalances, simplifies automatic substitutions when equipment or joints are constrained, and guarantees balanced weekly programming.

| Pattern ID | Pattern Name | Primary Plane | Core Biomechanical Function | Primary Joint Actions |
| :--- | :--- | :--- | :--- | :--- |
| `squat` | Knee-Dominant / Squat | Sagittal | Vertical lower-body push | Knee & hip flexion/extension |
| `hinge` | Hip-Dominant / Hinge | Sagittal | Posterior-chain force production | Hip flexion/extension (neutral spine) |
| `lunge` | Unilateral Lower / Lunge | Sagittal / Frontal | Single-leg stability & propulsion | Asymmetric hip/knee extension |
| `push_h` | Horizontal Push | Transverse / Sagittal | Pushing load away from chest | Shoulder horizontal adduction, elbow extension |
| `pull_h` | Horizontal Pull | Transverse / Sagittal | Pulling load toward torso | Scapular retraction, shoulder extension, elbow flexion |
| `push_v` | Vertical Push | Frontal / Sagittal | Pressing load overhead | Shoulder flexion/abduction, upward scapular rotation |
| `pull_v` | Vertical Pull | Frontal / Sagittal | Pulling body up or load down | Shoulder adduction/extension, scapular depression |
| `core_anti_ext` | Core: Anti-Extension | Sagittal | Resisting lumbar hyperextension | Isometric anterior-chain bracing |
| `core_anti_rot` | Core: Anti-Rotation | Transverse | Resisting torso twist | Oblique & transverse abdominis bracing |
| `core_anti_lat` | Core: Anti-Lateral Flexion | Frontal | Resisting side-bending | Quadratus lumborum, obliques, glute medius |
| `carry_loco` | Loaded Carry & Locomotion | Multi-planar | Gait stability, grip, metabolic work | Isometric trunk + cyclic gait |
| `cardio_cyclic` | Cyclic Cardio / Conditioning | Multi-planar | Cardiorespiratory & metabolic demand | Repetitive rhythmic large-muscle work |
| `mobility` | Joint Mobility & Active ROM | Multi-planar | End-range joint control & tissue prep | Controlled articular rotations & dynamic stretching |

### 1.2 Standardized Muscle Map Ontology (for Visual Diagrams & Volume Tracking)

To power both anatomical highlights and weekly volume accounting, every exercise maps to a canonical 18-region muscle vocabulary with fractional credit (`primary = 1.0` set credit, `secondary = 0.5` set credit, `stabilizer = 0.0` volume credit but tagged for fatigue/safety):

* **Lower Body:** `quadriceps`, `hamstrings`, `gluteus_maximus`, `gluteus_medius`, `adductors`, `calves` (gastrocnemius/soleus), `tibialis_anterior`
* **Upper Push:** `pectoralis_major`, `anterior_deltoid`, `lateral_deltoid`, `triceps_brachii`
* **Upper Pull:** `latissimus_dorsi`, `upper_back` (rhomboids/mid-lower trapezius), `posterior_deltoid`, `biceps_brachii`, `forearms_grip`
* **Trunk:** `rectus_abdominis`, `obliques_transverse` (deep core), `erector_spinae`

### 1.3 Equipment & Impact Classification Scales

* **Equipment Tiers:**
  * `BW`: Bodyweight only (zero equipment; may use wall/chair/floor)
  * `MIN`: Minimal home equipment (dumbbells, resistance bands, kettlebell, doorway pull-up bar, mat)
  * `GYM`: Commercial gym (barbells, cable stacks, leg press, rowing/cycling/elliptical machines)
* **Joint Impact Tier (`impactTier: 0 | 1 | 2 | 3`):**
  * `0` — **Zero Impact / Non-Weight-Bearing or Supine/Seated:** Floor mobility, seated band work, stationary cycling, swimming, recumbent ergometer.
  * `1` — **Low Impact / Grounded:** Both feet remain grounded or smooth heel-toe transfer (box squats, incline walking, step-ups, wall push-ups, glute bridges, elliptical, rowing). Safe for 100–130+ kg and deconditioned users.
  * `2` — **Moderate Impact / Dynamic Loaded:** Faster tempo, unilateral deceleration, or moderate axial loading (lunges, kettlebell swings, brisk jogging, heavy barbell squats).
  * `3` — **High Impact / Plyometric:** Flight phase with 4–8× bodyweight ground reaction forces (box jumps, jump squats, burpees with jump, sprinting). **Strictly gated** behind baseline strength, conditioning, and joint-safety checks.

### 1.4 Core Movement Library Across All 6 Modalities

Tempo notation follows the standard 4-digit exercise-science format **`E-P1-C-P2`** (seconds): **E**ccentric (lowering) – **P1** (bottom/stretched pause) – **C**oncentric (lifting; `X` = controlled explosive) – **P2** (top/contracted pause).

#### A. Low-Impact & Joint-Safe Foundational Movements (Critical for Higher-Weight / Deconditioned / Older Adults)

| Movement | Pattern | Equip | Impact | Primary Muscles | Secondary Muscles | Tempo | Breathing |
| :--- | :--- | :--- | :---: | :--- | :--- | :--- | :--- |
| **Chair Sit-to-Stand (Box Squat)** | `squat` | BW | 1 | `quadriceps`, `gluteus_maximus` | `hamstrings`, `erector_spinae` | `3-1-1-1` | Inhale lowering; exhale standing |
| **Wall / Countertop Incline Push-Up** | `push_h` | BW | 1 | `pectoralis_major`, `triceps_brachii` | `anterior_deltoid`, `rectus_abdominis` | `2-1-1-0` | Inhale toward surface; exhale pushing away |
| **Standing Band Row (Door Anchor)** | `pull_h` | MIN | 0 | `upper_back`, `latissimus_dorsi` | `biceps_brachii`, `posterior_deltoid` | `2-0-1-2` | Exhale pulling elbows back; inhale returning |
| **Supine Glute Bridge** | `hinge` | BW | 0 | `gluteus_maximus`, `hamstrings` | `erector_spinae`, `obliques_transverse` | `2-0-1-2` | Exhale lifting hips; inhale lowering |
| **Low Step-Up (10–20 cm step)** | `lunge` | BW | 1 | `quadriceps`, `gluteus_maximus` | `gluteus_medius`, `calves` | `2-0-1-1` | Exhale stepping up; inhale stepping down |
| **Wall Slide (Scapular Overhead)** | `push_v` / `mobility` | BW | 0 | `upper_back`, `lateral_deltoid` | `anterior_deltoid` | `3-1-2-1` | Exhale sliding arms up; inhale down |
| **Dead Bug (Bent-Knee)** | `core_anti_ext` | BW | 0 | `rectus_abdominis`, `obliques_transverse` | `quadriceps` (hip flexors) | `3-1-2-0` | Long slow exhale during limb extension |
| **Standing March (High-Knee, Zero Jump)** | `cardio_cyclic` | BW | 1 | `quadriceps`, `gluteus_medius` | `calves`, `obliques_transverse` | Rhythmic | Steady nasal/diaphragmatic rhythm |

#### B. Bodyweight Strength & Conditioning

| Movement | Pattern | Equip | Impact | Primary Muscles | Secondary Muscles | Tempo | Breathing |
| :--- | :--- | :--- | :---: | :--- | :--- | :--- | :--- |
| **Bodyweight Squat** | `squat` | BW | 1 | `quadriceps`, `gluteus_maximus` | `adductors`, `erector_spinae` | `3-1-1-0` | Inhale down; exhale up |
| **Hip Hinge / Good Morning (BW)** | `hinge` | BW | 1 | `hamstrings`, `gluteus_maximus` | `erector_spinae` | `3-1-1-1` | Inhale hinging back; exhale standing tall |
| **Split Squat (Static)** | `lunge` | BW | 1 | `quadriceps`, `gluteus_maximus` | `gluteus_medius`, `hamstrings` | `3-1-1-0` | Inhale down; exhale driving through front heel |
| **Floor Push-Up** | `push_h` | BW | 1 | `pectoralis_major`, `triceps_brachii` | `anterior_deltoid`, `rectus_abdominis` | `2-1-1-0` | Inhale lowering; exhale pressing |
| **Inverted Row (Table/Bar/Rings)** | `pull_h` | MIN/BW | 1 | `upper_back`, `latissimus_dorsi` | `biceps_brachii`, `posterior_deltoid`, `forearms_grip` | `2-0-1-1` | Exhale pulling chest to bar; inhale lowering |
| **Pike Push-Up** | `push_v` | BW | 1 | `anterior_deltoid`, `triceps_brachii` | `upper_back`, `pectoralis_major` | `3-1-1-0` | Inhale lowering head; exhale pressing |
| **Forearm Plank** | `core_anti_ext` | BW | 0 | `rectus_abdominis`, `obliques_transverse` | `gluteus_maximus`, `anterior_deltoid` | Isometric | Continuous shallow braced breaths (no breath-holding) |
| **Side Plank (Knee or Full)** | `core_anti_lat` | BW | 0 | `obliques_transverse`, `gluteus_medius` | `lateral_deltoid` | Isometric | Steady controlled breathing |

#### C. Minimal Equipment (Dumbbells, Kettlebells, Bands, Pull-Up Bar)

| Movement | Pattern | Equip | Impact | Primary Muscles | Secondary Muscles | Tempo | Breathing |
| :--- | :--- | :--- | :---: | :--- | :--- | :--- | :--- |
| **Goblet Squat (DB/KB)** | `squat` | MIN | 1 | `quadriceps`, `gluteus_maximus` | `upper_back`, `rectus_abdominis` | `3-1-1-0` | Inhale/brace down; exhale past sticking point |
| **Dumbbell Romanian Deadlift (RDL)** | `hinge` | MIN | 1 | `hamstrings`, `gluteus_maximus` | `erector_spinae`, `forearms_grip`, `latissimus_dorsi` | `3-1-1-1` | Inhale lowering; exhale driving hips forward |
| **Kettlebell Swing (Two-Handed)** | `hinge` / `cardio_cyclic` | MIN | 2 | `gluteus_maximus`, `hamstrings` | `erector_spinae`, `upper_back`, `forearms_grip` | `1-0-X-0` | Sharp exhale ("tss") at hip snap; inhale on hike |
| **Dumbbell Floor Press** | `push_h` | MIN | 0 | `pectoralis_major`, `triceps_brachii` | `anterior_deltoid` | `2-1-1-0` | Inhale lowering elbows to floor; exhale pressing |
| **One-Arm Dumbbell Row** | `pull_h` | MIN | 1 | `latissimus_dorsi`, `upper_back` | `biceps_brachii`, `posterior_deltoid`, `obliques_transverse` | `2-0-1-1` | Exhale rowing to hip; inhale lowering |
| **Half-Kneeling DB Overhead Press** | `push_v` | MIN | 0 | `anterior_deltoid`, `triceps_brachii` | `lateral_deltoid`, `obliques_transverse` | `2-0-1-1` | Exhale pressing up; inhale lowering |
| **Band-Assisted Pull-Up / Chin-Up** | `pull_v` | MIN | 1 | `latissimus_dorsi`, `biceps_brachii` | `upper_back`, `forearms_grip` | `3-0-1-1` | Exhale pulling chin over bar; inhale lowering |
| **Pallof Press (Resistance Band)** | `core_anti_rot` | MIN | 0 | `obliques_transverse`, `rectus_abdominis` | `gluteus_medius` | `2-2-1-0` | Exhale pressing out & holding; inhale returning |
| **Farmer's Carry (DB/KB)** | `carry_loco` | MIN | 1 | `forearms_grip`, `upper_back`, `obliques_transverse` | `gluteus_medius`, `calves` | Rhythmic | Steady braced diaphragmatic breaths |

#### D. Full Gym (Barbells, Cables, Machines)

| Movement | Pattern | Equip | Impact | Primary Muscles | Secondary Muscles | Tempo | Breathing |
| :--- | :--- | :--- | :---: | :--- | :--- | :--- | :--- |
| **Leg Press (45° or Horizontal)** | `squat` | GYM | 0 | `quadriceps`, `gluteus_maximus` | `hamstrings`, `adductors` | `3-1-1-0` | Inhale lowering; exhale pressing (avoid full Valsalva if hypertensive) |
| **Barbell Back / Front Squat** | `squat` | GYM | 2 | `quadriceps`, `gluteus_maximus` | `erector_spinae`, `adductors`, `rectus_abdominis` | `3-1-1-0` | Brace at top; controlled exhale on ascent |
| **Trap-Bar Deadlift** | `hinge` | GYM | 1 | `gluteus_maximus`, `quadriceps`, `hamstrings` | `erector_spinae`, `upper_back`, `forearms_grip` | `2-1-1-0` | Brace before pull; exhale through lockout |
| **Lat Pulldown (Cable)** | `pull_v` | GYM | 0 | `latissimus_dorsi`, `upper_back` | `biceps_brachii`, `posterior_deltoid` | `2-0-1-1` | Exhale pulling to upper chest; inhale extending |
| **Seated Cable Row** | `pull_h` | GYM | 0 | `upper_back`, `latissimus_dorsi` | `biceps_brachii`, `posterior_deltoid` | `2-0-1-1` | Exhale rowing to navel; inhale lengthening |
| **Chest-Supported Machine Row** | `pull_h` | GYM | 0 | `upper_back`, `latissimus_dorsi` | `posterior_deltoid`, `biceps_brachii` | `2-0-1-1` | Exhale pulling; zero lumbar shear |
| **Barbell / DB Bench Press** | `push_h` | GYM | 1 | `pectoralis_major`, `triceps_brachii` | `anterior_deltoid` | `3-1-1-0` | Inhale lowering to mid-chest; exhale pressing |
| **Cable Face Pull** | `pull_h` | GYM | 0 | `posterior_deltoid`, `upper_back` | `lateral_deltoid` | `2-0-1-2` | Exhale pulling to forehead with external rotation |

#### E. Cardio & Conditioning Modalities

| Modality | Equip | Impact | Primary Muscles | Joint Friendliness & Use Case |
| :--- | :--- | :---: | :--- | :--- |
| **Recumbent / Upright Stationary Bike** | GYM/MIN | 0 | `quadriceps`, `gluteus_maximus`, `calves` | Gold standard for 100+ kg, knee OA, and low-stamina Zone 2 or safe 20s bursts |
| **Incline Treadmill / Outdoor Brisk Walk** | BW/GYM | 1 | `gluteus_maximus`, `calves`, `hamstrings` | Raises HR into Zone 2 without running GRF; 3–8% grade spares anterior knee |
| **Concept2 / Magnetic Rower** | GYM | 0 | `quadriceps`, `latissimus_dorsi`, `upper_back`, `hamstrings` | Full-body zero-impact; requires lumbar hinge coaching to avoid rounding |
| **Elliptical Trainer** | GYM | 0–1 | `quadriceps`, `gluteus_maximus`, `hamstrings` | Weight-bearing without heel-strike impact; good bridge toward walking/jogging |
| **Shadow Boxing / Low-Impact Step-Jacks** | BW | 1 | `anterior_deltoid`, `obliques_transverse`, `calves` | Ideal for zero-equipment 5-min exercise snacks and indoor Zone 2/3 bursts |
| **Swimming / Deep-Water Walking** | GYM | 0 | Full-body (`latissimus_dorsi`, `quadriceps`, `core`) | Buoyancy offloads ~70–90% of bodyweight; unmatched for severe joint pain |
| **Running / Jump Rope / Shuttle Sprints** | BW | 3 | `calves`, `quadriceps`, `hamstrings`, `gluteus_maximus` | High osteogenic & VO2 stimulus; strictly for conditioned, joint-cleared users |

#### F. Mobility & Active Recovery

| Movement | Pattern | Equip | Impact | Target Regions / Joints | Tempo / Prescription |
| :--- | :--- | :--- | :---: | :--- | :--- |
| **Cat-Cow (Segmental Spinal Flexion/Extension)** | `mobility` | BW | 0 | Thoracic & lumbar spine | `4-1-4-1` synced to breath, 8–10 reps |
| **World's Greatest Stretch (Modified or Full)** | `mobility` | BW | 0 | Hip flexors, thoracic rotation, hamstrings, ankles | 5 reps/side, 2s pause at open rotation |
| **90/90 Hip Switches** | `mobility` | BW | 0 | Hip internal & external rotation | Slow controlled, 6–8 transitions/side |
| **Thoracic Open-Book Rotation (Side-Lying)** | `mobility` | BW | 0 | Thoracic spine, pectorals | 6–8 reps/side, exhale opening chest |
| **Knee-to-Wall Ankle Dorsiflexion Mobilization** | `mobility` | BW | 0 | Ankle joint, soleus/Achilles | 10–12 slow rocks/side, heel stays down |
| **Band Pull-Apart / Shoulder Dislocates** | `mobility` | MIN | 0 | Scapular retractors, anterior shoulder capsule | 12–15 controlled reps |

### 1.5 Step-by-Step Form Cues, Common Mistakes & Regression/Progression Ladders

Every movement in the library should ship with **3–4 concise execution cues**, **2–3 high-frequency mistake/fix pairs**, and a **4-rung ladder** (`L0 Assisted` → `L1 Beginner` → `L2 Intermediate` → `L3 Advanced`).

| Pattern | L0 (Assisted / High-Safety) | L1 (Beginner) | L2 (Intermediate) | L3 (Advanced) |
| :--- | :--- | :--- | :--- | :--- |
| **Squat** | Chair Sit-to-Stand (high seat, hands assist) | Box Squat (parallel, no hand push) | Bodyweight / Goblet Squat | Barbell Squat / Bulgarian Split Squat |
| **Hinge** | Supine Glute Bridge | Dowel-Guided Hip Hinge / Elevated KB Deadlift | Dumbbell RDL / Kettlebell Swing | Barbell RDL / Single-Leg RDL |
| **Lunge** | Assisted Low Step-Up (10 cm, hand on rail) | Static Split Squat (short ROM) | Reverse Lunge (DB) | Walking Lunge / Rear-Foot Elevated Split Squat |
| **Horiz. Push** | Wall Push-Up (60° angle) | Counter / Bench Incline Push-Up (30–45°) | Floor Push-Up / DB Floor Press | Weighted Push-Up / Barbell Bench Press |
| **Horiz. Pull** | Seated/Standing Light Band Row | High-Angle Inverted Row / Chest-Supported Row | One-Arm DB Row / Seated Cable Row | Horizontal Feet-Elevated Inverted Row / Pendlay Row |
| **Vert. Push** | Seated Wall Slide (no load) | Seated Light DB Shoulder Press | Half-Kneeling DB Overhead Press | Standing Barbell Overhead Press / Pike Push-Up |
| **Vert. Pull** | Seated Band Lat Pulldown | Cable Lat Pulldown / Eccentric Pull-Up | Band-Assisted Pull-Up | Strict Bodyweight / Weighted Pull-Up |
| **Core** | Supine Abdominal Brace + Heel Slide | Bent-Knee Dead Bug / Elevated Plank | Full Dead Bug / Forearm Plank / Pallof Press | Ab-Wheel Rollout / Hanging Leg Raise / Copenhagen Plank |

**Example Detailed Coaching Card (Chair Sit-to-Stand → Goblet Squat):**
* **Setup:** Feet shoulder-width apart, toes turned out 10–20°, chest proud, gaze forward at eye level.
* **Descent:** Push hips back slightly as knees track over the 2nd–3rd toes; lower under 3-second control until glutes lightly touch the chair (do not collapse).
* **Ascent:** Press through the whole foot ("tripod foot": big toe, little toe, heel) and exhale to stand tall without locking knees aggressively.
* **Common Mistakes & Auto-Fixes:**
  1. *Knees caving inward (dynamic valgus)* → Cue: "Gently screw feet into the floor / push knees out toward pinky toes."
  2. *Heels lifting off floor* → Fix: Elevate heels 1–2 cm on a folded mat/wedge and add `Knee-to-Wall Ankle Mobilization`.
  3. *Plopping onto the chair* → Cue: "Imagine the chair is made of glass — tap it quietly and rise."

### 1.6 Illustration & Visual Diagram Specification

Visual clarity is a core product differentiator. Every exercise asset must follow deterministic visual production rules so illustrations look cohesive, medically credible, and instantly readable on a small phone screen while exercising.

1. **Keyframe Structure:**
   * **Minimum 2 keyframes** (`Start` → `Peak/End` position) rendered side-by-side or via smooth 2-frame toggle/loop (2–3s cycle matching target tempo).
   * **3 keyframes** (`Start` → `Mid/Transition` → `End`) for multi-phase compound movements (e.g., Kettlebell Swing, World's Greatest Stretch, Turkish Get-Up).
2. **Camera Angle Standards by Movement Plane:**
   * *Sagittal-plane movements* (Squat, Hinge, Push-Up, Plank, RDL): **3/4 Isometric (45° front-lateral)** primary view so both spinal alignment and knee/elbow tracking are visible simultaneously. Optional secondary **Lateral (90°)** callout for lumbar neutrality.
   * *Frontal-plane movements* (Lateral Raise, Side Plank, Pull-Up): **Anterior/Posterior Coronal (0°/180°)** view.
   * *Rotational/Transverse movements* (Pallof Press, Open-Book, Cable Woodchop): **3/4 Elevated (30° above horizontal)** view.
3. **Anatomical Muscle-Highlight Color Coding (WCAG AA + Colorblind-Safe):**
   * **Primary Muscles:** High-saturation Vermilion/Coral (`#E5484D`) — 85% opacity fill over clean anatomical silhouette.
   * **Secondary Muscles:** Warm Amber/Gold (`#F5A623`) — 60% opacity fill.
   * **Stabilizers (shown on detail tap only, hidden on compact card):** Cool Slate Blue (`#4C7CF0`) — 40% opacity fill.
   * **Neutral Body Silhouette:** Warm neutral grey (`#D9DCE2` light mode / `#3A3F4B` dark mode) with clean joint pivot markers.
   * **Motion & Alignment Overlays:** Curved directional arrows (solid = concentric, dashed = eccentric), subtle green alignment guide line (e.g., ear-shoulder-hip-ankle line in Plank), and small breath-phase badge (`Inhale ↓` / `Exhale ↑`).
4. **Inclusive Body Representation:** Illustrations should avoid hyper-shredded bodybuilder proportions; use a clean, athletic-neutral anatomical vector figure (and optionally gender/body-neutral mannequin styling) so deconditioned, older, and higher-weight users feel welcomed rather than alienated.

### 1.7 Schema-Ready Movement Model (TypeScript Interface)

```ts
export interface ExerciseDefinition {
  id: string;
  name: string;
  pattern: MovementPattern;
  equipmentTier: 'BW' | 'MIN' | 'GYM';
  requiredEquipment: string[];
  impactTier: 0 | 1 | 2 | 3;
  difficultyLevel: 0 | 1 | 2 | 3; // L0..L3
  muscles: {
    primary: MuscleRegion[];
    secondary: MuscleRegion[];
    stabilizers: MuscleRegion[];
  };
  defaultTempo: string; // e.g. "3-1-1-0"
  breathingCue: string;
  formCues: string[]; // max 4 concise bullets
  commonMistakes: Array<{ mistake: string; correction: string }>;
  progression: { regressionId?: string; progressionId?: string };
  contraindicationTags: Array<
    'knee_pain' | 'low_back_pain' | 'shoulder_overhead' | 'wrist_pain' | 'orthostatic_risk' | 'high_weight_impact'
  >;
  visualSpec: {
    cameraAngle: 'iso_45' | 'lateral_90' | 'frontal_0' | 'posterior_180' | 'elevated_30';
    keyframes: Array<{ label: 'start' | 'mid' | 'end'; assetUrl: string }>;
    muscleMapFrontUrl: string;
    muscleMapBackUrl: string;
  };
}
```

---

## Pillar 2: Weekly Calendar, Splits, Rest Days & Time-of-Day Science

### 2.1 Weekly Frequency, Volume & Recovery Science

* **Strength & Hypertrophy Volume/Frequency:** Meta-analyses by Schoenfeld et al. (2016, 2017, 2019) demonstrate that training each major muscle group **2×/week** produces superior hypertrophy compared to 1×/week when volume is unmatched, and allows higher-quality sets with less per-session fatigue.
  * **Minimum Effective Dose (Maintenance / Beginners):** 4–6 hard sets per muscle group per week (split across 2 sessions).
  * **Optimal General Fitness / Hypertrophy:** 10–16 hard sets per muscle group per week (2–3×/week).
  * **Advanced Hypertrophy Ceiling:** 16–20 sets/week (diminishing returns and elevated tendon/recovery risk above ~20 sets).
* **Cardiorespiratory Guidelines (WHO 2020 / ACSM):**
  * **150–300 min/week** of moderate-intensity aerobic activity (Zone 2, RPE 3–4), OR **75–150 min/week** of vigorous activity (Zone 4, RPE 7–8), OR an equivalent combination, PLUS **≥2 days/week** of muscle-strengthening activities involving all major muscle groups.
  * For deconditioned beginners, meaningful cardiometabolic and VO2peak gains begin as low as **60–90 min/week** total distributed activity.
* **Tissue-Specific Recovery Windows:**
  * *Low-impact aerobic / Zone 2 / Mobility:* **12–24 hours** (can be performed daily).
  * *Small/isolation muscles & low-eccentric work:* **24–48 hours**.
  * *Large compound strength movements (squats, deadlifts, heavy presses):* **48–72 hours** (up to 72–96h in untrained beginners during weeks 1–3 due to eccentric muscle damage).
  * *High-intensity intervals (HIIT/SIT) & CNS-demanding plyometrics:* **48–72 hours**; cap at **2–3 sessions/week max** (Seiler's polarized 80/20 distribution: ~80% low-intensity aerobic, ~20% high-intensity).

### 2.2 Weekly Split Matrix & Rest-Day Placement

| Split Archetype | Days/Wk | Best For | Sample Mon–Sun Layout | Rest / Recovery Rules |
| :--- | :---: | :--- | :--- | :--- |
| **Full-Body 3× + Active Recovery** | 3–5 | Beginners, general fitness, 30-min schedules, 107–110 kg stamina | Mon: Full A · Tue: Walk/Mob · Wed: Full B · Thu: Rest · Fri: Full A · Sat: Zone 2 · Sun: Rest | Never place two Full-Body days back-to-back (48h gap). |
| **Upper / Lower + Conditioning** | 4–5 | Intermediate "Get in Shape", 30–60 min | Mon: Upper · Tue: Lower · Wed: Active Rec · Thu: Upper · Fri: Lower · Sat: Zone 2/HIIT · Sun: Rest | Separates upper/lower local fatigue; Wed mid-week CNS reset. |
| **Push / Pull / Legs (PPL)** | 3 or 6 | Dedicated hypertrophy / strength | Mon: Push · Tue: Pull · Wed: Legs · Thu: Rest · (Repeat or Cardio/Mob) | 6-day PPL requires high recovery capacity; 3-day + 2 cardio is safer for most. |
| **Polarized Endurance + 2× Strength** | 5–6 | Longevity, aerobic base, weight management | Mon: Z2 + Mob · Tue: Strength A · Wed: Z2 · Thu: Intervals · Fri: Strength B · Sat: Long Z2 · Sun: Rest | Keep hard intervals and heavy lower-body strength ≥24–48h apart. |
| **Distributed Exercise Snacks** | 5–7 | Busy schedules, sedentary workers, stamina stabilization | 5 min × 4–5/day (alternate Upper/Lower/Cardio/Mobility slots across day) | Low per-bout fatigue allows daily frequency; schedule 1–2 "mobility-only" days/week. |

**Active Recovery vs. Complete Rest:**
* **Active Recovery Day:** 15–30 min Zone 1–2 movement (easy walking, light cycling, mobility flow; RPE 2–3, HR <60–65% HRmax). Enhances peripheral blood flow, parasympathetic tone, and joint lubrication without depleting glycogen or adding eccentric damage.
* **Complete Rest Day:** At least **1 full rest day per week** (2 for deconditioned beginners or adults 55+) to allow systemic HPA-axis, immune, and connective-tissue remodeling.

### 2.3 Circadian Rhythm & Time-of-Day Science

Human physiology follows an ~24-hour circadian oscillation anchored by core body temperature (CBT), cortisol, and melatonin:

| Window | Physiological State | Strengths | Trade-offs & Programming Rules |
| :--- | :--- | :--- | :--- |
| **Early Morning (06:00–09:00)** | CBT at nadir (~36.2°C), higher joint viscosity, elevated cortisol awakening response (CAR) | Highest long-term habit adherence; strong mood/alertness boost; improves 24h blood pressure dipping and insulin sensitivity | Peak force/power is ~5–10% lower than afternoon; spinal discs are more hydrated/stiff on waking. **Rule:** Add +3–5 min longer dynamic warm-up; avoid immediate heavy spinal flexion/max-load deadlifts within 45 min of waking. |
| **Midday (11:30–14:30)** | CBT rising, alertness peaking | Breaks sedentary desk inertia; blunts postprandial glucose spikes after lunch | Ideal for 10–30 min lunches or 5-min exercise snacks. |
| **Late Afternoon / Early Evening (16:00–19:00)** | CBT peaks (~37.2°C), optimal nerve conduction, muscle elasticity, and enzyme kinetics | Peak maximal strength, anaerobic power, VO2 kinetics, and lowest injury risk for high-load/high-speed work | Best window for heavy strength PRs, HIIT, and 60-min performance sessions. |
| **Late Evening (20:00+)** | Melatonin onset approaching, CBT needs to drop for sleep initiation | Convenient for late-shift or parent schedules | **Sleep Evidence (Stutz et al., 2019, *Sports Medicine*):** Moderate exercise in the evening does **not** harm sleep and can improve deep sleep. However, **vigorous/HIIT exercise ending <60–90 min before bedtime** elevates CBT, HR, and sympathetic tone, increasing sleep-onset latency. **Rule:** Automatically cap late-evening sessions (<90 min pre-bed) to Zone 1–2, low-RPE strength, or mobility/down-regulation. |

### 2.4 Distributed Micro-Workouts ("Exercise Snacks") vs. Consolidated Sessions

Recent exercise-science research (Jenkins et al., 2019; Islam et al., 2022, *Exercise and Sport Sciences Reviews*; Francois et al., 2014) validates **"exercise snacks"** — brief (1–5 min) bouts of vigorous or brisk movement spaced 1–4 hours apart, 3–5 times per day:
* **Cardiorespiratory Efficacy:** 3× daily 1–2 min brisk stair-climbing or cycling snacks (3 days/wk for 6 weeks) improved VO2peak by ~5–10% in inactive adults — comparable to longer continuous sessions.
* **Metabolic & Vascular Benefits:** Interrupting sitting every 30–180 minutes with 2–5 min of walking, squats, or calf raises reduces postprandial glucose excursions by ~20–35% and preserves brachial artery flow-mediated dilation (vascular health).
* **Psychological & Barrier Reduction:** Eliminates the "all-or-nothing" 60-minute barrier, requires zero changing/showering for low-sweat snacks, and keeps acute breathlessness short and manageable for deconditioned users.

#### Session Duration Architecture Comparison

| Duration Format | Warm-Up | Core Work | Cool-Down | Best Use Case & Physiological Sweet Spot |
| :--- | :--- | :--- | :--- | :--- |
| **5-Min Snack (4–5×/day, every 2–4h)** | 30–45s dynamic | 3.5–4 min single focus (e.g., 1 lower + 1 upper or brisk cardio) | 30s nasal breath reset | Desk workers, habit building, glycemic control, deconditioned stamina (20–25 min total/day with zero burnout) |
| **10-Min Short Routine** | 90s–2 min | 7 min EMOM / 2-exercise superset / brisk ramp | 60s breath + stretch | Consistency anchors, travel days, morning activation |
| **30-Min Standard Routine** | 4–5 min | 20–22 min (3–4 strength pairings OR Zone 2/HIIT block) | 3–4 min | The highest-ROI format for general fitness ("Get in Shape"): enough stimulus for hypertrophy + cardio |
| **60-Min Extended Routine** | 8–10 min | 42–45 min (full compound strength + accessory + conditioning) | 5–8 min | Dedicated strength/hypertrophy, longevity athletes, combined resistance + Zone 2 in one visit |

---

## Pillar 3: Interval, Bout & Intensity-Curve Design

### 3.1 Intensity Anchoring Scales (Triangulated for Accuracy)

Because age-predicted HRmax (`Tanaka: 208 - 0.7 × age`) has an individual standard deviation of **±10–12 bpm** — and beta-blockers or high fatigue distort HR — the product should triangulate **three cues**: %HRmax (when wearable is present), **CR-10 RPE** (0–10), and the **Talk Test** (universal, zero-hardware).

| Zone | %HRmax | %HRR (Karvonen) | RPE (0–10) | Talk Test (User-Facing) | Primary Energy System | Primary Adaptation |
| :---: | :---: | :---: | :---: | :--- | :--- | :--- |
| **Zone 1** | 50–60% | 30–45% | 1–2 | Sing or speak full paragraphs effortlessly | Aerobic (lipid) | Active recovery, parasympathetic tone |
| **Zone 2** | 60–70% | 45–60% | 3–4 | Speak in full sentences, slight breath awareness | Aerobic (mitochondrial) | Mitochondrial biogenesis, capillary density, stroke volume, stamina base |
| **Zone 3** | 70–80% | 60–75% | 5–6 | Short phrases only (5–8 words) | Mixed Aerobic / Glycolytic | Muscular endurance, tempo capacity |
| **Zone 4** | 80–90% | 75–88% | 7–8 | 2–3 words at a time | Glycolytic / VO2max | VO2max ceiling, lactate threshold |
| **Zone 5** | 90–100% | 88–100% | 9–10 | Cannot speak | ATP-PCr / Anaerobic | Peak anaerobic power, neuromuscular speed |

### 3.2 Evidence-Based Protocols & Physiological Trade-offs

| Protocol | Structure (Work : Rest) | Target Zone / RPE | Physiological Mechanism | Best For | Risks / Contraindications |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **20s Brisk Bursts (Beginner-Safe)** | 20s brisk / 40–100s easy (`1:2` to `1:5`) × 6–10 | Z3–Z4 (RPE 6–7) | Repeated cardiac stroke-volume spikes without lactate flooding or panic dyspnea | Deconditioned & higher-weight users transitioning from steady walking | None if low-impact (bike/walk/step); avoid jumping |
| **REHIT (Reduced-Exertion HIIT)** | 2–3 × 20s all-out sprints within 10 min easy cycling (`1:9+`) | Z5 peak / Z1 rest | Rapid muscle glycogenolysis activates AMPK/PGC-1α (Metcalfe et al., 2012) | Time-poor intermediates on stationary bike | Not for cardiac-unscreened or joint-sensitive beginners |
| **True Tabata vs. Modified Tabata** | True: 20s @ 170% VO2max / 10s × 8 (4 min). Modified: 20s RPE 7–8 / 10s × 8 | True: Z5 (RPE 10). Mod: Z4 (RPE 7–8) | Maximal oxygen deficit & anaerobic capacity (Tabata et al., 1996) | Conditioned users seeking high-density finishers | True Tabata is impossible for beginners; label user version "20/10 Intervals" and cap at 1–2×/wk |
| **Norwegian 4×4 HIIT** | 4 min hard / 3 min active recovery × 4 (28 min + warm-up) | Z4 (85–95% HRmax, RPE 8) | Gold standard for left-ventricular stroke volume & VO2max (Helgerud et al., 2007) | Fit/healthy longevity & endurance users | Too demanding for low-stamina beginners; build up via 4×1 min → 4×2 min → 4×4 min |
| **SIT (Sprint Interval Training)** | 10–30s maximal / 2–4 min full recovery × 4–6 | Z5 (RPE 9–10) | Peak anaerobic power & fast-twitch recruitment | Athletic / advanced users | High hamstring/Achilles strain risk if running; safest on bike/rower |
| **EMOM (Every Minute on the Minute)** | Fixed reps at top of minute; remainder = rest (e.g., 25–35s work / 25–35s rest) | Z2–Z3 (RPE 5–7) | Self-limiting density; preserves crisp lifting form | Skill acquisition, 10–20 min strength-conditioning | If reps take >45s, rest collapses → auto-scale reps down |
| **AMRAP (As Many Rounds As Possible)** | Continuous work for 8–20 min | Z3–Z4 (RPE 7–8) | Pacing & sustained metabolic conditioning | Intermediate/advanced conditioning | High risk of form breakdown under clock pressure; avoid for complex barbell lifts or beginners |
| **Circuit (Peripheral Heart Action)** | 4–6 non-competing stations (e.g., Lower → Push → Core → Pull), 30–45s work / 15–30s rest | Z2–Z3 (RPE 5–7) | Shunts blood between upper/lower limbs, keeping HR elevated while limiting local muscle burn | 30-min "Get in Shape" & time-efficient hybrid sessions | Avoid rapid floor-to-standing alternation for orthostatic-prone users |
| **Zone 2 Steady-State** | Continuous 20–60 min | Z2 (60–70% HRmax, RPE 3–4) | Aerobic base, mitochondrial density, fat oxidation, low cortisol | Everyone; foundational 80% of endurance volume | Can feel repetitive; pair with incline shifts or cadence cues |

### 3.3 Intra-Session Intensity Curves (The "Energy Shape" Model)

Exposing intensity shapes as intuitive curves allows users to match how they want a session to *feel* while preserving physiological soundness:

1. **Flat / Steady (Zone 2 Base):** `Prep (Z1) → Steady Main (Z2) → Cooldown (Z1)`. Lowest nervous-system cost; sustainable 4–6×/week.
2. **Low-to-High Ramp (Progressive Build):** `Z1 → Z2 → Z3 → brief Z4 peak → Z1 cooldown`.
   * *Physiology:* Gradually elevates core temperature, synovial fluid viscosity, and cardiac output before peak demand. Minimizes early-session breathlessness and orthopedic shock.
   * *Best for:* Morning sessions, deconditioned/higher-weight beginners, older adults (50+), and anyone who feels "stiff" starting out.
3. **Front-Loaded High-to-Low Taper ("Hard Start"):** `Thorough Prep (Z1–Z2) → High-Intensity / Strength-Power Block (Z4 or heavy RPE 7–8) → Steady Aerobic Taper (Z2) → Mobility (Z1)`.
   * *Physiology:* Places highest-skill, highest-CNS, or highest-force work while neuromuscular fatigue is zero (protecting technique and maximizing motor-unit recruitment), then uses Zone 2 steady work to clear metabolites and accumulate aerobic volume.
   * *Best for:* 30–60 min hybrid strength+cardio sessions and afternoon performance workouts.
4. **Wave / Interval Sawtooth:** `Prep → Alternating Peaks (Z3–Z4) & Valleys (Z1–Z2) → Cooldown`.
   * *Physiology:* Accumulates more total time at high cardiac output than continuous work allows, because recovery valleys restore phosphocreatine and ventilatory comfort.
5. **Hybrid Pyramid (`Low → Mid → High → Mid → Low`):** Combines safe gradual ramp-up with controlled down-regulation; ideal for 30-min standalone conditioning.

### 3.4 Schema-Ready Protocol & Intensity-Curve Data Model

Every protocol above compiles cleanly into a single composable tree (`SessionPlan → SessionBlock[] → IntervalSpec`):

```ts
export type IntensityCurvePreset =
  | 'steady_low'
  | 'low_to_high_ramp'
  | 'high_to_low_taper'
  | 'wave_intervals'
  | 'pyramid'
  | 'custom';

export interface IntensityTarget {
  zone: 1 | 2 | 3 | 4 | 5;
  rpeMin: number; // 1..10
  rpeMax: number;
  talkTestCue: string;
}

export interface SessionBlock {
  id: string;
  phase: 'warmup' | 'main' | 'finisher' | 'cooldown';
  format: 'steady' | 'interval' | 'emom' | 'amrap' | 'circuit' | 'straight_sets';
  durationSec?: number;
  rounds?: number;
  workSec?: number; // e.g., 20 for 20s bursts
  restSec?: number; // e.g., 40 or 60
  restBetweenRoundsSec?: number;
  intensityTarget: IntensityTarget;
  exercises: Array<{
    exerciseId: string;
    prescription: { type: 'reps' | 'time'; value: number; tempo?: string };
  }>;
}

export interface SessionPlan {
  id: string;
  title: string;
  totalDurationMin: number;
  curvePreset: IntensityCurvePreset;
  impactCap: 0 | 1 | 2 | 3;
  timeOfDayHint?: 'morning' | 'midday' | 'afternoon' | 'evening_low_arousal' | 'any';
  blocks: SessionBlock[];
}
```

---

## Pillar 4: Safety, Side Effects & Contraindications

### 4.1 Biomechanical & Physiological Risks for Higher-Weight / Deconditioned Beginners (107–110 kg Profile)

Designing safely for a ~107–110 kg user with low stamina and rapid breathlessness requires respecting exact mechanical and cardiopulmonary physics:

1. **Ground Reaction Forces (GRF) & Joint Overload:**
   * *Brisk Walking:* ~1.2–1.5× BW → **130–165 kg** per foot strike (generally well-tolerated, osteogenic).
   * *Jogging / Running:* ~2.5–3.0× BW → **270–330 kg** per foot strike (high risk of medial tibial stress syndrome, Achilles tendinopathy, plantar fasciitis, and patellofemoral pain in unconditioned 107–110 kg users).
   * *Jumping / Plyometrics (Jumping Jacks, Burpees, Box Jumps):* ~4.0–8.0× BW → **440–880 kg** per landing. **Hard Rule:** Automatically lock `impactTier >= 2` (and strictly ban `impactTier === 3`) until the user completes ≥8–12 weeks of progressive low-impact conditioning and passes a pain-free single-leg stability screen.
   * *Patellofemoral Joint Reaction Force:* Deep knee flexion (>90°) under bodyweight generates ~3–7× BW across the kneecap. **Mitigation:** Start with Chair Sit-to-Stands (limited to ~75–85° knee flexion), glute bridges, incline walking, and stationary cycling (seat height properly set to ~25–30° knee bend at bottom dead center).
2. **Rapid Breathlessness (Early Ventilatory Threshold & Dyspnea Spiral):**
   * In deconditioned individuals, **VT1 (first ventilatory threshold)** occurs at a very low absolute workload (sometimes just climbing 1 flight of stairs or walking at 5 km/h). Exceeding VT1 triggers steep CO2 accumulation, air hunger, perceived panic, and exercise avoidance.
   * **Mitigation:**
     * Anchor Weeks 1–4 strictly to **RPE 3–5** (conversational to slightly breathless; *never* gasping).
     * Use **micro-intervals with generous rest** (`1:2` or `1:3` work:rest, e.g., 20–30s brisk movement / 60–90s slow walk or seated recovery) so respiratory rate drops back to baseline before the next bout.
     * Include explicit **pursed-lip / extended-exhale breathing** (`inhale 3s, exhale 5s`) during rest intervals to accelerate heart-rate recovery and calm sympathetic arousal.
3. **Orthostatic Hypotension & Rapid Positional Transitions:**
   * Moving rapidly from supine/prone floor work (planks, bridges, burpees) to standing causes venous blood pooling in the lower extremities, transiently dropping cerebral perfusion (dizziness, lightheadedness, "seeing stars") — amplified in higher-weight users and anyone on blood-pressure medication.
   * **Mitigation:** Never alternate floor and standing exercises inside the same circuit. Group all standing movements together, then transition once (with a 15–20s seated/kneeling buffer) to floor work, or keep early sessions 100% standing/seated.
4. **Thermoregulation & Friction/Comfort:**
   * Higher body mass reduces surface-area-to-mass ratio, slowing heat dissipation and accelerating cardiovascular drift (HR creeping upward at the same pace). **Mitigation:** Cue hydration, cooler rooms/fans, and allow RPE/Talk Test to override pace targets on warm days.

### 4.2 Joint-Specific Contraindication & Substitution Matrix

| Sensitive Region | High-Risk Movements (Auto-Suppress) | Safe Substitutions (Auto-Swap) |
| :--- | :--- | :--- |
| **Knees (Anterior / OA)** | Deep jumping squats, forward lunges, stair running, deep narrow squats | Stationary bike (proper seat height), Box Squat (shallow-to-parallel), Glute Bridge, RDL, Reverse Step-Down (low) |
| **Ankles / Plantar Fascia** | Jump rope, running, plyo hops, high-rep calf jumps | Recumbent/upright bike, swimming, seated band work, rowing, cushioned incline walk |
| **Lumbar Spine (Low Back)** | Rounded-back deadlifts, sit-ups/crunches, burpees, heavy barbell back squats | Chest-supported row, Dead Bug, Bird-Dog, Pallof Press, Glute Bridge, Leg Press (lumbar glued to pad) |
| **Shoulders (Impingement)** | Upright rows, behind-the-neck presses, dips, high-rep kipping/overhead swings | Landmine/incline press, neutral-grip DB press, Band Face Pulls, Wall Slides, Scapular Push-Ups |
| **Wrists** | High-rep floor push-ups, burpees, front-rack barbell holds | Push-ups on hex dumbbells/parallettes (neutral wrist), forearm plank, machine/band presses |

### 4.3 Cardiovascular Red Flags & Absolute Stop Signals

Onboarding should include a concise **PAR-Q+ inspired safety screen** (chest pain during activity, dizziness/fainting, diagnosed cardiac condition, uncontrolled hypertension, or physician restriction → prompt medical clearance before starting vigorous exercise).

**Immediate Stop Signals (Always Accessible in-Session):**
* Chest pain, tightness, pressure, or pain radiating to jaw, neck, back, or left arm.
* Dizziness, lightheadedness, tunnel vision, or feeling faint (pre-syncope).
* Disproportionate or sudden severe shortness of breath that does not ease within 1–2 minutes of stopping.
* Irregular, racing, or fluttering heartbeat (palpitations).
* Sudden sharp, stabbing, or "popping" joint/muscle pain, or joint giving way.
* **Hypertension & Valsalva Rule:** Users with elevated blood pressure or age >50 should be explicitly cued to **exhale during exertion** and avoid prolonged breath-holding (Valsalva maneuver), which spikes systolic blood pressure acutely (>250–300 mmHg during heavy lifts).

### 4.4 DOMS vs. Acute Injury vs. Overtraining Diagnostic Matrix

| Indicator | Normal DOMS (Safe) | Acute / Tissue Injury (Stop & Modify) | Non-Functional Overreaching / Overtraining (Deload) |
| :--- | :--- | :--- | :--- |
| **Onset** | 12–24h post-session; peaks 24–72h | Immediate during movement or within minutes | Gradual over 1–3+ weeks |
| **Sensation** | Diffuse, dull muscular ache; symmetric | Sharp, localized, stabbing, pinching, or joint-line pain; asymmetric | Persistent heavy legs, apathy, nagging joint aches |
| **Response to Warm-Up** | Improves noticeably after 5–10 min light movement | Worsens or causes limping/guarding | Warm-up feels unusually hard; RPE +2 higher at normal loads |
| **Systemic Signs** | None | Swelling, bruising, loss of ROM | Resting HR +5–10 bpm above baseline, poor sleep, elevated irritability |
| **App Action** | Reassure user; offer light active recovery | Trigger joint-flag swap; advise rest/clinician if >72h | Trigger 5–7 day Deload Week (cut volume 40–50%, keep Zone 1–2) |

### 4.5 Age-Related Physiological Scaling

| Age Bracket | Key Physiological Shifts | Programming & Recovery Adjustments |
| :--- | :--- | :--- |
| **18–35** | Peak recovery, high tendon elasticity, fast hypertrophy response | Standard 48h muscle recovery; 5-min warm-up; can tolerate 2–3 HIIT sessions/wk |
| **36–49** | Gradual decline in tendon hydration & VO2max (~0.5–1%/yr if inactive); life stress rises | 6–8 min warm-up; emphasize thoracic/hip mobility; cap HIIT at 2×/wk; prioritize 2×/wk strength |
| **50–64** | Accelerated sarcopenia (~1–2%/yr muscle, ~3%/yr power loss) & slower collagen synthesis (tendons adapt **2–3× slower** than muscle) | **8–10 min warm-up**; slower load progression (+2.5–5% every 2–3 wks, not weekly); **48–72h recovery** between heavy lower-body days; add light controlled power (e.g., brisk sit-to-stand) for fast-twitch preservation |
| **65+** | Higher osteopenia/osteoporosis & fall risk; blunted thirst & slower HR recovery | **10–12 min warm-up**; mandatory **balance & single-leg stability** 2–3×/wk; prioritize osteogenic low-impact resistance + Zone 2; 2 full rest days/wk; never prescribe unassisted high-impact plyometrics |

---

## Pillar 5: Goal-to-Routine Mapping & Anti-Bloat UX Architecture

### 5.1 Minimal Onboarding Schema & Deterministic Decision Engine

Collect only **5 fast inputs** at signup (completable in <45 seconds), with smart defaults for everything else:

1. **Primary Goal:** `build_stamina_safely` | `get_in_shape` | `fit_and_healthy` | `build_strength_muscle` | `mobility_and_energy`
2. **Age** (years) & **Weight** (kg/lb)
3. **Current Stamina / Breathing Baseline (1-question proxy):**
   * *Level 1 (Low):* "I get out of breath after 1 flight of stairs or a 5-min brisk walk."
   * *Level 2 (Moderate):* "I can walk briskly for 20–30 min comfortably."
   * *Level 3 (Conditioned):* "I exercise regularly and handle vigorous workouts well."
4. **Preferred Daily Structure:** `5_min_snacks` (4–5×/day) | `10_min_short` | `30_min_standard` | `60_min_extended`
5. **Optional Quick Flags (1-tap chips):** Equipment (`None`, `Dumbbells/Bands`, `Gym`) + Joint sensitivity (`Knees`, `Back`, `Shoulders`, `None`).

#### Deterministic Safety & Scaling Rules (Engine Logic)

| Condition | Automatic Engine Adjustment |
| :--- | :--- |
| `weightKg >= 95` OR `staminaLevel === 1` | Set `impactCap = 1` (zero jumping/running), `startingRpeCap = 5`, enable `noRapidFloorToStand = true`, default curve = `low_to_high_ramp` or `steady_low` |
| `age >= 50` | Add `+3 min` warm-up, cap `hiitPerWeek <= 1`, set minimum `48–72h` gap between heavy lower-body days, add balance/mobility slot |
| `staminaLevel === 1` | Weeks 1–4 use `1:2` or `1:3` work:rest intervals + Talk Test cues; volume ramps ≤10–15% per week |
| `scheduleSlot === 'evening_late'` (<90m pre-bed) | Auto-cap session to Zone 1–2 / RPE ≤5 / Mobility to protect sleep |
| `equipment === 'BW'` | Restrict library to `equipmentTier === 'BW'`; swap pull patterns to towel/door/table rows or prone Y-T-W |

### 5.2 Concrete Starting Routines & 8-Week Progression Plans by Persona

#### Persona A: 107–110 kg Low-Stamina Endurance Stabilizer
* **Profile:** Age 38, 108 kg, `staminaLevel = 1` (breathless quickly), Goal: stabilize breathing, build stamina safely, protect knees/ankles.
* **Engine Defaults:** `impactCap = 1`, `startingRpeCap = 5`, `noRapidFloorToStand = true`, Curve = `low_to_high_ramp`, 5 days/week (3× structured 20–25 min + 2× easy 15-min walk/mobility + 2 rest days).
* **Week 1–2 Starting Plan (Stabilization Phase — RPE 3–5):**
  * **Mon / Wed / Fri (22 min — Low-to-High Ramp, 100% Standing/Seated):**
    1. *Warm-Up (4 min, Z1, RPE 2):* Gentle march in place, shoulder rolls, ankle rocks, 60s nasal breathing.
    2. *Cardio Stamina Block (10 min, Z2–low Z3, RPE 4–5):* **10 rounds of 20s brisk / 40s easy** (Stationary bike, incline walk, or low-impact step-touch + arm swings). Cue: "Can still speak a short sentence by the end of each 20s."
    3. *Joint-Safe Strength Circuit (6 min, 2 rounds, 30s work / 30s rest, RPE 4–5):* Chair Sit-to-Stand → Wall/Counter Push-Up → Standing Band Row (or Wall Angel).
    4. *Down-Regulation Cooldown (2 min, Z1):* Slow walk + 4 cycles of 3s inhale / 5s exhale.
  * **Tue / Sat (15 min Active Recovery):** Easy conversational walk (Zone 2, RPE 3) + 3 min calf/hip mobility.
  * **Thu / Sun:** Complete Rest.
* **Progression Gate (Weeks 3–8):**
  * *Weeks 3–4:* Extend cardio block to `30s brisk / 45s easy × 10` (12.5 min) + 3rd round of strength circuit (total ~28 min).
  * *Weeks 5–6:* Shift to `40s brisk / 40s easy` OR continuous 15-min Zone 2 + 20s bursts finisher (RPE 5–6). Progress Wall Push-Up → Counter Push-Up; Chair Squat → Box Squat.
  * *Weeks 7–8:* 30-min sessions (20 min continuous Zone 2 at RPE 4 + 10 min strength). Only unlock `impactTier = 2` if user reports 0/10 joint pain and can walk briskly 30 min comfortably.

#### Persona B: 5-Min × 4–5/Day Exercise-Snack Starter
* **Profile:** Age 34, 78 kg, desk worker, zero time for 60-min gym trips; wants energy, posture, and daily conditioning without sweating through work clothes.
* **Daily Distributed Schedule (Mon–Fri, 20–25 min total/day):**
  * **08:30 (Wake-Up Mobility & Lower Snack — 5 min, Z1–Z2):** 60s Cat-Cow & World's Greatest Stretch + 3 min alternating Bodyweight Squats (10 reps) & Glute Bridges (10 reps) + 60s breath reset.
  * **11:30 (Pre-Lunch Upper Push/Pull Snack — 5 min, Z2):** 4 min EMOM: Odd min = 8–10 Incline/Floor Push-Ups; Even min = 12 Band Rows or Pull-Aparts; 60s shoulder mobility.
  * **14:30 (Post-Lunch Glycemic Cardio Snack — 5 min, Z2–Z3):** 30s brisk stair climb or standing high-knee march / 30s easy walk × 5 (blunts afternoon energy crash).
  * **17:30 (End-of-Workday Core & Hinge Snack — 5 min, Z2):** 4 min alternating Hip Hinges / KB Swings (30s) & Dead Bugs or Plank (30s); 60s thoracic open-book.
  * **20:30 (Optional Evening Wind-Down — 5 min, Z1):** Hip 90/90 switches + box breathing (sleep-safe).
* **Weekend:** Sat = 20–30 min outdoor Zone 2 walk/hike; Sun = Rest.
* **Progression (Weeks 1–8):** Increase density within the 5-min window (add 2 reps/min or add light DB/band resistance) while keeping bout length locked at 5 min.

#### Persona C: 10-Min Short Routine Starter
* **Profile:** Age 42, 84 kg, time-crunched parent, 5 days/week, minimal equipment (pair of dumbbells).
* **Weekly Split:** Mon (Lower) · Tue (Upper Push/Pull) · Wed (Cardio 20/40 Bursts) · Thu (Full-Body Hinge/Core) · Fri (Conditioning Circuit) · Sat–Sun (Walk/Rest).
* **Template (10 min exact):** `1.5 min dynamic prep (Z1) → 7.5 min focused block (EMOM or 30s/15s 2-exercise superset, RPE 6–7) → 1 min nasal down-regulation`.

#### Persona D: 30-Min "Get in Shape" User
* **Profile:** Age 32, 82 kg, `staminaLevel = 2`, wants balanced fat loss, lean muscle, and aerobic fitness; 4 days/week + 1 active recovery.
* **Weekly Split (Upper / Lower + Hybrid Conditioning):**
  * **Mon (Upper Strength + Brief Finisher — Front-Loaded Taper):** 4m prep → 18m superset (DB Bench/Push-Up + One-Arm Row; Overhead Press + Band Pull-Apart; 3×10 @ RPE 7) → 5m Z2–Z3 finisher → 3m cooldown.
  * **Tue (Lower Strength + Core — Low-to-High Ramp):** 4m prep → 18m (Goblet Squat + DB RDL + Split Squat + Dead Bug) → 5m brisk incline walk → 3m mobility.
  * **Wed (Active Recovery):** 20–30m Zone 2 walk/cycle + mobility.
  * **Thu (Conditioning — Wave Intervals):** 5m prep → 20m Peripheral Heart Action Circuit (40s work / 20s rest, RPE 6–7) → 5m cooldown.
  * **Fri (Full-Body Balanced Strength — Front-Loaded):** 4m prep → 22m compound pairings → 4m stretch.
  * **Sat–Sun:** 1× 30m Zone 2 + 1× Rest.

#### Persona E: 60-Min "Fit & Healthy" / Longevity & Aesthetic Maintenance
* **Profile:** Age 45, 76 kg, `staminaLevel = 3`, gym access, wants strength, physique, VO2max longevity, and joint mobility; 4–5 days/week.
* **Weekly Split (Polarized Strength + Zone 2 + VO2max):**
  * **Mon (Upper Hypertrophy/Strength — 60 min):** 8m prep → 45m (Incline DB Press 4×8, Lat Pulldown 4×10, Seated Cable Row 3×12, Lateral Raise 3×15, Face Pulls 3×15, Pallof Press 3×12) → 7m mobility.
  * **Tue (Zone 2 Aerobic Base + Mobility — 50–60 min):** 45m continuous Zone 2 (bike/rower/incline walk, 65–70% HRmax) + 15m hip/thoracic mobility.
  * **Wed (Lower Strength — 60 min):** 10m prep → 42m (Trap-Bar Deadlift 4×6, Goblet/Back Squat 3×8, Reverse Lunge 3×10/leg, Calf Raise 3×15, Side Plank 3×40s) → 8m cooldown.
  * **Thu:** Rest / Easy Walk.
  * **Fri (Full-Body Aesthetic + Norwegian 4×4 Finisher — 60 min):** 8m prep → 25m upper/lower pump supersets → 20m modified 4×3 min Z4 intervals (bike/rower) → 7m cooldown.
  * **Sat–Sun:** Optional 45m Zone 2 outdoor activity + 1 full Rest Day.

#### Persona F: Specialized Archetypes (Summary Matrix)

| Archetype | Weekly Structure | Rep / Intensity Target | Key Age Scaling (50+ Adjustment) |
| :--- | :--- | :--- | :--- |
| **Max Strength** | 3–4×/wk (Upper/Lower or Full Body) | 3–5 sets × 3–6 reps @ RPE 7.5–8.5, 2–3 min rest | Use Trap-Bar/Machine variants; extend rest to 3 min; add 10-min warm-up |
| **Hypertrophy** | 4–5×/wk (Upper/Lower or PPL) | 10–16 sets/muscle/wk, 6–15 reps @ RPE 7–9 | Favor joint-friendly cables/DBs; cap volume at 10–14 sets/muscle/wk |
| **Endurance / VO2max** | 4–6×/wk (80% Zone 2, 20% Z4) + 2× Strength | Zone 2 (40–60 min) + 1× Norwegian 4×4 | Keep 2× strength non-negotiable for tendon & bone density |
| **Mobility & Joint Health** | Daily 10–20 min + 2–3× Full-Body Strength | Loaded end-range control + CARs + Zone 1–2 | Add daily single-leg balance & ankle dorsiflexion |

### 5.3 Anti-Bloat UX Architecture: 3-Tier Progressive Disclosure

The central UX challenge is exposing an elaborate, scientifically rigorous engine (splits, muscle maps, time-of-day slots, interval ratios, intensity curves, tempo, safety rules) without overwhelming a beginner who just wants to press Start.

#### Layer 1 — Effortless Default ("Zero-Config Start")
* **What the user sees:** Today's single workout card (or today's 4–5 micro-snack timeline pills), a clean 7-day strip showing icons (Strength / Cardio / Rest), a 1-sentence reason ("Low-impact ramp built for steady breathing"), and one primary **`Start Workout`** button.
* **In-Session Simplicity:** Full-screen 2-frame anatomical illustration with primary/secondary muscle highlights, large timer/rep counter, 1-line breathing/form cue, and a single **`Quick Adjust`** pill (`Easier` / `Swap for Joint` / `Shorter`).
* **Zero jargon:** Show "Steady Easy Pace (Can talk comfortably)" instead of "Zone 2 / 65% HRmax / LT1" unless the user taps the info badge.

#### Layer 2 — Guided Customization ("Shape Your Week" — Visual, Not Form-Heavy)
* Accessed via a single **`Customize Plan`** entry point:
  * **Weekly Calendar Board:** Drag-and-drop day chips (`Upper`, `Lower`, `Full Body`, `Cardio`, `Mobility`, `Rest`) and toggle `Time of Day` (`Morning`, `Midday`, `Evening`, or `Spread Across Day` for 5-min snacks).
  * **Intensity Curve Picker:** 5 visual sparkline cards (`Steady Low`, `Gentle Ramp`, `Hard Start → Easy Finish`, `20s Bursts`, `Balanced Pyramid`) — users pick a *shape*, not raw math.
  * **Duration Dial:** 4 preset chips (`5m snacks` / `10m` / `30m` / `60m`) that dynamically reflow blocks and warm-ups automatically.
  * **Live Muscle-Balance Mini-Map:** A small front/back body silhouette updates in real time as the user edits their week, softly highlighting any neglected or overloaded muscle group.

#### Layer 3 — Pro / Coach Studio ("Fine-Tune Engine" — Opt-In Drawer)
* Tucked behind an explicit **"Advanced Controls"** toggle per session or block:
  * Exact interval seconds (`workSec`, `restSec`, `rounds`), format switcher (`EMOM` / `AMRAP` / `Circuit` / `Straight Sets`), 4-digit tempo editor (`3-1-1-0`), explicit RPE / %HRmax targets, and custom exercise library search with biomechanical filters.

#### Smart, Non-Nagging Safety Guardrails (Contextual Nudges)
Rather than blocking the user with modal walls, the engine surfaces inline, dismissible 1-line advisory badges when a configuration conflicts with exercise science:
* *Late-night HIIT (>20:30 or <90 min pre-bed):* "High-intensity work this late can delay sleep. Switch to Steady Zone 2 or Mobility?" [1-tap switch]
* *Back-to-back heavy lower-body days:* "Legs worked hard yesterday — swap today to Upper or Active Recovery for better recovery?"
* *High-impact move added while `impactCap <= 1`:* "Jump squats put ~5× bodyweight on knees. Want the low-impact Box Squat instead?"
* *Post-session 1-tap feedback loop:* After each session, ask **1 quick question** (`How did your breathing & effort feel?` → `Too Easy` / `Just Right` / `Too Hard` + optional `Any joint discomfort?`). This single signal drives automatic weekly progression and auto-regression without requiring manual spreadsheet logging.

---

## Key Evidence & References Summary

* **Resistance Volume & Frequency:** Schoenfeld, B. J., Ogborn, D., & Krieger, J. W. (2016). *Effects of resistance training frequency on measures of muscle hypertrophy: A systematic review and meta-analysis.* Sports Medicine, 46(11), 1689–1697; Schoenfeld et al. (2017), *Dose-response relationship between weekly resistance training volume and increases in muscle mass*, Journal of Sports Sciences.
* **Global Physical Activity Guidelines:** World Health Organization (2020). *WHO Guidelines on Physical Activity and Sedentary Behaviour*; American College of Sports Medicine (ACSM) *Guidelines for Exercise Testing and Prescription* (11th ed.).
* **Exercise Snacks / Micro-Workouts:** Islam, H., Gibala, M. J., & Little, J. P. (2022). *Exercise Snacks: A Novel Strategy to Improve Cardiometabolic Health.* Exercise and Sport Sciences Reviews, 50(1), 31–37; Jenkins, E. M. et al. (2019). *Do stair climbing exercise "snacks" improve cardiorespiratory fitness?* Applied Physiology, Nutrition, and Metabolism.
* **Interval & Polarized Training:** Helgerud, J. et al. (2007). *Aerobic high-intensity intervals improve VO2max more than moderate training.* Medicine & Science in Sports & Exercise; Metcalfe, R. S. et al. (2012). *Towards the minimal amount of exercise for improving metabolic health (REHIT).* European Journal of Applied Physiology; Seiler, S. (2010). *What is best practice for training intensity and duration distribution in endurance athletes?* IJSPP; Tabata, I. et al. (1996). *Effects of moderate-intensity endurance and high-intensity intermittent training on anaerobic capacity and VO2max.* MSSE.
* **Circadian Rhythm & Evening Exercise Sleep Impact:** Stutz, J., Eiholzer, R., & Spengler, C. M. (2019). *Effects of evening exercise on sleep in healthy participants: A systematic review and meta-analysis.* Sports Medicine, 49(2), 269–287; Chtourou, H. & Souissi, N. (2012). *The effect of training at a specific time of day: A review.* JSCR.
* **Heart Rate Prediction & Aging:** Tanaka, H., Monahan, K. D., & Seals, D. R. (2001). *Age-predicted maximal heart rate revisited.* JACC, 37(1), 153–156; Fragala, M. S. et al. (2019). *Resistance Training for Older Adults: Position Statement from the NSCA.* JSCR.
* **Pre-Exercise Screening:** Warburton, D. E. R. et al. (2011–2024). *Physical Activity Readiness Questionnaire for Everyone (PAR-Q+).*
