# Workout Project — Phase 1 Independent Domain Research (Claude)

> **Scope:** Exercise science and product architecture across the five Phase 1 pillars in `docs/BRIEF.md`.
> **Method:** Synthesis of position stands (ACSM, WHO, ECSS, NSCA), meta-analyses and landmark trials, plus product/UX architecture reasoning. Citations are short-form (author, year, venue). Where the evidence is weak or mixed, this document says so. Effect sizes and thresholds are given as practical defaults for a consumer product, not clinical prescriptions.
> **Status:** Independent. No other research outputs were read.

---

## 0. Executive Summary — The 15 Decisions That Matter Most

1. **One normalized intensity scale drives everything.** Store intensity internally as a 5-zone model (Z1–Z5) with conversions to RPE (CR-10), %HRmax, %HRR, the talk test, and RIR/%1RM for resistance work. Show users only the talk test or RPE by default. HR is optional because many users have no wearable and beta-blockers make HR targets invalid.
2. **Sessions are made of blocks, blocks are made of intervals, and intervals carry an intensity target.** Tabata, EMOM, AMRAP, ramps, tapers, Zone 2, and snacks all fit one `Block → Segment[]` model with a parametric `IntensityCurve`. Presets are just saved parameter sets.
3. **Weekly volume beats perfect splits.** Hit every major muscle **at least 2×/week** with **≥10 hard sets/week** for hypertrophy, or 4–9 sets/week for general fitness. Full-body 2–3×/week is the right default for nearly all beginners. Split choice matters much less than total weekly volume and consistency (Schoenfeld 2016, 2017, 2019; Pelland 2024).
4. **Accumulated activity counts.** The 2018 US Physical Activity Guidelines dropped the "≥10-minute bout" rule. Exercise snacks (≤1–5 min, several times a day) improve fitness and glucose control in sedentary people (Jenkins 2019; Islam 2022; Stamatakis 2022, *Nat Med*). Snacks are a full program mode, not a gimmick.
5. **Time of day is a second-order variable.** Long-term adaptations are similar whatever the time of day (Grgic 2019). Consistency of timing helps habit formation more than clock time does. Two rules worth encoding: (a) strength/power performance peaks in the late afternoon or evening; (b) finish **vigorous** sessions **≥1–2 h before bed** (ideally ≥4 h for very hard sessions) to protect sleep onset (Stutz 2019; Leota 2025).
6. **Higher-weight beginners are limited by breathing and joints, not by muscle.** For a 107–110 kg deconditioned user: low/no impact, **upright or inclined positions** (supine and prone positions add breathlessness), talk-test intensity, short bouts with long recoveries, and progress duration → frequency → intensity in that order.
7. **Jumping is the main joint-load multiplier.** Walking puts roughly 1.0–1.5× bodyweight (BW) through the ground, running ~2.5–3×, and jump landings 4–7×+. At 110 kg, a jump landing can exceed 500 kg of force. Plyometrics should be **locked behind a capability gate** for high-BW or deconditioned users.
8. **Risk is front-loaded in sedentary people doing unaccustomed vigorous work.** The risk of an acute cardiac event during heavy exertion is many times higher in habitually sedentary people than in regular exercisers (Mittleman 1993, *NEJM*). The ACSM 2015 pre-participation algorithm (Riebe 2015) should gate vigorous presets.
9. **Tendons adapt more slowly than muscle and heart.** Stamina often improves in 2–4 weeks, but tendons and bone need months. Cap week-over-week load jumps. Novice runners who increase weekly distance by >30% have higher injury risk (Nielsen 2014). Older users need slower ramps.
10. **DOMS is not injury, and the app must teach the difference.** DOMS peaks at 24–72 h and is diffuse, symmetric, and eases with movement. Injury is sharp, localized, asymmetric, worse with load, may swell, and persists beyond 72 h. Dark urine plus extreme soreness is a **rhabdomyolysis red flag**.
11. **Feedback replaces settings.** A one-tap post-session check ("too easy / right / too hard" plus optional pain flag) should drive autoregulation. Most "configuration" should happen automatically.
12. **Progressive disclosure has four layers:** L0 "Just start" → L1 swap chips (duration, feel, equipment, focus) → L2 block editor → L3 expert parameters. Over 80% of users should never need L2.
13. **Every exercise needs a ladder, not just an entry.** Model regressions/progressions as a directed graph with a difficulty score and joint-load attributes, so the engine can automatically swap a jump squat for a box squat for a 110 kg user.
14. **Illustrations need ≥3 frames, a fixed camera convention, and a two-tier muscle highlight.** Primary muscles get a saturated fill and secondary muscles a light tint, never relying on hue alone (colorblind safety). Show **diverse body types**, including higher-weight and older bodies.
15. **Weight alone is not a risk score.** 110 kg means BMI ~36 at 175 cm but ~30 at 190 cm. Ask height (optional), a simple stamina baseline, and a short PAR-Q+-style screen. Never infer conditioning from weight alone.

---

## 1. Movement & Exercise Library

### 1.1 Taxonomy Axes (each exercise gets all of these)

| Axis | Values | Why it matters |
|---|---|---|
| **Movement pattern** | squat, hinge, lunge/single-leg, horizontal push, vertical push, horizontal pull, vertical pull, carry/loaded gait, anti-extension, anti-rotation, anti-lateral-flexion, rotation/flexion, locomotion (walk/run/cycle/row/swim), jump/plyo, mobility (joint-specific), balance | Balanced weekly programming. The engine guarantees pattern coverage. |
| **Modality category** | bodyweight, minimal equipment (bands, dumbbells, kettlebell, step, mat, doorway bar), gym (barbell, machines, cables), cardio machine, aquatic, mobility/flexibility | Equipment filtering |
| **Impact level** | 0 = none (seated/aquatic/cycling), 1 = low (walking, step-ups, standing strength), 2 = moderate (jogging, skipping-in-place, lateral shuffles), 3 = high (running fast, jumping, bounding), 4 = very high (depth jumps, sprint changes of direction) | Joint-safety gating for high-BW, older, and injured users |
| **Joint stress profile** | per-joint 0–3: knee (tibiofemoral / patellofemoral), ankle, hip, lumbar spine, shoulder, wrist, neck | Per-user joint flags ("knees bother me" → filter `knee_pf ≥ 2`) |
| **Body position** | standing, seated, supine, prone, quadruped, kneeling, side-lying, hanging, inverted | Breathlessness, orthostatic, and floor-transition gating |
| **Floor transition required** | boolean | Many 105+ kg and older users struggle getting up and down. Group floor work together or offer bed/bench versions. |
| **Laterality** | bilateral, unilateral, alternating | Timing (unilateral = 2× time), balance demand |
| **Skill/coordination demand** | 1–5 | Beginner filtering |
| **Cardio demand** | 1–5 (expected HR response) | Matching to intensity curves |
| **Dose type** | reps, time, distance, calories, breaths | Determines the segment `targetType` |
| **Difficulty score** | 1–10 continuous, calibrated per ladder | Progression/regression engine |
| **Contraindication tags** | `valsalva_risk`, `overhead`, `spinal_flexion_loaded`, `high_impact`, `head_below_heart`, `deep_knee_flexion`, `wrist_extension_loaded`, `prolonged_supine` | Rule-based safety filter |

### 1.2 Canonical Muscle Taxonomy (for structured metadata and the muscle map)

Use ~16 **display groups** for the UI and ~45 **anatomical muscles** for metadata. Each muscle maps to exactly one display group.

| Display group (UI) | Anatomical muscles (metadata IDs) |
|---|---|
| Chest | `pec_major_clavicular`, `pec_major_sternal`, `pec_minor` |
| Front shoulders | `deltoid_anterior` |
| Side shoulders | `deltoid_lateral` |
| Rear shoulders | `deltoid_posterior` |
| Upper back / traps | `trapezius_upper`, `trapezius_middle`, `trapezius_lower`, `rhomboids`, `levator_scapulae` |
| Lats | `latissimus_dorsi`, `teres_major` |
| Rotator cuff | `supraspinatus`, `infraspinatus`, `teres_minor`, `subscapularis` |
| Biceps / elbow flexors | `biceps_brachii`, `brachialis`, `brachioradialis` |
| Triceps | `triceps_long`, `triceps_lateral`, `triceps_medial` |
| Forearms / grip | `wrist_flexors`, `wrist_extensors` |
| Abs / core front | `rectus_abdominis`, `transversus_abdominis`, `obliques_external`, `obliques_internal` |
| Lower back | `erector_spinae`, `multifidus`, `quadratus_lumborum` |
| Glutes | `gluteus_maximus`, `gluteus_medius`, `gluteus_minimus` |
| Hip flexors / adductors | `iliopsoas`, `rectus_femoris`*, `adductor_magnus`, `adductor_longus_brevis`, `tensor_fasciae_latae` |
| Quadriceps | `vastus_lateralis`, `vastus_medialis`, `vastus_intermedius`, `rectus_femoris` |
| Hamstrings | `biceps_femoris`, `semitendinosus`, `semimembranosus` |
| Calves / shins | `gastrocnemius`, `soleus`, `tibialis_anterior` |
| Other | `serratus_anterior`, `diaphragm` (breathing drills) |

\*`rectus_femoris` is biarticular. Assign it to Quadriceps for display and tag `hip_flexor: true`.

**Involvement levels** (stored per exercise × muscle):
- `primary`: prime mover, the main training stimulus. It counts as **1.0 set** toward weekly volume.
- `secondary`: synergist with meaningful stimulus. It counts as **0.5 set** (the fractional-set counting used in Pelland et al. 2024's volume meta-regression).
- `stabilizer`: isometric or postural role. It counts as **0 sets** but is shown in the "also working" list.

### 1.3 Core Exercise Library — Representative Entries by Category

The tables below are the **seed library**: about 90 movements covering every pattern and modality. Muscle assignments follow consensus EMG and biomechanics literature (e.g., Contreras/Schoenfeld EMG comparisons; NSCA *Essentials*, 4th ed.). Where EMG findings conflict, the conventional coaching assignment is used.

#### 1.3.1 Bodyweight

| ID | Exercise | Pattern | Primary | Secondary | Stabilizers | Impact | Key joint stress |
|---|---|---|---|---|---|---|---|
| bw_squat | Bodyweight squat | squat | quads, glute max | adductor magnus, soleus | erectors, abs | 1 | knee 2, hip 1 |
| bw_box_squat | Box / chair squat (sit-to-stand) | squat | quads, glute max | adductors | erectors | 1 | knee 1 |
| bw_split_squat | Split squat | lunge | quads, glute max | adductors, glute med | abs, QL | 1 | knee 2 |
| bw_reverse_lunge | Reverse lunge | lunge | quads, glute max | hamstrings, adductors, glute med | core | 1 | knee 1–2 (kinder than forward lunge) |
| bw_step_up | Step-up (low step) | lunge | quads, glute max | glute med, calves | core | 1 | knee 1–2 |
| bw_glute_bridge | Glute bridge | hinge (hip ext) | glute max | hamstrings | erectors, abs | 0 | lumbar 0–1 (prolonged supine) |
| bw_hip_hinge | Good-morning drill (dowel) | hinge | hamstrings, glute max | erectors | core | 0 | lumbar 1 |
| bw_wall_pushup | Wall push-up | horizontal push | pecs, anterior delt | triceps | serratus, abs | 0 | wrist 1, shoulder 1 |
| bw_incline_pushup | Incline push-up (counter/bench) | horizontal push | pecs, anterior delt, triceps | — | serratus, abs, glutes | 0 | wrist 1 |
| bw_pushup | Push-up | horizontal push | pecs, anterior delt, triceps | — | serratus, abs, glutes | 0 | wrist 2, shoulder 1 |
| bw_pike_pushup | Pike push-up | vertical push | anterior delt, triceps | upper traps, pecs clavicular | serratus | 0 | shoulder 2, head below heart |
| bw_inverted_row | Inverted row (table/bar) | horizontal pull | lats, mid traps, rhomboids | biceps, posterior delt | core, glutes | 0 | shoulder 1 |
| bw_doorframe_row | Doorframe/towel row | horizontal pull | mid traps, rhomboids, lats | biceps | — | 0 | low |
| bw_pullup | Pull-up / chin-up | vertical pull | lats | biceps, brachialis, lower traps, teres major | core | 0 | shoulder 2, elbow 2 |
| bw_dip_bench | Bench dip | vertical push | triceps | anterior delt, pecs | — | 0 | **shoulder 3** (anterior capsule); avoid for most beginners |
| bw_plank | Front plank | anti-extension | rectus abdominis, TVA | obliques | glutes, quads, serratus | 0 | wrist/shoulder 1 |
| bw_incline_plank | Incline plank (hands on bench/wall) | anti-extension | rectus abdominis, TVA | obliques | serratus | 0 | low |
| bw_dead_bug | Dead bug | anti-extension | TVA, rectus abdominis | obliques, hip flexors | — | 0 | supine |
| bw_bird_dog | Bird dog | anti-rotation/ext | erectors, multifidus, glute max | posterior delt | abs | 0 | knee (kneeling) |
| bw_side_plank | Side plank (knees → feet) | anti-lateral-flex | obliques, QL | glute med | — | 0 | shoulder 1 |
| bw_calf_raise | Standing calf raise | ankle plantarflexion | gastrocnemius, soleus | — | — | 0 | ankle 1 |
| bw_wall_sit | Wall sit | squat (isometric) | quads | glute max | — | 0 | knee 2 (PF), **lowers BP** (Edwards 2023) |
| bw_superman | Prone superman | back extension | erectors, glute max | posterior delt, lower traps | — | 0 | prone (breathless for high BW) |
| bw_march | Standing march / high-knee walk | locomotion | hip flexors | calves, quads | core | 1 | low |
| bw_jumping_jack | Jumping jack | plyo/cardio | calves, glute med, deltoids | adductors | — | 3 | ankle/knee 2–3 |
| bw_step_jack | Step jack (no jump) | cardio | glute med, deltoids | calves | — | 1 | low |
| bw_burpee | Burpee | full-body/plyo | quads, pecs, glutes | triceps, delts, calves | core | 3 | wrist 2, knee 2, lumbar 1 |
| bw_jump_squat | Jump squat | plyo squat | quads, glute max, calves | adductors | core | 3–4 | knee/ankle 3 |
| bw_mountain_climber | Mountain climber | anti-ext + cardio | abs, hip flexors | anterior delt, quads | serratus | 2 | wrist 2 |

#### 1.3.2 Minimal Equipment (bands, dumbbells, kettlebell, step)

| ID | Exercise | Pattern | Primary | Secondary | Impact | Notes |
|---|---|---|---|---|---|---|
| db_goblet_squat | Goblet squat | squat | quads, glute max | adductors, upper back (isometric) | 1 | Best loaded squat for beginners. The counterweight improves depth and posture. |
| db_rdl | Dumbbell Romanian deadlift | hinge | hamstrings, glute max | erectors, adductor magnus, grip | 0 | Teach the hinge with a dowel first |
| kb_deadlift | Kettlebell deadlift (from block) | hinge | glute max, hamstrings, quads | erectors, traps (iso) | 0 | Raise it on a step for high-BW users with limited hip mobility |
| kb_swing | Kettlebell swing | hinge (ballistic) | glute max, hamstrings | erectors, core, delts (iso) | 1 | Low impact but high cardio. Only after a competent hinge. |
| db_split_squat | DB split squat | lunge | quads, glute max | adductors, glute med | 1 | |
| db_step_up | DB step-up | lunge | quads, glute max | glute med | 1 | Step height ≤ knee height. Lower for beginners. |
| db_bench_press | DB bench / floor press | horizontal push | pecs, triceps, anterior delt | — | 0 | Floor press limits shoulder ROM and is shoulder-friendly |
| db_ohp | DB overhead press (seated/standing) | vertical push | anterior + lateral delt, triceps | upper traps, serratus | 0 | Tag `overhead`. Use landmine or neutral grip if shoulder flag. |
| db_row | One-arm DB row (bench-supported) | horizontal pull | lats, mid traps, rhomboids | biceps, posterior delt | 0 | Bench support offloads the lumbar spine |
| band_row | Band seated/standing row | horizontal pull | mid traps, rhomboids, lats | biceps, rear delt | 0 | |
| band_pulldown | Band lat pulldown (anchored high) | vertical pull | lats | biceps, lower traps | 0 | |
| band_pull_apart | Band pull-apart | horizontal abduction | posterior delt, mid traps, rhomboids | infraspinatus | 0 | Shoulder health staple |
| band_face_pull | Band face pull | ext. rotation + pull | posterior delt, infraspinatus, teres minor | mid/lower traps | 0 | |
| band_pallof | Pallof press | anti-rotation | obliques, TVA | glute med | 0 | Excellent low-load core option for everyone |
| db_lateral_raise | DB lateral raise | shoulder abduction | lateral delt | upper traps, supraspinatus | 0 | |
| db_curl | DB curl | elbow flexion | biceps, brachialis | brachioradialis | 0 | |
| db_oh_tri_ext | Overhead triceps extension | elbow ext. | triceps (long head emphasis) | — | 0 | Long-length triceps training is favorable for hypertrophy (Maeo 2023) |
| db_farmer_carry | Farmer's carry | carry | grip, upper traps, core | glute med, QL | 1 | High value, low skill. Builds work capacity. |
| db_suitcase_carry | Suitcase carry (one side) | anti-lateral flex | obliques, QL | grip, glute med | 1 | |
| band_hip_abduction | Banded lateral walk / clamshell | hip abduction | glute med, glute min | TFL | 0–1 | Knee valgus control |
| db_hip_thrust | Hip thrust (DB on hips) | hinge | glute max | hamstrings, quads | 0 | Floor transition plus bench |
| step_aerobic | Step-ups/step-touch cardio | locomotion | quads, glutes, calves | — | 1 | Low-impact cardio staple |

#### 1.3.3 Gym (barbell, machines, cables)

| ID | Exercise | Pattern | Primary | Secondary | Joint/safety notes |
|---|---|---|---|---|---|
| bb_back_squat | Barbell back squat | squat | quads, glute max, adductor magnus | erectors, soleus | `valsalva_risk` (braced heavy), knee 2, lumbar 2 |
| bb_front_squat | Front squat | squat | quads | glute max, upper back | more upright torso, lower lumbar stress |
| bb_deadlift | Conventional deadlift | hinge | glute max, hamstrings, erectors, quads | traps, lats, grip | lumbar 2–3, `valsalva_risk` |
| trap_bar_dl | Trap/hex-bar deadlift | hinge/squat hybrid | quads, glute max | hamstrings, erectors, traps | Lower lumbar shear than conventional. **Preferred** gym hinge for beginners and higher-BW users. |
| bb_rdl | Barbell RDL | hinge | hamstrings, glute max | erectors | |
| bb_hip_thrust | Barbell hip thrust | hinge | glute max | hamstrings | |
| leg_press | Leg press (45°/horizontal) | squat | quads, glute max | adductors | Low skill, back supported. **Great for high-BW users.** Avoid deep ROM with posterior pelvic tilt (lumbar flexion). |
| leg_ext | Leg extension | knee ext. | quads (rectus femoris emphasis) | — | Knee PF 2. Use a partial ROM if PF pain. |
| leg_curl | Seated/lying leg curl | knee flexion | hamstrings | gastrocnemius | Seated > lying for hypertrophy (Maeo 2021, long-length) |
| hip_abd_machine | Hip abduction machine | hip abd. | glute med/min | TFL | |
| calf_raise_machine | Standing/seated calf raise | plantarflexion | gastrocnemius (standing) / soleus (seated) | — | |
| bb_bench | Barbell bench press | horizontal push | pecs, triceps, anterior delt | — | Needs a spotter or safety pins. `valsalva_risk`. |
| machine_chest_press | Machine chest press | horizontal push | pecs, triceps, anterior delt | — | Beginner and high-BW friendly. Seated and supported. |
| incline_db_press | Incline DB press | horizontal/vertical | pec clavicular, anterior delt | triceps | |
| cable_fly | Cable/pec-deck fly | horizontal adduction | pecs | anterior delt | |
| bb_ohp | Barbell overhead press | vertical push | anterior/lateral delt, triceps | upper traps, serratus, core | `overhead`, lumbar extension risk |
| lat_pulldown | Lat pulldown | vertical pull | lats | biceps, lower/mid traps, teres major | Pre-pull-up staple |
| assisted_pullup | Assisted pull-up machine | vertical pull | lats | biceps | Weight-capacity check for high-BW users (some machines cap ~135–150 kg) |
| seated_cable_row | Seated cable row | horizontal pull | lats, mid traps, rhomboids | biceps, posterior delt | |
| chest_supported_row | Chest-supported T-bar/machine row | horizontal pull | mid traps, rhomboids, lats | rear delt, biceps | Zero lumbar load |
| cable_face_pull | Face pull | ext. rotation + pull | rear delt, infraspinatus | mid/lower traps | |
| cable_crunch | Cable crunch | spinal flexion | rectus abdominis | obliques | `spinal_flexion_loaded` |
| back_ext_45 | 45° back extension | hinge | erectors, glute max, hamstrings | — | |
| cable_tri_pushdown | Triceps pushdown | elbow ext. | triceps | — | |

#### 1.3.4 Low-Impact / Joint-Safe (priority set for high-BW, older, arthritic, or returning users)

| ID | Exercise | Mode | Why it is joint-safe | Primary target |
|---|---|---|---|---|
| walk_flat | Brisk walking (flat) | cardio | ~1.0–1.5× BW ground reaction force (GRF) | cardio, calves, glutes |
| walk_incline | Incline treadmill walk (3–10%) | cardio | Raises HR without impact. Moderate incline **reduces** knee joint load versus faster level walking at the same metabolic cost. | cardio, glutes, calves |
| recumbent_bike | Recumbent bike | cardio | Seated with back support, no impact, low balance demand. Ideal entry for 110 kg users. | cardio, quads |
| upright_bike | Upright/stationary bike | cardio | No impact. Set saddle height so the knee has 25–35° flexion at bottom dead center. | cardio, quads, glutes |
| elliptical | Elliptical | cardio | Feet never leave the pedals, so GRF is ~1× BW | cardio, full-body |
| rower | Rowing ergometer | cardio | No impact, but hinge skill and lumbar flexion risk. Teach legs-body-arms. | cardio, legs, back |
| aqua_walk | Water walking / aqua jogging | cardio | Buoyancy offloads ~50% BW at waist depth and ~75% at chest depth | cardio |
| swim | Swimming | cardio | No impact. Shoulder load. Skill dependent. | cardio, lats, shoulders |
| arm_ergometer | Arm ergometer (UBE) | cardio | For lower-limb injury | cardio, shoulders |
| seated_march | Seated march / seated boxing | cardio | Chair-based. For very deconditioned or balance-impaired users. | cardio, hip flexors |
| chair_sit_to_stand | Sit-to-stand | strength | Functional, scalable by chair height | quads, glutes |
| standing_hip_ext | Standing hip extension (counter support) | strength | No floor transition | glutes |
| wall_slide | Wall slides | mobility/strength | Shoulder-friendly | serratus, lower traps |
| isometric_wall_sit | Partial-depth wall sit | strength | Isometric, BP-lowering (Edwards 2023, *BJSM*) | quads |
| tai_chi | Tai chi / qigong flows | balance/mobility | Falls reduction in older adults (Sherrington 2019 Cochrane) | balance |

#### 1.3.5 Cardio / Conditioning

| ID | Exercise | Impact | Best for | Intensity range |
|---|---|---|---|---|
| jog | Jogging | 2–3 | General fitness | Z2–Z4 |
| run_interval | Running intervals | 3 | Fit users | Z4–Z5 |
| stair_climb | Stair climbing (up only, walk down) | 1 | **Exercise snacks.** Fast HR rise, low skill. | Z3–Z5 |
| shadow_box | Shadow boxing | 1 | Home cardio, low impact | Z2–Z4 |
| jump_rope | Jump rope | 3 | Fit users, calves/ankles | Z3–Z5 |
| sled_push | Sled push | 1 | High intensity without impact or eccentric load, so little DOMS. **Excellent for higher-BW users who are ready for intensity.** | Z3–Z5 |
| air_bike | Assault/air bike | 0 | SIT/HIIT with zero impact | Z4–Z5 |
| row_interval | Rowing intervals | 0 | HIIT | Z3–Z5 |
| battle_ropes | Battle ropes | 0–1 | Upper-body HIIT | Z3–Z5 |
| kb_swing_cond | KB swings for conditioning | 1 | EMOM/AMRAP | Z3–Z5 |

#### 1.3.6 Mobility / Flexibility

| ID | Drill | Target region | Type | Position options |
|---|---|---|---|---|
| mob_cat_cow | Cat–cow | thoracic/lumbar spine | dynamic | quadruped, or **seated** version |
| mob_thoracic_open_book | Open book | thoracic rotation | dynamic | side-lying / seated |
| mob_hip_90_90 | 90/90 hip switch | hip IR/ER | dynamic | floor (offer seated chair version) |
| mob_world_greatest | World's greatest stretch | hips, T-spine, hamstrings | dynamic | lunge |
| mob_hip_flexor | Half-kneeling hip flexor stretch | iliopsoas, rectus femoris | static | kneeling (pad) or standing split stance |
| mob_hamstring | Hamstring stretch (elevated heel) | hamstrings | static | standing / supine with strap |
| mob_calf_wall | Wall calf stretch (straight & bent knee) | gastrocnemius / soleus | static | standing |
| mob_ankle_knee_to_wall | Knee-to-wall ankle mobilization | ankle dorsiflexion | dynamic | half-kneeling / standing |
| mob_doorway_pec | Doorway pec stretch | pecs, anterior delt | static | standing |
| mob_shoulder_cars | Shoulder CARs (controlled articular rotations) | shoulder | dynamic | standing |
| mob_neck | Neck rotations / chin tucks | cervical | dynamic | seated |
| mob_childs_pose | Child's pose | lats, lumbar | static | kneeling (`head_below_heart`) |
| breath_box | Box / diaphragmatic breathing | diaphragm, parasympathetic | breathing | seated/supported |
| breath_pursed_lip | Pursed-lip breathing | dyspnea recovery | breathing | any. **Teach this on day 1 to breathless users.** |

**Stretching evidence for defaults:**
- Static stretching of ≤60 s per muscle in a warm-up has trivial effects on performance (Behm 2016, *APNM*). Dynamic warm-ups are preferred before strength or power work.
- Flexibility gains need roughly **≥5 min/week of static stretching per muscle group**, spread over **≥5 days/week** (Thomas 2018 review). ACSM recommends 2–3 days/week minimum and daily for best results, holding 10–30 s (30–60 s for older adults), 2–4 repetitions.
- Full-ROM resistance training improves flexibility about as much as stretching does (Afonso 2021, *Sports Med*). Mobility time can therefore be modest for users already lifting through full ROM.

### 1.4 Regression / Progression Ladders (graph model)

Each ladder is an ordered chain with a difficulty score (1–10) and the **gate criterion** to move up. The engine moves a user up when they hit the gate on 2 consecutive sessions at RPE ≤ 7. It moves them down when they report pain, cannot complete the minimum reps with good form, or report RPE ≥ 9 on a "moderate" prescription.

| Ladder | Rungs (difficulty) | Gate to advance |
|---|---|---|
| **Squat** | Sit-to-stand from high chair (1) → standard chair (2) → box squat to low box (3) → bodyweight squat (4) → goblet squat (5) → tempo goblet 3-1-1 (6) → split squat (6) → rear-foot-elevated split squat (7) → front/back squat (8) → jump squat (9, **impact gate**) | 3×12–15 @ RPE ≤7, pain-free |
| **Hinge** | Standing hip-hinge wall touch (1) → dowel hip hinge (2) → glute bridge (2) → KB deadlift from block (3) → DB RDL (4) → hip thrust (5) → single-leg RDL supported (6) → trap-bar DL (7) → conventional DL (8) → KB swing (6, ballistic skill gate) | Neutral spine maintained across 3×10 |
| **Lunge / single-leg** | Supported split-squat iso hold (1) → supported split squat (2) → step-up 15 cm (3) → step-up 30 cm (4) → reverse lunge (5) → walking lunge (6) → Bulgarian split squat (7) → lateral lunge (6) → jumping lunge (9, impact gate) | |
| **Horizontal push** | Wall push-up (1) → counter-height incline (2) → bench-height incline (3) → knee push-up (4)* → full push-up (5) → tempo push-up (6) → feet-elevated (7) → deficit/weighted (8) → plyo push-up (9) | 3×12 at the rung with full ROM |
| **Vertical push** | Wall slides (1) → seated band press (2) → seated DB press (3) → half-kneeling landmine press (4) → standing DB press (5) → pike push-up (6) → elevated pike (7) → handstand push-up wall (9) | Shoulder flexion ≥170° pain-free before overhead load |
| **Horizontal pull** | Band row (1) → doorframe row (2) → chest-supported DB row (3) → bench-supported 1-arm row (4) → inverted row high bar (5) → inverted row low bar (6) → feet-elevated inverted row (7) → weighted (8) | |
| **Vertical pull** | Band pulldown (1) → lat pulldown (2) → scapular pull-up / dead hang (3) → eccentric pull-up 3–5 s (4) → band-assisted pull-up (5) → pull-up (7) → weighted (8) | Body-weight-relative. High-BW users may stay on pulldown long-term, which is fine. |
| **Anti-extension core** | Wall plank (1) → incline plank on bench (2) → dead bug arms only (2) → dead bug full (3) → knee plank (3) → front plank (4) → plank with shoulder taps (5) → ab wheel from knees (7) → body saw (8) | 3×30 s @ good position |
| **Anti-rotation / lateral** | Seated Pallof (1) → standing Pallof (2) → suitcase hold (3) → suitcase carry (4) → knee side plank (3) → side plank (5) → side plank with leg lift (7) | |
| **Cardio (high-BW)** | Seated march (1) → recumbent bike Z1–2 (2) → flat walk (2) → water walk (2) → incline walk (3) → elliptical (3) → walk–jog intervals (5, **impact gate**) → continuous jog (6) → running intervals (8) | See §4.4 impact gate |
| **Plyometric** | Calf raises (1) → pogo marches (2) → low-amplitude pogos (4) → box step-down landing drill (4) → squat jump to box (5, lowers landing force) → countermovement jump (6) → broad jump (7) → depth jump (9) | Single-leg calf raise ×20 and single-leg squat to chair ×10 each side before any jumps |

\*Note on knee push-ups: incline push-ups scale load more linearly and maintain the full-body plank pattern. Knee push-ups load roughly 49–53% BW versus ~64% for a full push-up (Ebben 2011). Both are valid rungs.

**Schema-ready ladder representation:**
```ts
type ExerciseEdge = {
  from: ExerciseId;
  to: ExerciseId;
  relation: 'progression' | 'regression' | 'lateral_swap'; // lateral = same difficulty, different equipment/joint profile
  difficultyDelta: number;          // e.g. +1
  gate?: {                          // criteria to traverse a progression edge
    minSets: number; minReps?: number; minSeconds?: number;
    maxRpe: number;                 // e.g. 7
    consecutiveSessions: number;    // e.g. 2
    requiresPainFree: boolean;
    capabilityFlags?: CapabilityFlag[]; // e.g. 'impact_cleared', 'overhead_cleared'
  };
};
```

### 1.5 Per-Exercise Instruction Content Spec

Every exercise record must include:

| Field | Spec | Example (Goblet squat) |
|---|---|---|
| `setup` | 2–4 bullet cues | Feet shoulder-width, toes out 10–30°. Hold the DB vertically at the chest, elbows down. |
| `execution` | 3–6 numbered steps, ≤12 words each | 1. Brace: breathe into the belly. 2. Sit down between your heels. 3. Knees track over your 2nd–3rd toes. 4. Keep the chest tall and the weight on your mid-foot. 5. Descend to the depth you can control. 6. Drive the floor away to stand. |
| `breathing` | Pattern + cue | Inhale and brace before descending. Exhale through pursed lips as you pass the hardest point on the way up. **No breath-holding for users with an HTN flag.** |
| `tempo` | 4-digit notation (ecc-pause-con-pause) + plain language | `3-1-1-0` = "3 s down, 1 s pause, up in 1 s" |
| `common_mistakes` | 3–5, each paired with a fix | Knees cave in → "Push the knees out toward the pinky toes". Heels lift → "Widen the stance or put plates under the heels". Back rounds at the bottom → "Stop just above the depth where it rounds". |
| `feel_it_here` | Plain-language muscle cue tied to the primary muscles | "Front of thighs and glutes" |
| `stop_if` | Exercise-specific red flags | Sharp knee pain, pain in front of the knee that stays after the set |
| `regressions` / `progressions` | Ladder edges | Box squat ← → tempo goblet / split squat |
| `joint_friendly_variant` | Explicit swap | Box squat to a high box; leg press |
| `dose_defaults` | By goal | Strength 3–5×4–6; hypertrophy 3×8–15; endurance 2×15–20 |
| `media` | See §1.6 | |
| `accessibility` | Seated / supported / no-floor variant IDs | Chair sit-to-stand |

**Universal breathing defaults:**
- **Strength (submaximal):** exhale on the concentric (exertion) phase, inhale on the eccentric. Never hold the breath beyond 1–2 s for users with hypertension, cardiovascular, or ocular (glaucoma, retinopathy) flags. The Valsalva maneuver raises systolic BP acutely and markedly during heavy lifts (MacDougall 1985 measured intra-arterial pressures above 300 mmHg in heavy leg press). The brief bracing breath used by healthy trained lifters is acceptable for them.
- **Cardio:** pace by the talk test. Use rhythmic breathing (e.g., 3:2 or 2:2 steps per breath) only as an optional tip.
- **Mobility:** slow nasal breathing and long exhales (4–6 s), which promote parasympathetic down-regulation.
- **Recovery between intervals for breathless users:** pursed-lip breathing (inhale through the nose for 2 counts, exhale through pursed lips for 4). This is evidence-based for dyspnea management in COPD and a useful coping tool for deconditioned users.

### 1.6 Illustration & Visual Diagram Requirements

**Frame set (minimum per exercise):**

| Frame | Content | Required? |
|---|---|---|
| F0 Setup | Starting position, equipment placement | Yes |
| F1 Start | Position at rep start (e.g., standing tall) | Yes |
| F2 Mid / critical point | Hardest or most error-prone position (bottom of squat, mid-hinge) with alignment guide lines | Yes |
| F3 End | End of the concentric phase | Yes (may equal F1 for cyclic moves) |
| F4 Common mistake | Same pose as F2 with the error, marked ✕ | Yes for ladder rungs ≥3 |
| Loop | 2–4 s looping animation (Lottie/Rive/MP4) or 3D | Recommended |

**Camera angle conventions** (fixed per pattern so users learn to read them):

| Pattern | Primary view | Secondary view | Why |
|---|---|---|---|
| Squat / lunge / hinge | **Sagittal (side), 90°** | Frontal 0° (to show knee tracking / valgus) | Torso angle, depth, and spine position are sagittal. Knee valgus is frontal. |
| Push-up / plank / row | Sagittal | 3/4 overhead | Body line, elbow angle (~45° flare) |
| Overhead press / pulldown | Frontal | Sagittal (lumbar arch check) | Bar path, symmetry |
| Lateral raise / abduction | Frontal | — | Plane of motion |
| Rotation / anti-rotation | 3/4 front-elevated (~30° above, 45° yaw) | Top-down | Shows the rotation axis |
| Carries / gait | 3/4 front | Frontal | Posture and lateral lean |
| Mobility | View that best shows the joint angle | — | |

**Visual overlays:**
- **Motion arrows:** a single color (e.g., neutral dark grey/brand accent) showing the direction of the concentric phase. Use a dashed arrow for the eccentric phase.
- **Alignment guides:** dotted lines for knee-over-toe tracking, neutral spine line, or bar path. Use a green ✓ / red ✕ pairing **with icons, not color alone**.
- **Contact points:** small dots for where pressure should be felt (mid-foot, heels).
- **Breathing glyph:** a small "inhale ↓ / exhale ↑" icon at the matching phase of the loop.

**Muscle-highlight color coding** (accessible):

| Level | Fill | Opacity | Additional encoding (non-color) |
|---|---|---|---|
| Primary | Saturated warm (e.g., `#E5484D` red-orange) | 100% | Solid fill plus bold outline |
| Secondary | Same hue, light tint (e.g., `#F4A3A6`) | ~45% | Diagonal hatch pattern |
| Stabilizer | Neutral outline only | — | Dotted outline (optional, L2 detail) |
| Not involved | Neutral base body (`#D9D9DE` light / `#3A3A40` dark) | — | — |

- Hue is not the only cue. Pattern and outline distinguish primary from secondary for deuteranopia/protanopia. Validate with a colorblind simulator.
- **Dual muscle-map views:** a front and a back body silhouette shown side by side, always in the same orientation. Highlight a muscle on whichever side shows it.
- **Interactive linkage:** tapping a muscle in the list highlights it on the map, and vice versa.
- **Representation:** maintain at least 3 body types (lean, average, **higher-weight**), 2+ age presentations, and multiple skin tones and genders. Users who see bodies like their own adhere better and pick up form more accurately, especially in higher-weight and older populations where depth and ROM really do look different.
- **Higher-weight form adaptations must be illustrated explicitly**, not just described: wider stance squats, a hip-width-plus stance on hinges, an incline instead of floor push-ups, and abdomen clearance positions.
- **Accuracy QA:** an exercise-science reviewer signs off on each illustration. Check joint angles against the form spec (e.g., squat F2 shank and torso roughly parallel; hip hinge with shin near-vertical in an RDL).

**Asset pipeline recommendation:** use a rigged 3D model with pose keyframes and export frames and loops from the same rig. This keeps angles consistent across ~300+ exercises and lets one rig be re-skinned for different body types. The muscle map should be a separate SVG with one path per `muscle_id`, so highlighting is data-driven:
```ts
type ExerciseMedia = {
  frames: { key: 'setup'|'start'|'mid'|'end'|'mistake'; view: 'sagittal'|'frontal'|'three_quarter'|'top'; url: string; overlays: Overlay[] }[];
  loopUrl?: string;              // lottie/mp4
  bodyTypeVariants: ('lean'|'average'|'higher_weight'|'older')[];
  muscleMap: { muscleId: MuscleId; level: 'primary'|'secondary'|'stabilizer' }[]; // drives SVG
};
```

---

## 2. Weekly Calendar, Splits, Rest Days & Time-of-Day Science

### 2.1 Baseline Public-Health Targets (anchor for every plan)

| Source | Aerobic | Strength | Other |
|---|---|---|---|
| WHO 2020 (Bull et al., *BJSM*) | 150–300 min/wk moderate **or** 75–150 min/wk vigorous (or a combination). Extra benefit beyond 300/150. | ≥2 days/wk, all major muscle groups, moderate+ intensity | Adults 65+: multicomponent balance + strength ≥3 days/wk. Reduce sedentary time. "Every move counts." |
| US PAG 2018 (PAGAC) | Same. **Bouts of any length count** (the 10-min minimum was removed). | ≥2 days/wk | |
| ACSM (Garber 2011 position stand; *Guidelines* 11th ed.) | Moderate ≥30 min × 5 d or vigorous ≥20 min × 3 d | 2–3 d/wk, 8–12 reps (older: 10–15) | Flexibility ≥2–3 d/wk, neuromotor 2–3 d/wk |
| ACSM weight management (Donnelly 2009) | 150–250 min/wk gives modest weight loss. **>250 min/wk** gives clinically significant loss and helps prevent regain. | Resistance training preserves fat-free mass during loss | |

### 2.2 Training Frequency per Muscle Group

| Goal | Frequency per muscle | Weekly hard sets per muscle | Evidence |
|---|---|---|---|
| General health / beginner | 2×/wk (full-body) | 4–9 | Even 1 set × 2/wk yields strength gains in untrained people. Minimal-dose literature: Androulakis-Korakakis 2020. |
| Hypertrophy | **2–3×/wk** | **10–20** (diminishing returns beyond ~20; individual response varies) | Schoenfeld 2016 (2× > 1×); Schoenfeld 2017 dose–response; Pelland 2024 meta-regression (volume has the strongest effect; frequency has a small effect when volume is equated) |
| Max strength | 2–3×/wk per lift | 6–15 heavy sets | Grgic 2018 (frequency benefit for strength mostly mediated by volume and practice) |
| Muscular endurance | 2–4×/wk | 6–15 sets of 15–25+ reps | |
| Older adults (sarcopenia) | 2–3×/wk | 6–12 | Fragala 2019 NSCA position statement |
| Maintenance (detraining protection) | 1–2×/wk | ~⅓ of the build volume can maintain size and strength for months if intensity is kept | Bickel 2011; Spiering 2021 |

**Volume–frequency rule for the engine:** split weekly target sets into sessions so that **no muscle gets more than ~8–10 hard sets in one session**. Per-session returns diminish beyond that (Pelland 2024 suggests roughly 6–10 per session). Hard sets for hypertrophy should end at **0–3 RIR**. Proximity to failure matters, but training to absolute failure is not required (Refalo 2023 *Sports Med*; Robinson 2024).

**Load range:** hypertrophy is similar from ~30% to ~85% of 1RM *when sets go near failure* (Schoenfeld 2017 *JSCR* meta; Lopez 2021). Strength benefits from heavier loads (>80% 1RM, Schoenfeld 2017). Practical defaults: 6–15 reps for most; 12–20 for beginners, high-BW users, and older users (lower joint stress, easier technique); 3–6 for strength focus.

### 2.3 Split Options

| Split | Days/wk | Per-muscle frequency | Best for | Calendar pattern (M–Su) |
|---|---|---|---|---|
| **Full-body A/B** | 2–3 | 2–3× | **Default for beginners**, high-BW, older, time-poor users | 3 d: M·W·F (or Tu·Th·Sa). 2 d: M·Th. |
| Full-body + cardio | 3 + 2 | 3× | Get-in-shape | M FB, Tu cardio, W FB, Th cardio/mobility, F FB, Sa active walk, Su rest |
| Upper/Lower | 4 | 2× | Intermediate, 45–60 min | M U, Tu L, W rest/Z2, Th U, F L, Sa Z2/HIIT, Su rest |
| Push/Pull/Legs | 3 or 6 | 1× (3 d) / 2× (6 d) | Advanced hypertrophy, 60+ min | PPL×2 with Su rest. **Avoid 3-day PPL** because 1× frequency is sub-optimal. |
| Upper/Lower/Full | 3 | ~1.5–2× | Intermediate with 3 days | M U, W L, F FB |
| "Bro split" (1 muscle/day) | 5 | 1× | **Not recommended as a default.** Allow it only as an L3 custom option. | |
| Snack-based | 7 (distributed) | variable | Micro-session users | See §2.7 |
| Concurrent hybrid | 4–6 | 2× | Fit & healthy, endurance + strength | Strength and hard cardio on different days, or ≥6 h apart |

**Concurrent training (strength + cardio):** the "interference effect" is small. Schumann 2022 (*Sports Med* meta) found no interference with hypertrophy or maximal strength, but a possible reduction in explosive strength, especially when both are done in the same session. Running interferes more than cycling (Wilson 2012). Engine rules:
1. If strength is the priority, put strength first in a combined session, or separate the two by ≥6 h.
2. Avoid hard lower-body HIIT the day **before** a heavy leg day.
3. Zone 2 is compatible almost anywhere and can follow strength sessions.

### 2.4 Rest & Active Recovery Placement

| Principle | Rule for engine |
|---|---|
| Same-muscle recovery | ≥48 h between **hard** sessions for the same muscle group (≥72 h after very high volume or eccentric-heavy work, and for older users after hard sessions) |
| Hard/easy alternation | Never schedule more than 2 consecutive hard days (HIIT, heavy lower-body) for beginners, or more than 3 for trained users. Follow a hard day with an easy or active-recovery day. |
| Full rest days | ≥1/wk for everyone. ≥2/wk for beginners in weeks 1–4, and for 65+ users starting out. |
| Active recovery content | 20–40 min Z1–Z2 walk/cycle/swim plus 10 min mobility. Light activity speeds subjective recovery and does not impair it (Dupuy 2018 *Front Physiol* meta: active recovery and massage best for reducing DOMS and fatigue). |
| Weekend users | Fine. "Weekend warrior" patterns (1–2 days reaching the guideline volume) carry similar mortality benefit to regular patterns (O'Donovan 2017 *JAMA IM*; Khurshid 2023 *JAMA*). Increase only gradually because injury risk is higher with concentrated loads. |
| HIIT frequency | 1–3 sessions/wk maximum. Beginners: 1/wk after weeks 3–4. Separate HIIT sessions by ≥48 h. |
| Deload | Every 4–8 weeks for intermediate+ users (reduce volume 30–50%, keep intensity). Beginners rarely need scheduled deloads; trigger them by readiness signals instead (Bell 2023 deload Delphi consensus). |

**Fatigue management signals** (in-app readiness check: optional, 3 taps, under 10 s):
- Sleep last night: poor / ok / good
- Soreness: none / some / a lot (+ body-map tap)
- Energy/motivation: low / ok / high
- Optional: morning resting HR or HRV from a wearable. Flag a resting HR rise of ≥7 bpm above the 7-day baseline, or HRV ≥1 SD below the rolling baseline, as a "go easy" suggestion. Evidence for HRV-guided training is moderate: it shows similar or slightly better outcomes with fewer non-responders (Düking 2021; Granero-Gallegos 2020 meta).

Rule: if 2 or more signals are low, the session drops one intensity zone or switches to the "Recovery" preset. The user can override.

**Session load tracking:** session-RPE (Foster 2001) gives `load = sRPE (CR-10) × duration (min)`. Track weekly load and limit increases to ≤10–15% week-over-week for beginners and ≤20% for trained users. Acute:chronic workload ratios (ACWR) have significant methodological criticisms (Impellizzeri 2020). Use ACWR only as a soft internal signal, never as a user-facing hard rule.

### 2.5 Time-of-Day Science

| Question | Evidence summary | Product rule |
|---|---|---|
| When is performance best? | Strength, power, and anaerobic performance are ~3–10% higher in the late afternoon or evening (about 16:00–20:00), aligned with peak core temperature (Grgic 2019 *Chronobiol Int*; Mirizzi 2023). Training regularly in the morning partly closes the gap (time-of-day specificity; Chtourou & Souissi 2012). | Max tests and PRs: suggest afternoon or evening. Otherwise no restriction. |
| Do long-term adaptations differ? | Hypertrophy and strength gains are **similar** for morning versus evening training over 8–24 weeks (Küüsmaa 2016; Grgic 2019 meta; Sedliak 2018). | Let users choose by preference and schedule. Habit beats chronotype-optimization. |
| Fat oxidation / weight | Fasted morning cardio increases fat oxidation during exercise, but 24 h fat balance and weight loss are similar (Hackett 2020; Schoenfeld 2014). Some observational data link morning activity to lower BMI or more adherence. Evidence is weak. | Do not promise fat-loss advantages from timing. |
| Glycemic control | In men with type 2 diabetes, **afternoon** HIIT improved glucose more than morning HIIT, and morning HIIT raised glucose acutely (Savikj 2019 *Diabetologia*). In overweight adults, afternoon/evening activity was associated with better insulin sensitivity (Mancilla 2021; van der Velde 2023). **Post-meal** walks of 2–15 min reduce postprandial glucose (Reynolds 2016: walking after meals beat one 30-min walk; Buffey 2022 *Sports Med* meta). | For users with a metabolic goal or T2D flag: suggest **post-meal snacks** and afternoon/evening sessions. |
| Sleep impact of evening exercise | Evening exercise does **not** impair sleep in general and may slightly improve deep sleep. The exception is **vigorous exercise ending <1 h before bedtime**, which can delay sleep onset and reduce sleep efficiency (Stutz 2019 *Sports Med* meta, 23 studies). Large wearable data (Leota 2025, *Nat Commun*, ~15k people, ~4M nights): higher-strain exercise later in the evening was associated with later sleep onset, shorter sleep, higher overnight resting HR, and lower HRV. Effects scaled with strain and closeness to bedtime, and high-strain sessions ending ≥4 h before bed showed minimal effect. | **Rule:** sessions with ≥10 min in Z4–Z5 end ≥2 h (default) to ≥4 h (sleep-sensitive users) before the user's bedtime. Z1–Z2, mobility, and strength at moderate RPE: allowed up to ~1 h before bed. Evening slots auto-prefer a "low taper" curve shape. |
| Morning safety | Morning (06:00–10:00) is the circadian peak of acute cardiac events and has higher BP surges (Muller 1985). Spinal discs are more hydrated after sleep, so lumbar flexion stress is higher in the first ~30–60 min after rising (Adams 1990; Snook 1998: avoiding early-morning lumbar flexion reduced chronic LBP). | Morning sessions: longer warm-up (+3–5 min). Avoid loaded spinal flexion and maximal efforts in the first hour after waking. For high-risk users, prefer warming up through a gentle ramp-up curve. |
| Habit formation | Consistent context (same time, same cue) predicts automaticity. Median ~66 days to automaticity, range 18–254 (Lally 2010). Morning exercisers tend to show more consistent timing and faster habit formation (Schumacher 2019). | Encourage a **fixed time slot** per day type. Habit-stack onto existing routines (after coffee, after lunch). |
| Chronotype | Late chronotypes perform relatively worse in the morning. Morning training can shift chronotype slightly earlier. | Optional onboarding question: "Are you a morning or evening person?" → default slot. |

### 2.6 Weekly Calendar Construction Rules (engine algorithm)

```
INPUT: daysAvailable[], sessionLengthMin, goalWeights{strength, hypertrophy, cardio, mobility, weightMgmt},
       capacityTier (T0–T4), riskTier, preferredSlots[], bedtime

1. Determine weekly targets from goal + tier:
   aerobicMinutes (e.g., T0: 60–90 → T4: 150–300+),
   strengthSessions (2–4), setsPerMuscle (4–20),
   hiitSessions (0 for T0/T1 in weeks 1–3, up to 2–3 for T3+),
   mobilityMinutes (≥30–60/wk).
2. Choose split from (days × length × tier) lookup (§2.3).
3. Place strength sessions first with ≥48h same-muscle spacing.
4. Place HIIT/vigorous sessions on non-consecutive days, not before heavy leg day,
   respecting bedtime buffer.
5. Fill remaining aerobic minutes with Z2 sessions or snacks.
6. Insert ≥1 full rest day (≥2 for T0 or age ≥65 in weeks 1–4).
7. Attach mobility (5–10 min) to every session cool-down + optional standalone.
8. Validate: weekly load delta ≤ cap; no muscle >10 hard sets/session;
   impact minutes ≤ tier cap; no >2 consecutive hard days.
9. Output calendar; every slot has a "swap" and "move" affordance.
```

### 2.7 Distributed Micro-Workouts / Exercise Snacks — Evidence & Design

| Study | Protocol | Population | Result |
|---|---|---|---|
| Jenkins 2019 (*APNM*) | 3 × 20 s vigorous stair climbing (60 steps), 3×/day (1–4 h apart), 3 d/wk, 6 wk | Sedentary young adults | VO₂peak +5% |
| Allison 2017 | 3 × 20 s stair climbing, 3×/wk | Sedentary women | VO₂peak +12% over 6 wk (single session/day) |
| Little 2019 / Islam 2022 (*MSSE*/*APNM*) | 5 × 1-min snacks, 3 days/wk; stair/body-weight snacks | Inactive adults | VO₂peak and leg power improved; snacks well tolerated |
| Francois 2014 (*Diabetologia*) | 6 × 1 min at 90% HRmax **before meals** vs 30 min continuous | Insulin-resistant adults | Better 24 h glucose with pre-meal snacks |
| Dunstan 2012 (*Diabetes Care*) | 2 min light/moderate walking every 20 min of sitting | Overweight/obese adults | Postprandial glucose −24–30%, insulin −23% |
| Stamatakis 2022 (*Nat Med*, UK Biobank, VILPA) | ~3 × 1–2 min bouts/day of **incidental vigorous** activity (brisk stairs, fast walking) | Non-exercisers | ~38–40% lower all-cause and cancer mortality and ~48–49% lower CVD mortality (observational, dose–response) |
| Murphy 2019 (*BJSM* review) | Accumulated vs continuous | Adults | Similar effects on fitness, BP, lipids, and adiposity |
| Liang 2022 / Fyfe 2022 (older adults) | Strength-based snacks (sit-to-stand, calf raise, etc.) at home | Older adults | Feasible, improved chair-stand and leg power |

**Snack design rules:**
- **Bout length:** 1–10 min (default 5). The working core can be 20–60 s of vigorous effort plus ~1 min of easing in and out. For deconditioned users, use 3–5 min of steady Z2–Z3.
- **Spacing:** every 2–4 h while awake, **4–5×/day** (also 3×/day minimum). Inter-snack gaps of ≥1 h. Optional "sitting breaker" mini-snack of 2–3 min every 30–60 min for desk users.
- **Anchors:** post-meal slots (15–30 min after breakfast, lunch, dinner) give glycemic benefit. Mid-morning and mid-afternoon fill the rest.
- **No warm-up penalty:** snacks at Z2–Z3 need no separate warm-up. Snacks with a vigorous core (Z4) start with 30–60 s of easing in (marching, arm circles).
- **Equipment:** none or stairs. Work clothes OK, so avoid floor work and sweat-heavy work by default ("office-safe" flag).
- **Weekly accounting:** 5 snacks × 5 min × 7 days = 175 min/wk, which exceeds the WHO 150-min floor at moderate intensity.
- **Strength coverage via snacks:** rotate a "push / legs / pull / core" focus across snacks so each pattern gets roughly 2–3 exposures per day and ~10–15 working sets per week.
- **Evening snack:** Z1–Z2 or mobility only, if within 2 h of bedtime.

**Snack menu (examples):**

| Snack | Content (5 min) | Intensity | Tags |
|---|---|---|---|
| Stair Burst | 60 s ease-in march → 3 × (20–30 s brisk stair climb + 40 s slow walk down) → 60 s easy | Z3–Z4 | office-safe, needs stairs |
| Leg Power | 1 min march → 3 × (10 sit-to-stands + 20 s rest) → 30 s calf raises | Z2–Z3 | chair, office-safe |
| Desk Push/Pull | 3 rounds: 10 counter push-ups + 10 band rows (or doorframe rows) + 20 s rest | Z2–Z3 | |
| Brisk Walk | 5 min brisk walk (talk test: short sentences) | Z2–Z3 | post-meal default |
| Mobility Reset | Neck, T-spine open book (seated), hip flexor standing, calf stretch, 3 deep breaths | Z1 | evening-safe |
| Core & Posture | Standing Pallof ×10/side, wall slides ×10, suitcase hold 20 s/side ×2 | Z1–Z2 | |
| Cardio Mini-HIIT (T2+) | 1 min ease-in → 4 × (20 s fast step-jacks or shadow boxing + 40 s easy) → 1 min easy | Z4 bursts | not within 2 h of bed |

### 2.8 Session-Length Structures

| Format | Warm-up | Main | Cool-down | Typical contents |
|---|---|---|---|---|
| **5-min snack** | 0–1 min | 3–4 min | 0–1 min | Single focus (see menu) |
| **10-min short** | 1.5–2 min | 7 min | 1–1.5 min | Circuit of 4–5 movements at 40 s/20 s × 1–2 rounds, or 7 min Z2–Z3 cardio, or a 6-min EMOM |
| **20-min** | 3 min | 15 min | 2 min | Full-body pairings (2 supersets × 3 rounds) or intervals |
| **30-min standard** | 5 min | 20–22 min | 3–5 min | 5–6 exercises, 2–3 sets (supersets to save time), or 20 min intervals / Z2 |
| **45-min** | 6–8 min | 30–32 min | 5 min | 6–8 exercises, 3 sets, + optional 5–8 min conditioning finisher |
| **60-min extended** | 8–10 min | 40–45 min | 5–10 min | Strength block (3–4 compound × 3–4 sets) + accessory block + 10–15 min conditioning, or 45–50 min Z2 + mobility |

Warm-ups: a RAMP format (Raise, Activate, Mobilize, Potentiate; Jeffreys 2007) of about 5–10 min reduces injury risk in sport (e.g., FIFA 11+: ~30–40% fewer injuries). Make the warm-up length a function of age (+1 min per decade over 40, capped at +4), morning slot (+3), cold environment, and the session's planned peak intensity.

**Time-saving techniques for short sessions (all evidence-supported):**
- Supersets of non-competing muscle groups (e.g., push + pull) reduce session time ~35–50% with similar hypertrophy and strength outcomes (Iversen 2021 *Sports Med* review; Zhang 2025 meta).
- Rest between sets: ≥60–90 s for hypertrophy is adequate. Longer rest (2–3 min) is slightly better for compound lifts (Schoenfeld 2016; Singer 2024 meta: rests beyond ~60 s give a small added benefit).
- Low-volume, near-failure sets (Iversen 2021 "No time to lift?": one set to failure of 3–5 compound movements, 2–3×/wk, produces meaningful strength gains).

---

## 3. Interval, Bout & Intensity-Curve Design

### 3.1 Canonical Intensity Zone Model (internal normalization)

Five zones are the single source of truth. All other metrics convert to or from them.

| Zone | Label (user-facing) | RPE CR-10 | Borg 6–20 | %HRmax | %HRR (Karvonen) | Talk test | Physiology | Typical use |
|---|---|---|---|---|---|---|---|---|
| **Z1** | Easy / Recovery | 1–2 | 8–10 | 50–63% | 30–39% | Sing / full conversation, nasal breathing easy | Below LT1 / VT1 | Warm-up, cool-down, recovery, mobility |
| **Z2** | Steady / Comfortable | 3–4 | 11–13 | 64–76% | 40–59% | **Full sentences** but you notice your breathing | Around VT1 ("Zone 2", max fat oxidation, FATmax) | Base endurance, weight management, deconditioned users' main zone |
| **Z3** | Moderate-Hard / Tempo | 5–6 | 13–14 | 77–83% | 60–69% | Short sentences (5–8 words) | Between VT1 and VT2 | Tempo, ramp middles, "get in shape" |
| **Z4** | Hard / Threshold-Interval | 7–8 | 15–17 | 84–94% | 70–89% | A few words only | ~VT2 / critical power; near VO₂max during intervals | HIIT intervals (1–4 min) |
| **Z5** | Max / Sprint | 9–10 | 18–20 | ≥95% (HR lags in short sprints) | ≥90% | Cannot talk | Supramaximal / anaerobic | SIT, 10–30 s bursts, Tabata |

- ACSM categories: **moderate** = 64–76% HRmax / 40–59% HRR / RPE 12–13 (Borg); **vigorous** = 77–95% HRmax / 60–89% HRR / RPE 14–17 (Garber 2011).
- **HRmax estimation:** use Tanaka 2001 (`208 − 0.7 × age`) or Gellish 2007 (`207 − 0.7 × age`) instead of `220 − age`. The SD is about ±10 bpm, so treat the estimate as approximate. Allow a measured HRmax override.
- **The talk test** is valid against VT1: users who can speak comfortably are below VT1 (Persinger 2004; Reed & Pipe 2014 review). **It is the best default for users without wearables and for those on beta-blockers.**
- **Beta-blockers, some calcium-channel blockers, and atrial fibrillation** make HR targets invalid. If the user reports these medications or a pacemaker, the engine must switch to RPE/talk-test-only mode.
- **For heart rate during HIIT:** HR lags 30–90 s behind effort. For intervals under 60 s, prescribe by RPE, pace, or power, not HR.

**Resistance intensity mapping:**

| Effort label | RIR | RPE (RIR-based, Helms/Zourdos) | Typical %1RM band (for ~8-rep sets) |
|---|---|---|---|
| Light / technique | 5+ | ≤5 | ≤60% |
| Moderate | 3–4 | 6–7 | 65–72% |
| Hard | 1–2 | 8–9 | 73–80% |
| Max effort | 0 | 10 | ~80%+ (rep-dependent) |

Default for beginners and high-BW users in weeks 1–4: **RIR 3–4** ("stop when 3–4 more reps would still be possible"). Progress to RIR 1–2 for hypertrophy-focused users after ~4–8 weeks. Note that beginners consistently misjudge RIR (they underestimate how many reps they have left); accuracy improves with experience and closer to failure (Halperin 2022 meta). Use rep-based fallbacks.

### 3.2 Protocol Library

| Protocol | Structure | Target intensity | Total time | Physiological effect | Best for | Avoid / caution |
|---|---|---|---|---|---|---|
| **Steady-state Z2 (MICT)** | 20–60+ min continuous | Z2 (talk test: full sentences) | 20–90 min | Mitochondrial biogenesis, fat oxidation, stroke volume, capillarization. Low stress. Strong evidence base for health outcomes. | **Deconditioned/high-BW users**, base building, recovery, weight management (high volume possible) | Time-poor users may not reach enough volume |
| **Zone 2 polarized model** | ~80% of cardio time Z1–Z2, ~20% Z4–Z5 | — | weekly | In endurance athletes, polarized or pyramidal distributions outperform threshold-heavy ones (Seiler 2010; Stöggl 2014). Evidence in recreational/untrained populations is mixed. | Endurance-focused, fit users | Not essential for beginners. Any consistent aerobic work helps. |
| **Walk–jog / run-walk intervals** | e.g., 1 min jog / 2 min walk × 8, progressing to 8 min jog / 1 min walk | Z3 jog / Z1–2 walk | 20–30 min | Gradual impact tolerance | Transition to running | High-BW: only after the impact gate (§4.4) |
| **Low-intensity intervals (deconditioned)** | 1–2 min "brisk" / 1–3 min easy × 5–10 | Z3 / Z1–Z2 | 10–30 min | Lets low-capacity users accumulate more higher-intensity time than they could continuously | **107–110 kg low-stamina persona**, cardiac rehab style | Monitor breathlessness recovery |
| **HIIT long intervals (Norwegian 4×4)** | 4 × 4 min / 3 min active recovery | Z4 (85–95% HRmax) / Z2 | ~25 min + warm-up | Large VO₂max gains (Helgerud 2007: ~7% in 8 wk vs ~0–3% steady), superior to MICT in cardiac rehab (Wisløff 2007) | Fit-healthy, endurance, VO₂max | T0/T1 in weeks 1–4. Needs ≥10 min warm-up. |
| **HIIT short intervals (Gibala 10×1)** | 10 × 60 s / 60 s easy | Z4 (~85–90% HRmax) / Z1 | ~20 min + warm-up | Fitness and insulin sensitivity improvements comparable to much larger volumes of MICT (Little 2011) | Time-poor, metabolic | |
| **30-20-10** | 5 × (30 s easy, 20 s moderate, 10 s near-max) × 2–4 blocks, 2 min between | Z2 / Z3 / Z5 | ~12–20 min | VO₂max and BP improvement in recreational runners (Gunnarsson 2012) | Variety, runners | Impact |
| **SIT (Wingate-style)** | 4–6 × 30 s all-out / 4 min easy | Z5 | ~25 min | VO₂max and mitochondrial adaptations similar to MICT at ~⅕ of the time (Burgomaster 2008; Gibala 2006) | Trained, time-poor | **Very uncomfortable. Poor adherence in untrained users.** Not for T0–T1 or a CV risk flag without clearance. |
| **REHIT / minimal SIT** | 2 × 20 s all-out (cycle) in 10 min | Z5 | 10 min | VO₂max +10–12% (Metcalfe 2012; Vollaard 2017). Insulin sensitivity results mixed. | Time-poor fit users (bike only) | Same cautions as SIT |
| **"1-min workout" (Gillen 2016)** | 3 × 20 s all-out in a 10-min session | Z5 | 10 min | VO₂peak +19% over 12 wk, similar to 50 min MICT | Time-poor | Same |
| **Tabata (true)** | 8 × 20 s / 10 s rest = 4 min | ~170% VO₂max (Tabata 1996, trained athletes on an ergometer) | 4 min + warm-up | Aerobic and anaerobic gains in athletes | Athletes only | Most apps' "Tabata" is really 20/10 at RPE 7–9. Label it **"Tabata-style 20/10"** and set the real target at Z4. |
| **Tabata-style 20/10** | 8 × 20 s / 10 s, 1–4 blocks, 1–2 min between | Z4 | 4–16 min | Short-burst conditioning | T2+ users, circuits | Not for high-BW beginners (the 10 s rest is too short for breath recovery) |
| **Beginner bursts (20/40 or 20/60)** | 20 s work / 40–60 s easy × 6–10 | Z3–Z4 / Z1–2 | 6–12 min | Gentle introduction to intensity | **First HIIT exposure** for T1–T2 users | |
| **EMOM** | Every minute on the minute: fixed reps, rest for the remainder | RPE 6–8 (self-limiting) | 6–20 min | Density work, pacing | Strength-endurance, conditioning | Reps must leave ≥15–20 s rest. Auto-scale reps if the user fails 2 minutes in a row. |
| **E2MOM / E90s** | Every 2 min / 90 s | — | 10–30 min | More rest for heavier or complex moves | Beginners doing EMOM | |
| **AMRAP** | As many rounds as possible in N min | Self-paced, RPE 7–9 | 5–20 min | Work capacity, competitive scoring | T2+ users | Encourages form breakdown under fatigue. Use simple movements only (no complex lifts). Cap N at ≤12 min for T1–T2 users. |
| **Circuit (timed)** | N stations × work/rest (e.g., 40/20, 45/15, 30/30) × rounds | Z2–Z4 | 10–40 min | Combined strength-endurance plus cardio | Time-poor general fitness | Alternate upper and lower body to manage local fatigue |
| **Circuit (rep-based)** | N stations × reps × rounds | RIR 2–4 | 15–40 min | Strength-focused circuit | | |
| **Straight sets** | Sets × reps, rest 60–180 s | RIR 0–4 | 20–60 min | Strength and hypertrophy | Strength users | |
| **Supersets / giant sets** | Paired exercises, minimal rest between | RIR 1–3 | | Time efficiency | 20–45 min sessions | |
| **Ramp (low → high)** | Progressive intensity steps, e.g., 3 min Z1 → 3 min Z2 → 3 min Z3 → 2 min Z4 | Ascending | 10–30 min | Built-in warm-up, safe for cardiac risk, psychologically "easing in" | **Morning sessions, beginners, older users**, deconditioned | Peak at the end means fatigue during the hardest part. Keep the peak short. |
| **Front-loaded taper (high → low)** | After a warm-up: hardest block first, then step down to Z2 → Z1 | Descending | 20–45 min | Quality of the hard work while fresh. Better affect at the end (the "peak-end" rule: Hargreaves & Stych; Zenko 2016 showed that a declining-intensity profile improves remembered pleasure and intention to repeat). | **Adherence-sensitive users**, evenings (finishes calm), HIIT + Z2 hybrids | **Never skip the warm-up.** "Front-loaded" means first after the warm-up, not cold. |
| **Pyramid (low → high → low)** | Ascend then descend | Peaks mid-session | 20–40 min | Balanced | General | |
| **Reverse pyramid (resistance)** | Heaviest set first, then −10% load and +reps per set | RIR 0–2 | — | Strength with back-off volume | Intermediate/advanced | |
| **Fartlek / hybrid** | Unstructured or random surges | Mixed | 20–45 min | Variety, enjoyment | Fit users | |
| **Isometric BP protocol** | 4 × 2 min wall squat or handgrip at ~30% MVC / 1–2 min rest, 3×/wk | Moderate | ~14 min | Largest systolic BP reductions of any exercise mode (Edwards 2023 *BJSM* network meta: −8 mmHg SBP) | **Hypertension flag** users (with clearance), desk users | Breathe throughout (no Valsalva) |

**Affect matters for adherence.** People exercising above VT2 (Z4+) report declining pleasure, while below VT1 affect is generally positive (Ekkekakis's dual-mode theory; Ekkekakis 2011). HIIT can be enjoyable for some users (Stork 2017), but untrained and obese individuals report more negative affect at high intensities. **Default deconditioned users to Z2 + short Z3 bursts and let them opt into more.** Self-selected intensity improves adherence.

**HIIT vs MICT for fat loss:** total fat loss is similar (Viana 2019 *BJSM* meta: HIIT/SIT ~28.5% more absolute fat loss, though the absolute differences were small; Wewege 2017: similar outcomes in overweight/obese). HIIT is time-efficient. Weight management depends more on total weekly energy expenditure plus diet. MICT is easier to accumulate in volume for deconditioned users.

### 3.3 Parameterizing Intervals & Curves (data model)

**Design principle:** a **Session** is an ordered list of **Blocks**. A **Block** has a **structure type** (how its time is organized) plus an **IntensityCurve** (how intensity evolves). **Segments** are generated from the block. Presets are just saved block parameter sets. This makes everything composable: e.g., "warm-up ramp → Tabata-style block → Z2 taper → mobility".

```ts
// ---------- Intensity ----------
type Zone = 1 | 2 | 3 | 4 | 5;

type IntensityTarget =
  | { kind: 'zone'; zone: Zone }                          // canonical
  | { kind: 'rpe'; value: number }                        // CR-10
  | { kind: 'hr_pct_max'; low: number; high: number }
  | { kind: 'hrr_pct'; low: number; high: number }
  | { kind: 'talk'; level: 'sing' | 'sentences' | 'short_phrases' | 'few_words' | 'none' }
  | { kind: 'rir'; value: number }
  | { kind: 'pct_1rm'; value: number }
  | { kind: 'pace' | 'power' | 'speed' | 'incline'; value: number; unit: string }
  | { kind: 'all_out' };
// Engine always resolves any target to a Zone for safety validation + display.

// ---------- Curve ----------
type CurveShape =
  | 'flat' | 'ramp_up' | 'taper_down' | 'pyramid' | 'reverse_pyramid'
  | 'step_ladder' | 'wave' | 'intervals' | 'custom';

type IntensityCurve = {
  shape: CurveShape;
  startZone?: Zone; peakZone?: Zone; endZone?: Zone;
  steps?: number;                      // for step_ladder/pyramid
  peakPosition?: number;               // 0..1 for pyramid (0.5 = middle)
  keyframes?: { t: number /*0..1*/; zone: number /*1.0–5.0 float*/ }[]; // for custom
  interpolation?: 'step' | 'linear';
};

// ---------- Block ----------
type BlockStructure =
  | { type: 'continuous'; durationSec: number }
  | { type: 'intervals'; workSec: number; restSec: number; rounds: number;
      restMode: 'passive' | 'active'; restZone?: Zone; setsOf?: { sets: number; restBetweenSetsSec: number } }
  | { type: 'emom'; intervalSec: number /*60,90,120*/; rounds: number; stations: StationRef[] }
  | { type: 'amrap'; capSec: number; stations: StationRef[] }
  | { type: 'circuit'; stations: StationRef[]; rounds: number; workSec?: number; restSec?: number; restBetweenRoundsSec: number }
  | { type: 'straight_sets'; exercise: StationRef; sets: number; restSec: number }
  | { type: 'superset'; exercises: StationRef[]; sets: number; restSec: number }
  | { type: 'snack'; durationSec: number; content: StationRef[] };

type StationRef = {
  exerciseId: string;
  dose: { reps?: number; repRange?: [number, number]; seconds?: number; distanceM?: number; calories?: number };
  intensity?: IntensityTarget;          // overrides curve for this station
  tempo?: string;                       // '3-1-1-0'
  perSide?: boolean;
};

type Block = {
  id: string;
  role: 'warmup' | 'main' | 'conditioning' | 'accessory' | 'finisher' | 'cooldown' | 'mobility';
  structure: BlockStructure;
  curve: IntensityCurve;               // applied over the block's work segments
  label?: string;
};

type Session = {
  id: string;
  name: string;
  blocks: Block[];
  estDurationSec: number;              // computed
  peakZone: Zone;                      // computed
  impactMax: 0|1|2|3|4;                // computed
  zoneMinutes: Record<Zone, number>;   // computed → weekly accounting
  sRpeTarget?: number;
  presetId?: string;                   // provenance for "reset to preset"
};
```

**Compilation:** `Block → Segment[]` produces a flat timeline (`{ startSec, durationSec, kind: 'work'|'rest'|'transition', zone, exerciseId?, cue }`). That timeline drives the player (timers, voice cues, haptics), the intensity sparkline, zone-minute accounting, and safety validation.

**Curve application:** for interval blocks, the curve modulates the **work** segment zone across rounds. E.g., `intervals(30/30 × 10)` with a `ramp_up` from Z3 to Z5 gives rounds 1–3 at Z3, rounds 4–7 at Z4, and rounds 8–10 at Z5. Rest segments use `restZone`. For continuous blocks the curve is sampled at 30–60 s resolution.

**Preset examples (saved parameter sets):**

| Preset (user name) | Under the hood |
|---|---|
| "Gentle Builder" | warmup ramp Z1→Z2 3 min · intervals 60/120 × 6 work Z3 rest Z1–2 · cooldown taper 4 min |
| "Steady Burn" | warmup 5 min ramp · continuous 25 min flat Z2 · cooldown 5 min |
| "Ramp Up" | continuous 20 min step_ladder Z1→Z4, 5 steps |
| "Front-Load" | warmup 6 min · intervals 4×4 at Z4 / 3 min Z2 · continuous 10 min taper Z2→Z1 |
| "Burst 20s" | warmup 4 min · intervals 20/40 × 10 work Z4 · cooldown 3 min |
| "Tabata-style" | warmup 6 min · intervals 20/10 × 8 × 2 sets (2 min between) Z4 · cooldown 4 min |
| "EMOM 12" | warmup 5 · emom 60 s × 12, 3 stations rotating · cooldown 3 |
| "AMRAP 10" | warmup 5 · amrap 600 s · cooldown 3 |
| "Wind Down" (evening) | continuous 15 min taper Z2→Z1 + mobility 10 min |

### 3.4 Progression of Intervals (engine rules)

Progress **one variable at a time**, in this order for cardio:
1. **Duration / volume** of easy work (+10–20% per week, or +2–5 min per session)
2. **Frequency** (+1 session or +1 snack per day)
3. **Work-interval length** (e.g., 20 s → 30 s → 45 s → 60 s)
4. **Work:rest ratio** (1:3 → 1:2 → 1:1 → 2:1)
5. **Rounds** (+1–2 per week)
6. **Intensity zone** (Z3 → Z4 → Z5), last, and gated by tier

Progression trigger: 2 consecutive sessions rated "easy" or "just right" with completion ≥90%. Hold: rated "hard" or completion 70–90%. Regress: "too hard", completion <70%, or any symptom flag.

---

## 4. Safety, Side Effects & Contraindications

### 4.1 Pre-Participation Screening (onboarding-embedded, ~30 s)

Based on the **ACSM 2015 pre-participation algorithm** (Riebe 2015, *MSSE*) and **PAR-Q+** (Warburton 2011, 2023 update). The ACSM algorithm asks three things: (1) does the person currently exercise, (2) do they have known cardiovascular, metabolic, or renal disease, and (3) do they have signs or symptoms. Age and BMI alone do not trigger a medical clearance recommendation.

**Onboarding questions (yes/no, one screen):**
1. Has a doctor ever said you have a heart condition or high blood pressure, or that you should only exercise under supervision?
2. Do you get chest pain, pressure, or tightness at rest or when active?
3. Have you fainted, or lost balance because of dizziness, in the past 12 months?
4. Do you have diabetes, kidney disease, or lung disease (e.g., asthma, COPD)?
5. Do you take medication for blood pressure, heart, or blood sugar?
6. Do you have a bone, joint, or soft-tissue problem that could get worse with activity?
7. Are you pregnant or have you given birth in the last 6 months?
8. Do you currently do planned exercise ≥3 days/week for ≥30 min at moderate intensity, and have you for the past 3 months?

**Risk tier derivation:**

| Tier | Condition | Engine behavior |
|---|---|---|
| **R0** Clear | All "no" (Q8 may be yes or no) | Normal templates. Vigorous intensity allowed if Q8 = yes. Inactive users start at light–moderate and progress. |
| **R1** Caution | Q6 (joint) or Q7 (pregnancy/postpartum) yes, or Q5 yes for BP with no symptoms | Filter by joint tags; pregnancy/postpartum module (moderate intensity, no supine after ~20 wk, pelvic floor progressions); no Valsalva; RPE-based if BP/heart medication |
| **R2** Clearance advised | Q1, Q4, or Q5 (heart/sugar) yes and **no** symptoms | Show "We recommend checking with your doctor before vigorous exercise" (soft gate). **Cap at Z3 / RPE ≤6** until the user confirms clearance. Diabetes: pre/post glucose checks if on insulin or sulfonylureas. |
| **R3** Stop & see a doctor | Q2 or Q3 yes (symptoms) | Hard gate: show only very light mobility and breathing content, with a clear message to get medical evaluation first. Allow an "I've been cleared" override with acknowledgment. |

**Legal/product note:** the app is not a medical device. Present all safety logic as guidance with clear disclaimers, and give a visible "stop and seek help" pathway in every workout.

### 4.2 Capacity / Stamina Baseline

Weight alone tells you little. Add an **optional** 3-question stamina baseline plus an optional in-app test.

| Question | Answers → capacity points |
|---|---|
| "How long can you walk at a brisk pace without needing to stop?" | <5 min (0) · 5–15 min (1) · 15–30 min (2) · 30+ min (3) |
| "Climbing 2 flights of stairs leaves me…" | Need to stop / very out of breath (0) · Breathing hard (1) · A bit winded (2) · Fine (3) |
| "In a typical week I exercise…" | Never (0) · 1–2×/light (1) · 2–3×/moderate (2) · 4+/vigorous (3) |

| Capacity tier | Points | Description |
|---|---|---|
| **T0** Very low | 0–1 | Breathless quickly, <5–10 min continuous walking. Likely METs <5. |
| **T1** Low | 2–3 | Can walk 10–20 min, stairs are hard |
| **T2** Moderate | 4–5 | Some regular activity |
| **T3** Good | 6–7 | Regular exerciser |
| **T4** High | 8–9 | Trained |

**Optional in-app tests** (week 1, repeated every 4–6 weeks as progress markers that also motivate):
- **30-s chair stand** (Rikli & Jones). Norms by age, e.g., age 60–64 below-average thresholds of <14 (men) / <12 (women). Simple, safe, predicts function.
- **2-min or 6-min walk** with distance and an end RPE. The 6MWT is well validated (ATS 2002). Recalibrate the talk test against it.
- **Talk-test calibration walk:** a 6-min walk increasing pace every 2 min while the user reads a prompt aloud. The user marks when speaking becomes uncomfortable, which estimates their VT1 pace (personal Z2 ceiling).
- **Resting HR** (wearable or 60 s pulse count after 5 min seated).
- **Push-up / incline push-up max:** Yang 2019 (*JAMA Netw Open*) found that firefighters who could do ≥40 push-ups had ~96% lower CVD events than those who could do <10. This is observational and in a specific population, so present it only as a progress marker, never as a risk claim.

### 4.3 The 107–110 kg, Low-Stamina, Easily Breathless User — Specific Risks & Mitigations

**Physiology of the problem:**
- **Breathlessness:** obesity reduces expiratory reserve volume and functional residual capacity, increases the work and oxygen cost of breathing, and raises the metabolic cost of moving a heavier body. At any absolute workload, ventilation and perceived dyspnea are higher (Babb 2013; Bernhardt & Babb 2016). Deconditioning adds an early ventilatory threshold. **Supine and prone positions worsen this** because abdominal contents push on the diaphragm.
- **Joint load:** each 1 kg of body mass adds roughly 3–4 kg of knee compressive load per step in walking. Messier 2005 found that each 1 lb lost reduces knee load by 4 lb per step in obese adults with knee OA, so a 10% weight loss cuts knee load substantially. Load multipliers by activity:

| Activity | Approx. peak GRF (× BW) | At 110 kg ≈ | Knee/hip joint compressive estimates |
|---|---|---|---|
| Standing | 1.0 | 110 kg | — |
| Walking (normal) | 1.1–1.3 | 120–145 kg | Knee 2.5–3× BW |
| Stair ascent | ~1.2 | ~130 kg | Knee 3–4× BW; PF joint high |
| **Stair descent** | ~1.5 | ~165 kg | **Knee 3.5–4.5× BW; PF joint highest** (eccentric) |
| Jogging | 2.0–2.5 | 220–275 kg | Knee 4–8× BW |
| Running | 2.5–3.0 | 275–330 kg | |
| Jump landings | 3–7+ | 330–770+ kg | |
| Cycling | <0.5 at pedal | — | Knee ~1–1.5× BW (very low) |
| Water walking (chest-deep) | ~0.25–0.5 | — | Very low |

- **Thermoregulation:** a higher fat mass and a lower surface-area-to-mass ratio cause faster heat accumulation, so the heat-illness risk is higher. Advise cooling, hydration, avoiding hot/humid peaks, and breathable clothing.
- **Skin/chafing:** inner-thigh and underarm chafing is a real adherence killer. Add tips (anti-chafe balm, moisture-wicking fabrics, compression shorts).
- **Floor transitions:** getting down to and up from the floor is hard and causes BP shifts and dizziness. **Minimize floor work and group it**, or use bed/bench versions.
- **Orthostatic hypotension:** rapid transitions from lying to standing, especially after exercise, on antihypertensives, or when dehydrated, cause dizziness. Rules: no abrupt stops after cardio (2–5 min cool-down walk), and "pause seated for 10–20 s before standing" cues.
- **Comorbidities to check for:** obstructive sleep apnea, hypertension, T2D, knee/hip OA, plantar fasciitis, venous insufficiency/edema. Several medications for weight and glucose (GLP-1 RAs such as semaglutide/tirzepatide) reduce appetite and fluid intake and increase the risk of dizziness and lean-mass loss. Promote **resistance training plus protein (≥1.2–1.6 g/kg target body weight)** to preserve muscle during weight loss. Up to ~25–40% of weight lost on GLP-1 RAs can be lean mass without countermeasures (Wilding 2021 STEP-1 DXA substudy; Neeland 2024).
- **Equipment limits:** check weight capacity on benches, steppers, assisted machines, and folding chairs (many home steps are rated ~110–135 kg). Suggest sturdy chairs against a wall.
- **Psychological factors:** weight stigma in fitness settings lowers adherence. Use non-judgmental language, celebrate non-scale wins (stamina, steps, chair stands), and make weight entry optional to display.

**Mitigation rules for the engine (weight ≥100 kg OR BMI ≥35 OR T0/T1):**

| Rule | Value |
|---|---|
| Impact ceiling | Impact ≤1 for the first 8–12 weeks. Impact 2 only after the gate in §4.4. Impact 3+ rarely, and never before 16+ weeks and the gate. |
| Position preference | Standing/seated/inclined. Supine ≤60 s continuous with head elevated. Avoid prone except brief holds. Use an incline plank instead of a floor plank. |
| Intensity | Z2 talk-test-led (can speak full sentences). Brief Z3 bursts from week 2–3. No Z4 before week 6–8 and T2 status. No Z5 by default. |
| Bout length | Start at what is doable: 5–10 min continuous or intervals (1–2 min on / 1–2 min easy) |
| Weekly cardio volume | Start 60–100 min/wk. Progress +10–15%/wk toward 150, then 200–300 min/wk for weight management. |
| Strength | 2×/wk full-body, machines/bands/supported positions, 1–2 sets × 12–15 @ RIR 3–4, progressing to 2–3 sets |
| Recovery check | Breathing should return to "can speak a full sentence" within ~2 min after a work interval. If not, the next round shortens or drops a zone. |
| Cool-down | ≥3–5 min (prevents venous pooling and orthostatic dizziness) |
| Stair work | Climbing yes; descend slowly with the handrail or take the elevator down early on (PF load) |
| Lunges | Reverse/supported only. No walking lunges early. |

### 4.4 Impact Gate (unlocks running/jumping)

Criteria (all required, adapted from return-to-run and running-readiness frameworks):
- 30 min brisk walking continuously, pain-free, ≥3×/wk for ≥3 weeks
- 20 single-leg calf raises each side
- 10 single-leg sit-to-stands to a chair each side (or 15 controlled step-downs)
- 30 s single-leg balance each side
- No joint pain flags in the last 2 weeks
- For BW ≥100 kg, a minimum of 8 weeks of training regardless. Introduce running as walk–jog intervals with ≤1 min jog segments, and limit total jog time increases to ≤10–20% per week (Nielsen 2014: >30% increases associated with injury in novices).

### 4.5 Cardiovascular, Orthostatic & Overexertion Red Flags

**STOP immediately and seek emergency care (in-workout red button, always 1 tap away):**

| Symptom | Possible cause |
|---|---|
| Chest pain, pressure, squeezing, or tightness, or pain spreading to the arm, jaw, neck, or back | Myocardial ischemia |
| Breathlessness clearly out of proportion to effort, or not settling within ~3–5 min of rest | Cardiac/pulmonary |
| Fainting, near-fainting, or confusion | Arrhythmia, hypotension |
| Racing, pounding, or irregular heartbeat (new) | Arrhythmia |
| Sudden severe headache, vision change, slurred speech, or one-sided weakness | Stroke, severe hypertension |
| Cold sweat, grey/blue skin, nausea with chest symptoms | ACS |
| Calf pain, swelling, or warmth (especially after travel or immobility), or sudden breathlessness | DVT/PE |
| Dark (cola-colored) urine plus severe muscle pain/swelling 24–72 h after a workout | **Exertional rhabdomyolysis.** Associated with novel high-volume, eccentric-heavy work (e.g., first spin class, extreme first workouts). Higher-BW, unaccustomed users and hot conditions raise the risk. |

**Slow down / stop for today:**
- Lightheadedness when standing up → sit, hydrate, and cool down gradually
- Nausea → reduce intensity
- Joint pain that is sharp, or increases during the set → stop that exercise and offer a swap
- Unusual fatigue, or illness above the neck vs below the neck. The "neck check" is a common heuristic: mild head-cold symptoms allow light activity, while fever, chest congestion, or body aches mean rest. **Never exercise with a fever.** Myocarditis risk exists with viral illness.
- Blood glucose <5.6 mmol/L (100 mg/dL) before exercise when on insulin or sulfonylureas → eat carbohydrate first (ADA 2016 position, Colberg)
- Resting BP ≥180/110 → no exercise until reviewed (ACSM)

**Sudden cardiac event context:** vigorous exertion transiently raises cardiac risk. In habitually sedentary people the relative risk of MI during heavy exertion is ~100× baseline, versus ~2–3× in those exercising ≥5×/wk (Mittleman 1993 *NEJM*; Albert 2000 *NEJM* for sudden death). **Regular moderate activity is what removes this risk.** This is the core rationale for "start low, progress slowly" in sedentary users.

### 4.6 DOMS vs Injury (user education content + symptom flow)

| Feature | DOMS | Injury (strain/sprain/tendinopathy) |
|---|---|---|
| Onset | 12–24 h after | During the exercise or immediately after (acute), or gradual over weeks (tendinopathy) |
| Peak | 24–72 h | Immediate, or worsens with continued loading |
| Quality | Dull, achy, tender, stiff | Sharp, stabbing, pinpoint, or burning |
| Location | Diffuse across the trained muscle(s), usually symmetric | Localized, often one side, may be at a joint or tendon |
| Response to movement | Eases with gentle movement and warm-up | Worse with movement or load |
| Swelling/bruising | Rarely | Possible |
| Duration | Resolves in 3–5 days | Persists >5–7 days or recurs |
| Action | Light activity, keep training at reduced volume (the repeated-bout effect provides protection after the first exposure) | Stop the aggravating movement, swap, seek a professional if >1 week or if severe |

**DOMS management evidence:** massage and active recovery show the best evidence (Dupuy 2018). Cold-water immersion modestly reduces soreness but **blunts hypertrophy** when used routinely after strength training (Roberts 2015; Piñero 2024 meta), so don't recommend it after lifting. Most supplements show little evidence. **Prevention:** start new exercises at low volume (1–2 sets), especially eccentric-heavy movements (lunges, RDLs, downhill walking). The repeated-bout effect reduces DOMS for weeks afterwards.

**Pain-monitoring model for tendinopathy and joint pain** (Silbernagel 2007): pain during exercise ≤5/10 is acceptable if it returns to baseline by the next morning and doesn't increase week to week. Encode it as an optional pain slider per flagged joint:
- Pain ≤2: proceed
- 3–5: proceed with caution and monitor the next morning
- >5 or worse the next morning: regress or swap the exercise

### 4.7 Overreaching & Overtraining

Continuum (Meeusen 2013, ECSS/ACSM joint consensus):
- **Functional overreaching (FOR):** a short-term performance dip that recovers in days to 2 weeks with supercompensation. Intended in advanced programming only.
- **Non-functional overreaching (NFOR):** decreased performance lasting weeks to months, with psychological symptoms.
- **Overtraining syndrome (OTS):** months-long. Rare in recreational exercisers. Often linked to under-fueling (RED-S, Relative Energy Deficiency in Sport; Mountjoy 2023), poor sleep, and life stress.

**App-detectable warning signs** (aggregate over 7–14 days): rising session-RPE at the same workload, declining completion rates, persistent soreness, poor sleep entries, elevated resting HR or suppressed HRV, mood/motivation "low" ×3+. **Action:** an automatic deload suggestion (volume −40%, no Z4–Z5 for 5–7 days).

Recreational users are more likely to under-train and drop out than to overtrain. The bigger risk is **too much too soon** in week 1–3 (enthusiasm spikes), so cap week-1 volume aggressively even for motivated users.

### 4.8 Age-Related Considerations

| Age bracket | Recovery | Tendon/bone | Cardiovascular | Engine adjustments |
|---|---|---|---|---|
| **<18** | Fast | Growth plates open | Low risk | Separate youth program (outside MVP), or require guardian consent. Supervised resistance training is safe for youth (NSCA 2009 youth position). |
| **18–39** | Baseline | Adaptive | Low risk unless symptoms | Standard |
| **40–54** | Slightly slower after high-volume eccentric work | Tendon stiffness rises and collagen turnover slows. Achilles/rotator cuff risk increases. | Rising CV risk. Age ≥45 (men) / ≥55 (women) was the old ACSM risk factor. | +2–4 min warm-up. Slower impact progression (+10%/wk max). Prefer ≥48 h between HIIT sessions. |
| **55–64** | Slower (more variable; trained older adults recover nearly as well as younger, Fell & Williams 2008) | Tendon adaptation takes weeks to months. Bone loss (esp. post-menopause). | Higher; HTN common | Add balance work 2–3×/wk. Prioritize resistance training for sarcopenia/osteopenia. HIIT ≤2/wk. Valsalva caution. |
| **65–74** | Slower | Osteoporosis risk. **Heavy, well-supervised RT and impact loading improve bone density** (LIFTMOR trial, Watson 2018), but home apps should progress cautiously. | Higher | **Multicomponent** (balance, strength, aerobic) ≥3 d/wk (WHO). Falls prevention (Sherrington 2019: exercise reduces falls ~23%). Seated/supported variants. |
| **75+** | Slowest | Fragility | Highest | Chair-based options. Power training (fast concentric at light load) improves function more than slow strength training (Byrne 2016). Shorter, more frequent sessions. |

**Older-adult training rules:**
- Resistance training remains effective at any age (Fiatarone 1990: nonagenarians gained strength).
- Prioritize **power** (move fast on the way up) once the user is competent.
- Protein ~1.0–1.2 g/kg/day minimum (ESPEN/PROT-AGE; 1.2–1.5 when active).
- Balance: progress from static (tandem stance with support) to dynamic (stepping, reaching) to dual-task.
- Avoid **loaded spinal flexion** (sit-ups, toe-touches under load) in users with osteoporosis flags.

**Tendon scaling:** muscle strength rises within weeks, but tendon stiffness and cross-sectional adaptation lag (Magnusson & Kjaer 2019). Tendon tissue responds best to heavy-slow or isometric loading and ≥6–8 h between loading bouts, which suits snacks well (Baar 2017). With aging, collagen synthesis is slower, so the **load progression cap is a function of age**:

| Age | Max weekly progression in impact/plyo/running volume | Max load increase (resistance) |
|---|---|---|
| <40 | 10–20% | 5–10% or +1–2 reps |
| 40–59 | 10% | 5% or +1 rep |
| 60+ | 5–10% | 2.5–5% or +1 rep; hold longer at each step |

### 4.9 Other Condition Flags (MVP scope)

| Flag | Key rules |
|---|---|
| Hypertension (controlled) | Aerobic + dynamic RT + isometric work all lower BP. Avoid Valsalva and long overhead holds. Stop if BP ≥180/110 at rest. |
| Type 2 diabetes | Post-meal activity. Hypoglycemia check if on insulin/sulfonylureas. Foot care (neuropathy: low-impact, check feet). Proliferative retinopathy: avoid Valsalva, heavy lifting, and head-down positions. |
| Knee OA | Strengthening (quads/glutes) is first-line treatment (OARSI 2019). Low-impact cardio. Pain-monitoring model. Avoid deep loaded flexion if painful. |
| Low back pain (non-specific) | Exercise is first-line (Hayden 2021 Cochrane). Every type helps somewhat. Pilates and motor control approaches are slightly favored. Avoid early-morning loaded flexion. |
| Pregnancy | 150 min/wk moderate (ACOG 2020). Avoid supine positions >~20 wk, contact/fall-risk activities, and heat. Pelvic floor work. Stop if bleeding, contractions, or amniotic fluid leakage. |
| Asthma | Longer warm-up (refractory period). Inhaler access. Avoid cold, dry air for high intensity. |
| Post-COVID / ME-CFS features | **Post-exertional malaise** means graded exercise can harm. If the user flags PEM, use pacing only (NICE 2021). |

---

## 5. Goal-to-Routine Mapping & Anti-Bloat UX Architecture

### 5.1 Onboarding Inputs → Engine Variables

| Input | Required? | UI | Engine variables derived |
|---|---|---|---|
| Primary goal | Yes | 6 cards: *Build stamina*, *Get in shape*, *Lose weight*, *Get stronger*, *Build muscle*, *Move better / mobility* (+ "Stay healthy & fit") | `goalWeights` vector (see below) |
| Secondary focus | Optional | Chip | Adds 20–30% weight |
| Age | Yes | Number | Age bracket, warm-up length, progression caps, balance work, HRmax estimate |
| Weight | Yes | Number + unit | Load estimates, impact gating (with height), equipment capacity checks |
| Height | Optional (recommended) | Number | BMI (for gating, never displayed judgmentally) |
| Time per day / structure | Yes | Cards: *Snacks 5 min × several*, *10 min*, *20–30 min*, *45–60 min* | Session format |
| Days per week | Yes (default 3) | Day picker | Split |
| Preferred time | Optional | Morning / Midday / Evening / Spread out | Slot defaults, curve-shape bias (evening → taper) |
| Equipment | Yes (default "None") | Multi-chip: None, Bands, Dumbbells, Kettlebell, Gym, Stairs, Bike/treadmill, Pool | Exercise filtering |
| Stamina baseline | Optional (strongly suggested) | 3 questions (§4.2) | Capacity tier T0–T4 |
| Health screen | Yes (one screen) | 8 yes/no (§4.1) | Risk tier R0–R3 + condition flags |
| Joint concerns | Optional | Body-map tap: knees, hips, back, shoulders, wrists, ankles | Joint filters |

**Goal weight vectors** (sum = 1):

| Goal | cardio_endurance | strength | hypertrophy | mobility | weight_mgmt | Notes |
|---|---|---|---|---|---|---|
| Build stamina | 0.60 | 0.20 | 0 | 0.10 | 0.10 | |
| Get in shape | 0.35 | 0.30 | 0.10 | 0.10 | 0.15 | |
| Lose weight | 0.40 | 0.25 | 0.05 | 0.05 | 0.25 | RT preserves lean mass. Diet is the main driver of weight loss. Be honest about this in the UI. |
| Get stronger | 0.15 | 0.60 | 0.15 | 0.10 | 0 | |
| Build muscle | 0.10 | 0.25 | 0.55 | 0.10 | 0 | |
| Move better | 0.15 | 0.15 | 0 | 0.60 | 0 | + balance for 60+ |
| Stay fit & healthy | 0.30 | 0.25 | 0.15 | 0.20 | 0.10 | |

### 5.2 Generation Pipeline

```
onboarding → riskTier, capacityTier, ageBracket, flags
          → selectTemplate(goal, sessionFormat, daysPerWeek, capacityTier)
          → instantiate exercises via ladders (pick rung by capacityTier + flags + equipment)
          → apply safety constraints (impact, position, zone caps, valsalva)
          → build weekly calendar (§2.6)
          → week-1 "calibration" adjustments (volume at 60–70% of template)
          → present: 1 summary card + calendar + "Start today's session"
after each session → feedback (effort, completion, pain) → autoregulate next session
every 4 weeks → re-test (optional) → progress template phase
```

**Week-1 rule:** for every user, week 1 runs at ~60–70% of the template volume. A user who reports "too easy" twice gets bumped up mid-week. This prevents the most common failure mode (soreness or burnout in week 1) at the cost of a slightly slow start, which is easy to correct.

### 5.3 Persona Templates (concrete starting routines + 12-week progression)

#### Persona A — "Stamina Stabilizer": ~107–110 kg, low stamina, breathless quickly (T0–T1, often R0–R2)

**Goal:** stabilize cardiovascular capacity, build endurance safely, protect joints, train at a manageable percentage of capacity.

**Weekly structure (weeks 1–4):**

| Day | Session | Duration | Content |
|---|---|---|---|
| Mon | Walk + Strength A | 25 min | 10 min "Gentle Builder" walk intervals + 12 min strength circuit (below) + 3 min cool-down |
| Tue | Easy cardio | 10–15 min | Recumbent bike or flat walk, Z2 (full sentences) |
| Wed | Rest / mobility | 5–10 min | Seated mobility + pursed-lip breathing practice |
| Thu | Walk + Strength B | 25 min | Same pattern, different exercises |
| Fri | Easy cardio | 10–15 min | Z2 walk (or water walking) |
| Sat | Leisure walk | 10–20 min | Z1–Z2, social/outdoors |
| Sun | Rest | — | — |

**Strength A (supported, standing/seated, no floor):**
| Exercise | Dose (wk 1–2) | Dose (wk 3–4) |
|---|---|---|
| Sit-to-stand (high chair/bed edge, arms crossed or assist) | 2 × 8 | 2 × 12 |
| Wall push-up | 2 × 8–10 | 2 × 12 |
| Band seated row | 2 × 10 | 2 × 12–15 |
| Standing hip extension (hands on counter) | 2 × 8/side | 2 × 12/side |
| Incline plank on counter | 2 × 15 s | 2 × 25 s |
| Rest | 60–90 s, or until breathing allows a full sentence | |

**Strength B:** step-up onto the bottom stair with the handrail · counter push-up · band pulldown · standing calf raise · seated Pallof press.

**Cardio "Gentle Builder" intervals:** warm-up 3 min easy → 6 × (1 min brisk at Z3 "short sentences" / 2 min easy at Z1–2) → cool-down 3 min.

**12-week progression:**

| Phase | Weeks | Cardio | Strength | Intensity | Weekly aerobic min (target) |
|---|---|---|---|---|---|
| Foundation | 1–4 | Intervals 1:2 → 1:1; continuous Z2 10 → 20 min | 2×/wk, 2 × 8–12, ladder rungs 1–3 | Z2, brief Z3 | 60 → 100 |
| Build | 5–8 | Continuous Z2 20 → 30 min; intervals 2 min Z3 / 1 min Z2; add incline walking | 2–3×/wk, 2–3 sets × 10–15, rungs 2–4 (goblet box squat, incline push-up, DB row) | Z2–Z3; introduce Z4 "20 s bursts" ×4–6 if T2 reached and R0–R1 | 100 → 150 |
| Expand | 9–12 | 30–45 min Z2 sessions; 1× "Burst 20s" or 30/60 bike intervals per week | 3×/wk full-body, RIR 2–3 | Z2 base + 1 interval session | 150 → 200+ |
| Beyond (wk 13+) | — | Impact gate test for walk-jog if desired | Upper/lower option | — | 200–300 (weight mgmt) |

**Monitoring:** talk test every interval. Recovery-to-sentence time logged (a key progress metric that users find motivating). Monthly 6-min walk distance and 30-s chair stand. Resting HR trend if a wearable is present.

**Expected results to communicate (honestly):** noticeable improvement in breathlessness for daily tasks within 3–6 weeks. VO₂peak improvements of ~10–20% in 8–12 weeks are typical in deconditioned adults. Weight change depends mostly on nutrition.

#### Persona B — "Snack Starter": 5 min every 2–4 h, 4–5×/day

**Daily template (example 4 snacks plus 1 optional):**

| Slot | Anchor | Snack | Focus |
|---|---|---|---|
| ~09:30 | After breakfast/coffee | Brisk Walk or Stair Burst | Cardio |
| ~12:30 | After lunch | Leg Power (sit-to-stand + calf raises) | Legs + glucose |
| ~15:30 | Afternoon slump | Desk Push/Pull | Upper body |
| ~18:30 | After dinner | Brisk Walk 5–10 min | Glucose, Z2 |
| ~21:00 (optional) | Pre-bed | Mobility Reset | Recovery |

**Weekly:** 5–7 days. Rotate the focus so each pattern gets ≥2 exposures per day. Weekly total ~120–175 min, which meets guidelines.

**Progression:** weeks 1–2 Z2 snacks · weeks 3–4 add one Z3–Z4 vigorous core per day (Stair Burst) · weeks 5–8 vigorous core 2×/day, add load (band → DB), and progress the push/squat ladders · optional bridge to a 10-min session 2×/wk.

**Notifications:** time-window nudges ("Next snack window: 12:15–13:00"), not fixed alarms. A missed snack rolls forward and does not stack. At most 1 reminder per window, and users can snooze for the day. Track "snack streak days" (≥3 snacks per day counts as a full day).

#### Persona C — "10-Minute Routine"

| Day | Format | Example |
|---|---|---|
| Mon | Strength circuit 40/20 × 2 rounds (5 moves) | Goblet/bodyweight squat · push-up rung · row · reverse lunge · plank |
| Tue | Cardio intervals "Burst 20s" | 2 min warm-up · 8 × 20/40 · 2 min cool-down |
| Wed | Mobility flow | 10 min |
| Thu | EMOM 8 | Odd: 8–10 squats · Even: 6–10 push-ups (rung) |
| Fri | Z2 brisk walk / bike | 10 min |
| Sat | Strength circuit (different moves) | Hinge · step-up · pulldown/row · Pallof · calf raise |
| Sun | Rest | |

~60–70 min/wk structured, so encourage 1–2 extra daily walks to reach 150 min. Progress by adding a round (40/20 × 3 → 12–14 min), then rung progression, then a second daily 10-min session.

#### Persona D — "Get in Shape" (30 min, 4–5 d/wk)

| Day | Session (30 min) |
|---|---|
| Mon | **Full-body A:** warm-up 5 · goblet squat 3×10 + DB row 3×10 (superset) · push-up rung 3×AMRAP-2 + RDL 3×10 (superset) · Pallof 2×10/side · cool-down 3 |
| Tue | **Cardio:** "Ramp Up" 25 min (Z1→Z4) or "Steady Burn" Z2 |
| Wed | **Full-body B:** split squat · DB bench/floor press · pulldown/band pulldown · hip thrust · side plank |
| Thu | Active recovery: 20 min walk + 10 min mobility |
| Fri | **Full-body C + finisher:** step-up · OHP · inverted row · farmer carry + 6-min "Tabata-style" (T2+) or 8-min EMOM |
| Sat | Optional Z2 30–45 min (walk, bike, hike, swim) |
| Sun | Rest |

Weekly: ~3 strength sessions (each muscle ~2–3×, ~8–12 sets/muscle/wk), ~90–150 min cardio, 1 interval exposure. Progression: double progression (reps 8→12 then add load), a deload or re-test in weeks 5 and 9, and a second interval session from week 5.

#### Persona E — "Fit & Healthy / Aesthetic Maintenance" (45–60 min, 4–5 d/wk)

| Day | Session |
|---|---|
| Mon | **Upper (strength focus):** bench/DB press 4×6–8 · row 4×6–8 · OHP 3×8–10 · pulldown/pull-up 3×8–10 · lateral raise + face pull 3×12–15 · curls/triceps 2–3×10–15 |
| Tue | **Lower:** squat/trap-bar DL 4×5–8 · RDL 3×8–10 · split squat 3×10 · leg curl 3×10–12 · calf raise 3×12–15 · core |
| Wed | **Zone 2** 45 min + mobility 10 min |
| Thu | **Upper (hypertrophy focus):** incline DB 3×10–12 · chest-supported row 3×10–12 · cable fly · lateral raise · arms |
| Fri | **Lower (hypertrophy) + HIIT:** hip thrust · leg press · leg extension · seated leg curl, then 4×4 or 10×1 bike |
| Sat | Long Z2 / sport / hike 45–90 min |
| Sun | Rest or mobility |

Weekly: 10–16 sets/muscle at 2× frequency, ~150 min Z2 plus 1–2 HIIT sessions (polarized ~80/20), 30–60 min mobility. Optional periodization in 4–6 week blocks (accumulation → intensification → deload).

#### Persona F — Goal-specific variants

| Goal | Template | Key parameters |
|---|---|---|
| **Strength** | 3–4 d: full-body or upper/lower around squat, hinge, press, row, pull | 3–6 reps @ 80–90% 1RM (RIR 1–3), 3–5 sets, rest 2–4 min; accessories 8–12; cardio 2× Z2 for health |
| **Hypertrophy** | 4–6 d: upper/lower or PPL×2 | 10–20 sets/muscle/wk, 6–15 reps (some 15–30), RIR 0–3, rest 1.5–3 min, emphasize lengthened positions (Maeo 2021/2023; Pedrosa 2022) |
| **Endurance** | 4–6 d cardio + 2 d strength | 80/20 polarized; 1 long session; strength 2× (heavy, low volume improves running economy, Rønnestad 2014) |
| **Mobility / longevity** | Daily 10–20 min mobility + 2–3 d strength + balance | Static 30–60 s holds totaling ≥5 min/wk per region, ≥5 d/wk; CARs; full-ROM strength |
| **Older adult (65+) general** | 3 d multicomponent | Strength 2–3 × 10–15 (RIR 3) + power reps once competent + balance 10 min + Z2 walking 150 min/wk |

### 5.4 Personalization Matrix (template selection lookup)

| Capacity tier → / Session format ↓ | T0 | T1 | T2 | T3 | T4 |
|---|---|---|---|---|---|
| Snacks | Z1–Z2 snacks ×3/day, seated/standing | Z2 snacks ×4 | Z2–Z3 + 1 vigorous core/day | 2 vigorous cores/day | Mixed vigorous snacks |
| 10 min | Gentle Builder ×5 d | Circuit 30/30 + walks | 40/20 circuits, Burst 20s | EMOM / Tabata-style | Tabata-style, AMRAP |
| 20–30 min | Persona A | Persona A → D (wk 5+) | Persona D | Persona D + HIIT 2× | Persona D/E |
| 45–60 min | Not offered initially (suggest 2 × 20–30) | 45 min with Z2 dominance | Persona D extended | Persona E | Persona E / goal variants |

**Format guardrail:** if a T0 user selects 60-min sessions, propose 2–3 shorter sessions plus walks instead, with "Why?" copy. They can still override; in that case the 60 min is built mostly from Z1–Z2 work with recovery breaks.

### 5.5 Autoregulation & Progression Engine (behavior instead of settings)

**Post-session feedback (≤5 s):**
1. "How was that?" → 😮‍💨 Too hard · 👍 Just right · 😴 Too easy
2. Optional "Anything hurt?" → body-map tap + 0–10 slider
3. Auto-captured: completion %, skipped exercises, (optional) average/peak HR

**Rules:**

| Signal | Next session adjustment |
|---|---|
| Too easy ×2 consecutive, completion ≥90% | Progress 1 variable (per §3.4 / ladder gate) |
| Just right | Hold, or apply the planned micro-progression (+1 rep or +5% duration) |
| Too hard ×1 | Hold, reduce rounds by 1 |
| Too hard ×2 or completion <70% | Regress: drop one zone or one ladder rung, −20% volume |
| Pain at a joint ≥4/10 | Swap all exercises with that joint stress ≥2 for lateral swaps; pain follow-up next day |
| Same exercise skipped ×2 | Offer a swap (dislike or equipment issue) |
| Missed sessions ≥1 week | "Welcome back" session at ~70% of the last volume, no guilt copy |
| Missed ≥3 weeks | Return to the previous phase's week 1 |

**Double progression (resistance):** given a rep range (e.g., 8–12), when all sets hit the top of the range at the target RIR, increase load (2.5–5%) or move up a rung, and reset to the bottom of the range.

### 5.6 Anti-Bloat UX Architecture — Progressive Disclosure

**Principle:** *the model is elaborate, the surface is simple.* Configuration complexity is absorbed by (1) smart defaults from onboarding, (2) named presets, (3) behavioral feedback, and (4) contextual, just-in-time controls.

**Four disclosure layers:**

| Layer | Who | What they see | Controls |
|---|---|---|---|
| **L0 — Just Start** | Everyone, default | Today card: session name, duration, a single intensity sparkline, "Start". Weekly strip with dots. | 1 button. Long-press a day to move it. |
| **L1 — Swap Chips** | ~40–60% of users occasionally | On the session card: chips for **Duration** (5/10/20/30/45/60), **Feel** (Easy / Steady / Push), **Equipment** (current), **Focus** (Full / Upper / Lower / Cardio / Mobility) | ≤4 chips, each a single-select of 3–6 options. Every change regenerates the session instantly with an "Undo". |
| **L2 — Session Editor** | ~10–20% | Block list (warm-up / main / finisher / cool-down) with exercise swap, set/rep/time edits, preset picker per block ("Tabata-style", "EMOM", "Ramp Up", ...) | Tap a block to edit. Curve shown as a draggable 3–5 point sparkline. |
| **L3 — Expert** | ~2–5% | Raw parameters: work/rest seconds, rounds, zone keyframes, %1RM/RIR, tempo, HR zones from measured HRmax/LTHR, custom splits, periodization blocks | Behind "Advanced" toggles in settings, or unlocked after the user edits in L2 ≥3 times |

**UX principles & rules:**
1. **Every field has a default; no field is required beyond onboarding.** Onboarding is ≤8 screens and ≤90 s, with "Skip" on all optional questions.
2. **Choices per screen ≤5 options** (Hick's law). Group the rest under "More".
3. **Swap, don't configure.** Users replace an exercise or preset rather than editing parameters. Swap suggestions are ranked by same pattern, same muscles, user's equipment, and joint flags.
4. **Show outcomes, not parameters.** A natural-language summary ("25 min · easy start, 6 short pushes, calm finish · knee-friendly") plus a sparkline instead of "intervals 60/120 × 6 Z3/Z1".
5. **Visual intensity curves:** a 5-band colored sparkline for each session and block (Z1 blue → Z5 red, plus a band-height cue for accessibility). It doubles as a live progress bar during the workout.
6. **Contextual controls:** show "Rest between sets" only when a set block is selected. Hide HR zones unless a wearable is connected.
7. **Guardrails, not errors:** an unsafe custom configuration (e.g., Z5 for an R2 user, jump squats with a knee flag) is auto-adjusted with an inline note ("Swapped to box squat for your knees — tap to change") instead of being blocked with a modal. Hard blocks only for R3.
8. **Reversibility:** every modification shows "Reset to plan". Preset provenance is kept.
9. **Feedback is the main configuration:** the post-session 1-tap feedback adapts more than settings ever will. Explain adaptation transparently ("We added a round because the last two felt easy").
10. **Progressive unlocking:** introduce features over time (week 2: swap chips tooltip, week 3: a readiness check, week 4: first re-test, week 6: the preset library). This avoids a feature dump on day 1.
11. **Calendar simplicity:** the default is a week strip (7 dots) colored by session type. The month view and drag-and-drop editor live in L2.
12. **Snack mode UX:** a "next window" card, not a timeline wall. Daily ring: 0–5 snacks.
13. **Language:** plain and friendly ("Steady — you can talk in full sentences"). Technical labels such as "Z2" and "RIR" appear only in L3, or as secondary text.
14. **Accessibility:** large tap targets, voice cues for timers, haptics for interval transitions, a color + pattern intensity scale, and screen-reader friendly exercise steps.

**Onboarding flow (≤8 screens):**
1. Goal (cards) → 2. Age + weight (+ optional height) → 3. "How much time can you give?" (Snacks / 10 / 30 / 60) → 4. Days per week + preferred time → 5. Equipment → 6. Stamina baseline (3 taps, skippable) → 7. Health screen (one screen of yes/no) → 8. Plan preview ("Here's your first week") → Start.

### 5.7 Core Data Model (schema-ready summary)

```ts
type UserProfile = {
  id: string;
  goalPrimary: Goal; goalSecondary?: Goal;
  ageYears: number; weightKg: number; heightCm?: number;
  sessionFormat: 'snacks' | 'min10' | 'min20_30' | 'min45_60';
  daysPerWeek: number; preferredSlots: ('morning'|'midday'|'evening'|'distributed')[];
  bedtimeLocal?: string;            // 'HH:mm', for late-intensity buffer
  equipment: Equipment[];
  capacityTier: 0|1|2|3|4;          // derived; recomputed from tests/feedback
  riskTier: 'R0'|'R1'|'R2'|'R3';
  conditionFlags: ConditionFlag[];  // 'htn','t2d','insulin_or_su','beta_blocker','pregnancy','knee_oa','lbp','osteoporosis','asthma','pem', ...
  jointFlags: { joint: Joint; severity: 1|2|3 }[];
  capabilityFlags: CapabilityFlag[];// 'impact_cleared','overhead_cleared','floor_ok','clearance_confirmed'
  hrMaxMeasured?: number; restingHr?: number;
  intensityDisplay: 'talk' | 'rpe' | 'hr' | 'power';
};

type Exercise = {
  id: string; name: string; aliases: string[];
  pattern: MovementPattern; modality: Modality[]; equipment: Equipment[];
  muscles: { muscleId: MuscleId; level: 'primary'|'secondary'|'stabilizer' }[];
  impact: 0|1|2|3|4;
  jointStress: Partial<Record<Joint, 0|1|2|3>>;
  position: BodyPosition; floorTransition: boolean;
  laterality: 'bilateral'|'unilateral'|'alternating';
  skill: 1|2|3|4|5; cardioDemand: 1|2|3|4|5;
  difficulty: number;               // 1–10, within ladder
  doseType: 'reps'|'time'|'distance'|'calories'|'breaths';
  contraindicationTags: ContraTag[];
  instructions: { setup: string[]; steps: string[]; breathing: string; tempoDefault?: string;
                  mistakes: { mistake: string; fix: string }[]; feelItHere: string; stopIf: string[] };
  media: ExerciseMedia;
  officeSafe: boolean; quiet: boolean; // apartment-friendly (no jumping)
};

type ProgramTemplate = {
  id: string; goal: Goal; format: UserProfile['sessionFormat']; capacityTiers: number[];
  phases: { name: string; weeks: number; weekTemplate: DayTemplate[]; progressionRules: RuleRef[] }[];
};

type DayTemplate = {
  dayIndex?: number;                 // or placement constraints
  slot?: 'morning'|'midday'|'evening'|'distributed';
  sessionKind: 'strength'|'cardio'|'hiit'|'mobility'|'active_recovery'|'rest'|'snacks';
  sessionPresetId?: string;
  snackPlan?: { count: number; minGapMin: number; menuIds: string[] };
  constraints?: { minHoursFromSameMuscle?: number; notBeforeHeavyLegs?: boolean; minHoursBeforeBed?: number };
};

type ScheduledSession = {
  id: string; userId: string; date: string; slotStart?: string;
  session: Session;                  // compiled from preset + personalization
  status: 'planned'|'done'|'skipped'|'moved';
  feedback?: { effort: 'too_easy'|'right'|'too_hard'; completionPct: number;
               pain?: { joint: Joint; score: number }[]; sRpe?: number };
  readiness?: { sleep: 1|2|3; soreness: 1|2|3; energy: 1|2|3; restingHr?: number; hrv?: number };
};

type SafetyRule = {               // declarative rule engine; evaluated at compile time
  id: string;
  when: Predicate;                // e.g. { weightKgGte: 100 } OR { capacityTierLte: 1 }
  enforce: 
    | { kind: 'max_impact'; value: number }
    | { kind: 'max_zone'; value: Zone }
    | { kind: 'exclude_tags'; tags: ContraTag[] }
    | { kind: 'max_supine_sec'; value: number }
    | { kind: 'min_warmup_sec'; value: number }
    | { kind: 'min_cooldown_sec'; value: number }
    | { kind: 'intensity_display'; value: 'talk'|'rpe' }   // e.g. beta-blockers
    | { kind: 'late_intensity_buffer_min'; value: number }
    | { kind: 'weekly_load_increase_max_pct'; value: number };
  userMessage?: string;           // transparent explanation
};
```

**Architectural recommendations:**
- **Rules as data:** safety and progression rules live in a declarative, versioned rule table so exercise scientists can adjust them without code changes, and every adaptation can be explained to the user.
- **Deterministic compilation:** `Profile + Template + Rules + History → ScheduledSession[]` should be a pure function, which makes it testable with persona fixtures (Personas A–F become golden test cases).
- **Content separate from logic:** the exercise library, ladders, presets, and instruction copy are a content repository with editorial review (anatomy accuracy sign-off).
- **Zone as the lingua franca:** every target resolves to a zone, so validation, display, and analytics share one scale.
- **Unit and locale:** kg/lb, cm/ft-in, and 24 h/12 h, all stored in SI.

---

## 6. Evidence Quality Notes & Open Questions

| Claim area | Evidence strength | Caveat |
|---|---|---|
| Volume dose–response for hypertrophy | Strong (multiple meta-analyses) | Diminishing returns and large individual variance at the high end |
| Frequency (volume-equated) | Moderate: small effect | Practical value is in distributing volume |
| Exercise snacks for VO₂ and glucose | Moderate (small RCTs, short durations) | Long-term adherence data limited. VILPA mortality data are observational. |
| Time-of-day effects on adaptations | Moderate: no major difference | Metabolic-timing findings are mostly from small T2D/overweight samples |
| Evening HIIT and sleep | Moderate (meta + large observational wearable data) | Individual variance is high, so personalize via sleep feedback |
| Zone 2 superiority for health | Weak–moderate | It is popular, but evidence doesn't show Z2 beats other moderate intensities for general health. Its real value is tolerability and volume. |
| HIIT safety in cardiac populations | Moderate (supervised rehab settings) | Unsupervised consumer settings are less studied, hence the gating |
| Session-RPE / ACWR injury prediction | Weak for ACWR | Use as a soft signal only |
| Talk test ↔ VT1 | Moderate–strong | Simple, robust, works with medications |
| Joint load multipliers | Strong biomechanics | Individual gait varies |
| Front-loaded vs ramped affect | Moderate (affect/peak-end research) | Effects on long-term adherence are less clear |

**Open product questions for synthesis:**
1. Should weight entry be mandatory? Recommendation: require it (for load and impact logic) but make **display** optional, with a "don't show my weight" option.
2. Wearable integration in the MVP (HealthKit/Health Connect HR) vs talk test only. Recommendation: talk test/RPE first, HR as an enhancement.
3. Illustration pipeline: a 3D rig (scalable, consistent, multiple body types) vs a 2D illustrator (faster to start). Recommendation: a 3D rig with an SVG muscle map.
4. Youth (<18) and pregnancy modules: out of MVP scope, or a gated minimal path?
5. Nutrition: out of scope, but weight-loss goals need honest messaging that diet is the main driver of weight change.
6. Clinical review: engage a licensed exercise physiologist / physiotherapist to sign off on safety rules and ladder gates before launch.

---

## 7. Key References (short form)

- Bull FC et al. 2020. WHO guidelines on physical activity and sedentary behaviour. *BJSM*.
- Garber CE et al. 2011. ACSM position stand: quantity and quality of exercise. *MSSE*.
- Riebe D et al. 2015. Updating ACSM's recommendations for exercise preparticipation health screening. *MSSE*.
- Warburton DER et al. 2011/2023. PAR-Q+ and ePARmed-X+.
- Donnelly JE et al. 2009. ACSM position stand: physical activity for weight loss and regain prevention. *MSSE*.
- Schoenfeld BJ, Ogborn D, Krieger JW. 2016. Effects of resistance training frequency on hypertrophy. *Sports Med*.
- Schoenfeld BJ et al. 2017. Dose–response of weekly resistance training volume and muscle mass. *J Sports Sci*.
- Schoenfeld BJ et al. 2017. Strength and hypertrophy adaptations between low- vs high-load resistance training. *JSCR*.
- Pelland JC et al. 2024. The resistance training dose–response (meta-regression of volume and frequency). *SportRxiv/Sports Med*.
- Refalo MC et al. 2023. Influence of resistance training proximity-to-failure on hypertrophy. *Sports Med*.
- Grgic J et al. 2019. Time-of-day effects on resistance training adaptations: a systematic review/meta-analysis. *Chronobiol Int*.
- Küüsmaa M et al. 2016. Effects of morning vs evening combined strength and endurance training. *APNM*.
- Savikj M et al. 2019. Afternoon vs morning HIIT in type 2 diabetes. *Diabetologia*.
- Stutz J, Eiholzer R, Spengler CM. 2019. Effects of evening exercise on sleep: a systematic review and meta-analysis. *Sports Med*.
- Leota J et al. 2025. Dose–response relationship between evening exercise and sleep. *Nature Communications*.
- Lally P et al. 2010. How are habits formed. *Eur J Soc Psychol*.
- Jenkins EM et al. 2019. Do stair-climbing exercise "snacks" improve cardiorespiratory fitness? *APNM*.
- Islam H, Gibala MJ, Little JP. 2022. Exercise snacks: a novel strategy to improve cardiometabolic health. *Exerc Sport Sci Rev*.
- Stamatakis E et al. 2022. Vigorous intermittent lifestyle physical activity and mortality. *Nature Medicine*.
- Francois ME et al. 2014. Exercise snacks before meals. *Diabetologia*.
- Dunstan DW et al. 2012. Breaking up prolonged sitting reduces postprandial glucose. *Diabetes Care*.
- Reynolds AN et al. 2016. Advice to walk after meals. *Diabetologia*.
- Buffey AJ et al. 2022. Light-intensity walking after meals and glucose: meta-analysis. *Sports Med*.
- Murphy MH et al. 2019. Accumulated vs continuous exercise. *BJSM*.
- Tabata I et al. 1996. Effects of moderate-intensity endurance and HIIT on anaerobic capacity and VO₂max. *MSSE*.
- Helgerud J et al. 2007. Aerobic high-intensity intervals improve VO₂max more than moderate training. *MSSE*.
- Wisløff U et al. 2007. Superior cardiovascular effect of aerobic interval training vs moderate continuous training in heart failure. *Circulation*.
- Gibala MJ et al. 2006; Burgomaster KA et al. 2008. Sprint interval training adaptations. *J Physiol*.
- Gillen JB et al. 2016. Twelve weeks of sprint interval training. *PLoS One*.
- Metcalfe RS et al. 2012. Reduced-exertion HIT. *Eur J Appl Physiol*.
- Little JP et al. 2011. Low-volume HIT in type 2 diabetes. *J Appl Physiol*.
- Gunnarsson TP, Bangsbo J. 2012. The 10-20-30 training concept. *J Appl Physiol*.
- Viana RB et al. 2019. Interval training vs MICT for fat loss: meta-analysis. *BJSM*.
- Wewege M et al. 2017. HIIT vs MICT for body composition in overweight/obese adults. *Obes Rev*.
- Ekkekakis P et al. 2011. The pleasure and displeasure people feel when they exercise at different intensities. *Sports Med*.
- Zenko Z, Ekkekakis P, Ariely D. 2016. Can you have your vegetables and like them too? Peak-end and exercise affect. *J Sport Exerc Psychol*.
- Tanaka H et al. 2001. Age-predicted maximal heart rate revisited. *JACC*.
- Persinger R et al. 2004. Consistency of the talk test for exercise prescription. *MSSE*.
- Foster C et al. 2001. A new approach to monitoring exercise training (session-RPE). *JSCR*.
- Impellizzeri FM et al. 2020. Acute:chronic workload ratio: conceptual issues. *IJSPP*.
- Schumann M et al. 2022. Compatibility of concurrent aerobic and strength training. *Sports Med*.
- Edwards JJ et al. 2023. Exercise training and resting BP: network meta-analysis. *BJSM*.
- Mittleman MA et al. 1993. Triggering of acute MI by heavy physical exertion. *NEJM*.
- Albert CM et al. 2000. Triggering of sudden death from cardiac causes by vigorous exertion. *NEJM*.
- Messier SP et al. 2005. Weight loss reduces knee-joint loads in overweight and obese adults with knee OA. *Arthritis Rheum*.
- Babb TG. 2013. Obesity: challenges to ventilatory control during exercise. *Exp Physiol*.
- Nielsen RO et al. 2014. Excessive progression in weekly running distance and risk of running-related injuries. *JOSPT*.
- Meeusen R et al. 2013. Prevention, diagnosis and treatment of overtraining syndrome (ECSS/ACSM). *MSSE*.
- Dupuy O et al. 2018. Recovery techniques after exercise and DOMS/fatigue: meta-analysis. *Front Physiol*.
- Roberts LA et al. 2015. Post-exercise cold water immersion attenuates strength-training adaptations. *J Physiol*.
- Silbernagel KG et al. 2007. Continued sports activity using a pain-monitoring model in Achilles tendinopathy. *AJSM*.
- Magnusson SP, Kjaer M. 2019. The impact of loading, unloading, ageing and injury on the human tendon. *J Physiol*.
- Fragala MS et al. 2019. Resistance training for older adults: NSCA position statement. *JSCR*.
- Watson SL et al. 2018. LIFTMOR trial. *JBMR*.
- Sherrington C et al. 2019. Exercise for preventing falls in older people. *Cochrane*.
- Byrne C et al. 2016. Ageing, muscle power and physical function. *Sports Med*.
- Behm DG et al. 2016. Acute effects of muscle stretching on performance. *APNM*.
- Afonso J et al. 2021. Strength training vs stretching for improving ROM. *Sports Med*.
- Hayden JA et al. 2021. Exercise therapy for chronic low back pain. *Cochrane*.
- Bannuru RR et al. 2019. OARSI guidelines for non-surgical management of knee/hip OA. *Osteoarthritis Cartilage*.
- ACOG 2020. Physical activity and exercise during pregnancy and the postpartum period. Committee Opinion 804.
- Colberg SR et al. 2016. Physical activity/exercise and diabetes: ADA position statement. *Diabetes Care*.
- Iversen VM et al. 2021. No time to lift? Designing time-efficient training programs. *Sports Med*.
- Maeo S et al. 2021/2023. Hamstrings/triceps hypertrophy with training at long muscle lengths. *MSSE / EJSS*.
- Halperin I et al. 2022. Accuracy in predicting repetitions to task failure: meta-analysis. *Sports Med*.
- Yang J et al. 2019. Push-up capacity and CVD events in male firefighters. *JAMA Netw Open*.
- Mountjoy M et al. 2023. IOC consensus statement on REDs. *BJSM*.

*End of report.*
