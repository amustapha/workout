# Workout Project — Compiled Domain Research & Master Taxonomy

> **Purpose:** Authoritative synthesis of three independent Phase 1 domain research tracks — [claude-research.md](claude-research.md), [gemini-research.md](gemini-research.md), and [openai-research.md](openai-research.md) — reconciled into a single product, exercise-science, data-model, and UX specification.
> **Scope:** General adult fitness (18+). Clinical rehabilitation, pregnancy-specific care, youth (<18), and competitive athletic prep are gated or out of MVP scope. All clinical triage copy, movement anatomy cards, and safety thresholds require licensed exercise-physiologist / clinician sign-off before public launch.

---

## 1. Executive Synthesis: Consensus Across All 3 Tracks

All three independent researchers converged strongly on the following core architectural and exercise-science principles:

1. **Variant-First Movement Library + Directed Progression Graph:** Every teachable exercise is an independent **variant** (e.g., *Chair Sit-to-Stand*, *Goblet Squat*, *Barbell Back Squat*) indexed by biomechanical pattern, equipment, posture, impact tier, joint stress, and floor-transition requirement — linked via progression/regression/lateral-swap edges rather than flat muscle-group lists.
2. **Talk Test & CR-10 RPE Are Primary; Heart Rate Is Secondary:** Age-predicted HRmax (`Tanaka: 208 − 0.7 × age`, SD ±10–12 bpm) is noisy, many users have no wearable, HR lags short intervals (<60s), and beta-blockers invalidate HR targets. Every intensity target must map to a canonical internal zone (`Z1–Z5`) while defaulting user-facing guidance to **plain-language Talk Test + CR-10 RPE** (and **RIR** for resistance).
3. **Composable `Session → Block[] → Segment[]` Engine:** Tabata, 20s bursts, HIIT, SIT, EMOM, AMRAP, circuits, Zone 2, low-to-high ramps, front-loaded tapers, and 5-minute exercise snacks all compile into one unified block-and-curve grammar. Presets are merely saved parameter sets.
4. **Weekly Volume & Consistency Beat Perfect Splits:** Hitting major muscle groups **≥2×/week** (4–9 hard sets/wk for beginners/general fitness; 10–16+ for hypertrophy, capped at ≤8–10 sets/muscle/session) with Full-Body 2–3×/week as the default beginner split outperforms rigid 1×/week body-part splits.
5. **Distributed Micro-Workouts ("Exercise Snacks") Are First-Class:** Both WHO 2020 and US PAG 2018 dropped the 10-minute minimum bout rule. Five-minute bouts every 2–4 hours (4–5×/day) produce meaningful VO₂peak and post-meal glycemic improvements with minimal adherence friction — provided a daily volume budget prevents over-stacking intense bouts.
6. **Time of Day Is Second-Order, With Two Hard Guardrails:** Long-term hypertrophy/strength adaptations are similar across morning and evening; habit consistency matters most. Encode two rules: (a) **morning sessions** get longer warm-ups (+3–5 min) and avoid immediate loaded lumbar flexion upon waking; (b) **vigorous sessions** should finish **≥1–2 h (ideally ≥4 h for sleep-sensitive users) before bedtime**, auto-suggesting Z1–Z2 or mobility late at night.
7. **Deconditioned / Higher-Weight Beginners (107–110 kg) Are Limited by Dyspnea & Impact Load, Not Willpower:** Weight alone never diagnoses fitness, but higher body mass multiplies ground reaction forces (walking ~1.2–1.5× BW; running ~2.5–3× BW; jump landings 4–8× BW = 440–880 kg at 110 kg). Default low-capacity / high-BW starters to `impact ≤ 1`, upright/seated/inclined positions (avoiding supine/prone diaphragmatic compression and rapid floor-to-standing orthostatic transitions), Talk-Test pacing, generous work:rest (`1:2` to `1:3`), and progression in the strict order: **duration → frequency → intensity**.
8. **Mandatory Pre-Participation Triage Before Guided Exertion:** Unexplained breathlessness (especially at rest or during daily tasks like dressing), chest pain, or syncope must route to medical evaluation or emergency action — **never** test breathlessness with a stair test.
9. **Anti-Bloat UX via Progressive Disclosure + Feedback-Driven Autoregulation:** Keep the default screen to one Today card + 1-tap `Start`. Use post-session 1-tap feedback (`Too easy / Just right / Too hard` + optional pain flag) to drive adaptation automatically so >80% of users never need raw parameter editors.

---

## 2. Unique Track Insights & Disagreement Resolution

### 2.1 High-Value Unique Contributions by Track

| Track | Unique Contributions Adopted into Master Spec |
| :--- | :--- |
| **Claude** | • **~90-movement seed library** & fractional-set accounting (Pelland 2024: `primary = 1.0`, `secondary = 0.5`, `stabilizer = 0.0`).<br>• **Physiological specifics for 107–110 kg users:** supine/prone diaphragmatic compression, eccentric stair-descent PF load (climb up, slow/elevator down), thermoregulation, chafing tips, GLP-1 lean-mass preservation.<br>• **Peak-End affect rule** (Zenko 2016) supporting front-loaded high-to-low tapers for adherence.<br>• **Isometric BP protocol** (Edwards 2023 *BJSM*), **Silbernagel pain-monitoring model** (≤5/10 if back to baseline next morning), **CWI warning** (cold plunge blunts hypertrophy), and **Week-1 60–70% calibration rule**.<br>• **Declarative `SafetyRule` table** as versioned data. |
| **Gemini** | • **Clean 13-pattern biomechanical taxonomy** and concise **4-rung (`L0–L3`) progression ladder** per pattern.<br>• **Visual "Energy Shape" intensity-curve picker** (5 intuitive sparkline cards) + **live muscle-balance mini-map** in Layer 2 customization.<br>• **Contextual, non-nagging inline nudges** (1-tap swap badges for late-night HIIT, back-to-back leg days, high-impact swaps).<br>• **Concrete 5-input <45s onboarding** with clear deterministic scaling table. |
| **OpenAI** | • **6-state `SafetyDecision` clinical triage** (`unknown / emergency / urgent / review / restricted / eligible`) with offline/no-login emergency screen and explicit **"out of breath quickly" branching**.<br>• **Variant-as-teachable-unit contract** (never reuse a standing animation for a seated variant; distinct `T` = tissue lengthened for mobility vs `P`/`S` active muscles; honest "pulling gap" disclosure when user has no anchor/band; never suspend body weight from doors/tables).<br>• **Strict separation of Prescription, Calendar `Occurrence` (timezone/DST-safe), and Observed `Result`** — counting only *actual* moderate/vigorous active minutes (never crediting whole timers or lifting rest).<br>• **Deterministic compiler invariants** (never silently compress rest; never auto-start next interval after an unexpected pause; equipment weight-rating checks).<br>• **10-case golden release test suite** & updated 2025–2026 citations (2026 ACSM 137-review overview, 2026 BJSM exercise-snacks review, 2025 *Nature Communications* evening-sleep study, 2025 Zone 2 consensus). |

### 2.2 Reconciled Disagreements

| Topic | Divergence Across Tracks | Reconciled Decision & Rationale |
| :--- | :--- | :--- |
| **Weight Threshold vs. Capability Gating** | Gemini uses a hard `weightKg >= 95` trigger; Claude uses `weightKg >= 100 || BMI >= 35 || T0/T1`; OpenAI warns that weight alone never predicts fitness (108 kg trained ≠ 108 kg sedentary). | **Decouple Safety/Capacity from Weight.** Use *capacity tier (`T0–T1`)* and *safety triage* to set intensity/cardio ceilings. Use *weight + optional height (BMI)* **only** to (a) require an explicit Impact Gate check before unlocking `impact >= 2` for unconditioned/high-BW starters, and (b) surface equipment weight-rating & joint-comfort reminders. A trained 108 kg user (`T3+`, `impact_cleared`) is never artificially capped. |
| **UX Disclosure Depth** | Gemini proposes **3 layers** (Zero-Config, Guided Customize, Pro Studio); Claude proposes **4 layers** (`L0` Just Start, `L1` Swap Chips, `L2` Session/Block Editor, `L3` Expert Parameters). | **Adopt Claude's 4-layer model (`L0–L3`) enriched with Gemini's visual sparklines & live muscle mini-map in `L2`.** Separating 1-tap Swap Chips (`L1`: Duration / Feel / Equipment / Focus) from the Block/Calendar Editor (`L2`) keeps ~50% of casual tweakers out of full editors while preserving clean escalation to `L3` Pro controls. |
| **Muscle Ontology Granularity** | Gemini uses **18 regions**; Claude uses **16 UI display groups + ~45 anatomical IDs**; OpenAI adds a distinct **`T` (target tissue lengthened)** role for mobility. | **Two-tier ontology + `T` role.** Store ~45 anatomical `muscleId`s mapped 1:1 to **18 canonical UI display groups** (so both simple muscle maps and precise volume/anatomy tooltips work seamlessly). Support four roles: `primary` (1.0 set), `secondary` (0.5 set), `stabilizer` (0.0 set), and `target_tissue` (`T`, mobility only). |
| **Primary Illustration Camera Angle** | Claude recommends **Sagittal (90°)** primary for squats/hinges/pushes + Frontal secondary; Gemini recommends **3/4 Isometric (45°)** primary + Lateral secondary; OpenAI specifies **Front 3/4 + pattern-specific mandatory second view**. | **Adopt Front 3/4 (45°) default + mandatory pattern-specific orthographic second view** (True Side 90° for squat/hinge/plank/push; Frontal 0° inset for knee tracking; Rear 3/4 for rows/pulldowns; Elevated 30° for rotations). This gives immediate spatial readability on mobile while preserving exact clinical alignment checks. |
| **Color Coding on Muscle Maps** | Claude uses Red (`primary`) + Light Red hatch (`secondary`); Gemini uses Vermilion (`primary`), Amber (`secondary`), Slate Blue (`stabilizer`); OpenAI uses Vermilion `#B83A16` solid (`P`), Blue `#1765A3` diagonal hatch (`S`), Violet `#7042A1` dotted (`T`). | **Adopt OpenAI's colorblind-safe multi-channel palette** (`P` solid `#B83A16` / `#E5484D`, `S` diagonal-hatch `#1765A3`, `T` dotted outline `#7042A1`, `stabilizer` optional muted outline in detail view) + mandatory text badges (`P/S/T`). Never rely on hue alone; reserve bright red UI icons strictly for safety/stop actions. |
| **Active Recovery Claims** | Claude & Gemini cite Dupuy 2018 (active recovery eases subjective DOMS); OpenAI cautions not to promise faster tissue repair. | **Frame active recovery accurately:** recommend 15–30 min Z1–Z2 movement/mobility as an *optional* day that eases stiffness and builds circulation/habit without promising accelerated tissue repair — and always allow converting an active-recovery day to full rest. |
| **Counting Weekly Aerobic Minutes** | Claude & Gemini sum session/snack durations roughly; OpenAI insists on counting *only* active time spent at moderate/vigorous effort (`moderate + 2 × vigorous`), never total timer duration. | **Adopt OpenAI's strict accounting.** Display both `Elapsed Time` (for scheduling) and `Active Aerobic Minutes` (moderate + 2× vigorous, excluding warm-up/cool-down/lifting rest) toward WHO 150–300 min targets. |

---

## 3. Master Domain Specification (All 5 Pillars)

### Pillar 1: Movement Library, Muscle Map & Visual Contract

#### 1.1 Biomechanical Movement Patterns (13 Canonical Patterns)
`squat` · `hinge` · `lunge` · `push_h` · `pull_h` · `push_v` · `pull_v` · `core_anti_ext` · `core_anti_rot` · `core_anti_lat` · `carry_loco` · `cardio_cyclic` · `mobility` (plus `balance` tag for 65+ multicomponent plans).

#### 1.2 Canonical 18 UI Muscle Groups (backed by ~45 Anatomical IDs)
* **Lower:** `quadriceps`, `hamstrings`, `glutes` (`glute_max`, `glute_med_min`), `hip_flexors_adductors`, `calves_shins` (`gastrocnemius`, `soleus`, `tibialis_anterior`)
* **Upper Push:** `chest`, `front_shoulders`, `side_shoulders`, `triceps`
* **Upper Pull:** `lats`, `upper_back_traps`, `rear_shoulders`, `rotator_cuff`, `biceps`, `forearms_grip`
* **Trunk:** `abs_obliques`, `lower_back`, `diaphragm_breathing`

#### 1.3 Impact Tier & Modality Classification
* **Equipment Tiers:** `BW` (bodyweight / chair / wall), `MIN` (dumbbells, kettlebell, bands, mat, step), `GYM` (barbells, cables, machines, ergometers, pool). *Safety rule: never instruct users to hang body weight from household doors or unstable furniture; if `BW`-only with no pull anchor, substitute wall/prone W-squeezes and transparently flag `loaded_pull` as uncovered.*
* **Impact Tiers:**
  * `0` — Zero impact (seated, supine, cycling, swimming, rowing, arm ergometer)
  * `1` — Low impact / grounded (flat/incline walking, chair sit-to-stand, step-ups, wall/incline push-ups, elliptical, sled push)
  * `2` — Moderate impact / dynamic loaded (lunges, kettlebell swings, brisk jogging, heavy axial barbell lifts)
  * `3` — High impact / plyometric (jumping jacks, jump squats, burpees with jump, running intervals, box jumps — **strictly behind Impact Gate**)

#### 1.4 Seed Movement Ladders (4-Rung Progression / Regression Graph)

| Pattern | Rung 0 (Supported / High-Safety) | Rung 1 (Beginner) | Rung 2 (Intermediate) | Rung 3 (Advanced) |
| :--- | :--- | :--- | :--- | :--- |
| **Squat** | High Chair Sit-to-Stand (hand-assisted) | Box Squat (parallel) / Leg Press | Bodyweight / Goblet Squat | Barbell Squat / Bulgarian Split Squat |
| **Hinge** | Supine Glute Bridge / Wall-Tap Hinge | Elevated KB Deadlift / Dowel Hinge | Dumbbell RDL / Hip Thrust | Trap-Bar or Barbell DL / KB Swing |
| **Lunge** | Supported Weight Shift / 10 cm Step-Up | Static Split Squat (rail support) | Reverse Lunge (BW/DB) / 25 cm Step-Up | Walking Lunge / RFESS |
| **Horiz. Push** | Wall Push-Up (60°) | Counter/Bench Incline Push-Up / Machine Press | Floor Push-Up / DB Floor or Bench Press | Feet-Elevated / Weighted Push-Up / BB Bench |
| **Horiz. Pull** | Light Seated Band Row / Standing W-Squeeze | Chest-Supported Machine/DB Row | One-Arm DB Row / Seated Cable Row / High Inverted Row | Low/Feet-Elevated Inverted Row / Pendlay Row |
| **Vert. Push** | Seated Wall Slide (unloaded) | Seated Light Band or Neutral-Grip DB Press | Half-Kneeling DB OHP / Landmine Press | Standing DB/BB OHP / Pike Push-Up |
| **Vert. Pull** | Seated Band Lat Pulldown | Cable Lat Pulldown / Scapular Pull-Up | Band-Assisted Pull-Up / Eccentric Pull-Up | Strict / Weighted Pull-Up |
| **Core** | Supine Brace + Heel Slide / Wall Plank | Bent-Knee Dead Bug / Bench Incline Plank / Seated Pallof | Full Dead Bug / Forearm Plank / Standing Pallof / Suitcase Carry | Ab-Wheel Rollout / Side Plank Leg Lift / Body Saw |
| **Cardio** | Seated March / Recumbent Bike Z1–Z2 / Arm Ergometer | Flat Walk / Water Walk / Step-Touch | Incline Walk / Elliptical / Rower / Shadow Boxing | Walk-Jog Intervals (Impact Gate) / Running / Air Bike HIIT |
| **Mobility / Balance** | Seated Cat-Cow / Seated Thoracic Turn / Semi-Tandem Hold | Knee-to-Wall Ankle Rock / Standing Hip-Flexor Stretch / Tandem Stance | 90/90 Hip Switches / Open-Book / Supported Single-Leg Balance | World's Greatest Stretch / Shoulder CARs / Dynamic Single-Leg |

*Full ~90-movement catalog with exact anatomical muscles, tempos, breathing, and mistakes is preserved in [claude-research.md §1.3](claude-research.md), [gemini-research.md §1.4](gemini-research.md), and [openai-research.md §1.2–1.4](openai-research.md).*

#### 1.5 Illustration & Accessibility Production Contract
* **Keyframes:** Minimum 3 frames per variant (`Setup` → `Peak/Critical Point` → `Finish`), plus 1 labeled `✕ Common Mistake` inset for rungs ≥1; cyclic moves show 4 gait/crank phases; holds show entry, breathing hold, and safe exit. Optional 2–4s looping animation with `prefers-reduced-motion` manual frame stepping.
* **Camera Angles:** Fixed scale, ground plane, and equipment. Front 3/4 (45°) primary + mandatory orthographic second view per pattern (side 90° for spine/depth, front 0° for knee tracking, rear 3/4 for scapular path, elevated 30° for rotation).
* **Muscle Map SVG:** Front + Back silhouettes driven by `muscleRoles[]`. Multi-channel encoding: `P` solid vermilion (`#B83A16`), `S` diagonal-hatched blue (`#1765A3`), `T` dotted violet (`#7042A1`), `stabilizer` muted dotted outline (detail view only), plus explicit `P/S/T` text labels and screen-reader alt text.
* **Representation:** Maintain ≥3 body types (including **higher-weight** and **older** figures) and seated variants. **Never reuse a standing animation for a seated substitution.** Pipeline recommendation: rigged 3D mannequin exported to clean vector/flat-shaded frames + data-driven SVG muscle overlay.

---

### Pillar 2: Weekly Calendar, Splits, Rest Days & Time-of-Day Science

#### 2.1 Weekly Targets & Volume Accounting
* **Public-Health Anchor (WHO 2020 / ACSM):** Build gradually toward **150–300 min/wk moderate** or **75–150 min/wk vigorous** aerobic minutes (`moderate + 2 × vigorous`), plus **≥2 days/wk** all-major-muscle resistance training, plus **≥3 days/wk** balance + strength for adults 65+. For deconditioned starters, 60–90 min/wk already yields measurable VO₂peak gains.
* **Resistance Volume:**
  * Beginners / General Fitness: **4–9 hard sets/muscle/wk** across 2×/wk (starting at 1–2 sets/exercise in Week 1).
  * Hypertrophy: **10–16+ hard sets/muscle/wk** across 2–3×/wk (cap single-session per-muscle sets at **≤8–10**; stop 1–3 RIR).
  * Maintenance: ~⅓ of build volume preserves strength/size if intensity is maintained.

#### 2.2 Split Selection & Recovery Rules
* **Default Beginner / Time-Poor / High-BW Split:** **Full-Body 2–3×/wk** (e.g., Mon/Wed/Fri or Mon/Thu) + Zone 2 / Active Recovery on non-lifting days.
* **Intermediate (4 days, 30–60 min):** **Upper / Lower** + 1–2 Cardio/Mobility days.
* **Advanced (5–6 days, 45–60 min):** **Upper/Lower + Polarized Cardio** or **6-day PPL** (avoid 3-day PPL due to 1×/wk frequency).
* **Recovery Invariants:**
  * **≥48 h** between demanding sessions for the same muscle group (**≥72 h** after novel eccentric work or in older/slower-recovering users).
  * **≥1 full rest day/wk** for everyone (**≥2/wk** for T0–T1 beginners and 65+ starters).
  * **Never >2 consecutive hard days** for beginners (≤3 for trained).
  * **HIIT cap:** 0 in Weeks 1–3 for T0–T1; max **1–2×/wk** for most users (3× max for athletes), separated by ≥48 h and never placed the day before heavy legs.
  * **Missed-day rule:** Rotate forward or drop accessories — **never** double tomorrow's workload.
  * **Concurrent training:** Put priority strength first in combined sessions, or separate hard strength and hard cardio by ≥6 h / different days. Zone 2 is compatible almost anywhere.

#### 2.3 Circadian / Time-of-Day Rules
* **Morning (first 45–60 min after waking):** Lower core temperature & hydrated spinal discs → auto-add **+3–5 min warm-up**, use a `low_to_high_ramp`, and avoid immediate heavy loaded spinal flexion.
* **Midday (11:30–14:30):** Ideal for 10–30 min sessions and post-lunch glycemic walks/snacks.
* **Afternoon / Early Evening (16:00–19:30):** Peak core temperature, strength, and power → optimal for heavy lifts, PRs, and HIIT.
* **Late Evening (within 1–2 h of bedtime; 4 h for sleep-sensitive / high-strain):** Auto-suggest `steady_low` (Z1–Z2) or `mobility` and nudge against vigorous HIIT/SIT (Stutz 2019; Leota 2025 *Nat Commun*), while preserving user override within safety limits.

#### 2.4 Exercise Snacks & Session Formats
* **5-Min Exercise Snacks (4–5×/day, every 2–4 h):** Default anchors `08:00, 11:00, 14:00, 17:00` (+ optional `20:00` gentle mobility), shiftable to user schedule & post-meal windows. Persist a **daily volume budget** across snacks (rotate Cardio / Legs / Upper Push-Pull / Core / Mobility; never fire near-failure squats 5×/day). Office-safe & quiet flags default on. Missed reminders roll forward without stacking.
* **Session Duration Reflow:**
  * `5 min`: 30–60s ease-in → 3–4 min single focus → 30–60s reset.
  * `10 min`: 1.5–2 min prep → 6–7 min focused block (EMOM / superset / bursts) → 1–1.5 min cooldown.
  * `30 min`: 4–5 min RAMP warm-up → 20–22 min main (supersets / circuit / Z2 / intervals) → 3–5 min cooldown.
  * `60 min`: 8–10 min warm-up → 40–45 min main (compound strength + accessory + optional conditioning) → 5–8 min cooldown/mobility.

---

### Pillar 3: Interval, Bout & Intensity-Curve Design

#### 3.1 Canonical 5-Zone Intensity Bridge

| Zone | User Label | CR-10 RPE | Talk Test (Default Cue) | %HRmax (ACSM/Tanaka) | %HRR | Strength RIR | Primary Use |
| :---: | :--- | :---: | :--- | :---: | :---: | :---: | :--- |
| **Z1** | Easy / Recovery | 1–2 | Sing / effortless full paragraphs | 50–63% | 30–39% | 5+ | Warm-up, cooldown, mobility, active recovery |
| **Z2** | Steady / Conversational | 3–4 | Full sentences, mild breath awareness | 64–76% | 40–59% | 3–4 | Aerobic base (VT1), stamina stabilization, 80% polarized base |
| **Z3** | Brisk / Tempo | 5–6 | Short phrases (5–8 words) | 77–83% | 60–69% | 2–3 | Tempo, ramp middle, beginner brisk bursts |
| **Z4** | Hard / Threshold | 7–8 | 2–3 words at a time | 84–94% | 70–89% | 1–2 | Aerobic HIIT (4×4, 10×1, 20/10 intervals) |
| **Z5** | All-Out / Sprint | 9–10 | Cannot speak | ≥95% (HR lags) | ≥90% | 0 | SIT / REHIT (trained, bike/rower preferred; opt-in only) |

#### 3.2 Protocol Selection & Guardrails
* **Beginner Bursts (`20s brisk / 40–100s easy` × 6–10 @ Z3):** Entry interval format for deconditioned/high-BW users; preserves ventilatory comfort.
* **Zone 2 Steady-State (15–60 min @ Z2):** Foundational aerobic volume; sustainable 4–6×/wk.
* **Aerobic HIIT (`10 × 1 min / 1 min` or `Norwegian 4×4 min / 3 min` @ Z4):** High VO₂max stimulus; unlock only after aerobic base (`T2+`), progressing `4×1 → 4×2 → 4×4`.
* **Tabata-Style `20/10 × 8` (4 min @ Z4):** Never label consumer workouts "true Tabata" (170% VO₂max); require `T2+` and adequate warm-up; not for breathless beginners.
* **REHIT / SIT (`2–3 × 20s` all-out in 10 min cycling):** Time-efficient for fit users on stationary bike; never auto-prescribed to unscreened/beginner users.
* **EMOM / E2MOM:** Self-limiting density; require ≥15–20s rest per minute; auto-scale reps down if rest disappears.
* **AMRAP:** Only simple, low-injury movements; cap at ≤10–12 min for beginners; hide competitive leaderboards by default.
* **Isometric BP Protocol (`4 × 2 min` wall sit or handgrip / 1–2 min rest, 3×/wk):** Optional add-on for cleared hypertension users (no Valsalva).

#### 3.3 Five Core Intensity Curves ("Energy Shapes")
1. **Steady Low (`flat`):** `Z1 → Z2 → Z1`. Best for base building, recovery, and low-stress habits.
2. **Gentle Ramp (`ramp_up`):** `Z1 → Z2 → Z3 → brief Z4 → Z1`. Best for mornings, stiff joints, older adults, and deconditioned starters.
3. **Hard Start → Easy Finish (`taper_down`):** `Thorough Warm-Up (Z1–Z2) → Hard Strength/Interval Block (Z4) → Steady Z2 Taper → Z1`. Protects lifting/interval quality while fresh AND leverages the Peak-End affect rule for higher enjoyment & evening calm. *Never starts cold.*
4. **Wave / Bursts (`wave_intervals`):** Alternating `Z3–Z4` peaks and `Z1–Z2` valleys. Accumulates higher aerobic output with full breath recovery.
5. **Balanced Pyramid (`pyramid`):** `Z1 → Z2 → Z3–Z4 → Z2 → Z1`. Ideal for 30-min standalone conditioning.

---

### Pillar 4: Safety, Side Effects & Contraindications

#### 4.1 Six-State Pre-Participation Triage (`SafetyDecision`)
Run a concise 8-question ACSM/PAR-Q+ screen before the first guided session (and whenever symptoms change):

| State | Trigger | Mandatory App Behavior |
| :--- | :--- | :--- |
| **`emergency`** | Chest pain/pressure/radiating pain, severe breathlessness at rest, blue/gray lips, syncope/collapse, confusion, new stroke signs | **Hard Stop.** Show localized emergency call action without login; disable timers & resume. |
| **`urgent`** | New/suddenly worsening breathlessness, coughing blood, unilateral calf swelling + dyspnea, new symptomatic palpitations | **Hard Stop.** Direct to urgent clinical assessment; escalate to emergency if severe. |
| **`review`** | Unexplained breathlessness at rest/dressing/slow flat walk, orthopnea (trouble breathing lying flat), unexplained dizziness, exertional chest discomfort, ankle swelling | Pause generated workouts & fitness tests until medically assessed. Allow explicit "clinician cleared" unlock. |
| **`restricted`** | Known CV/metabolic/renal disease (inactive), acute illness/fever, recent surgery, current injury, BP ≥180/110, PEM/post-COVID fatigue, pregnancy (MVP-gated) | Defer affected training or cap strictly at `Z2–Z3 / RPE ≤ 6` with medical clearance notice; enforce no-Valsalva & RPE-only mode for beta-blockers. |
| **`eligible`** | Clear screen; ordinary exertion breathlessness that settles quickly | Full personalized generation scaled by `capacityTier` and `jointFlags`. |
| **`unknown`** | Screen skipped | Allow browsing library only; prompt brief screen before starting guided workouts. |

#### 4.2 Higher-Weight / Low-Stamina Safety Rules (107–110 kg Profile)
* **Critical Dyspnea Branch:** First distinguish *ordinary deconditioning* (winded hurrying/stairs, settles in 1–2 min) from *pathological dyspnea* (winded at rest/dressing → `review`).
* **Biomechanical Protections:** Lock `impact <= 1` until passing the **Impact Gate** (≥8 weeks conditioning + 30 min pain-free brisk walk 3×/wk + 20 single-leg calf raises + 10 single-leg chair stands + 30s single-leg balance + 0 joint flags).
* **Position & Orthostatic Rules:** Default to upright, seated, or inclined positions; limit supine to ≤60s (head elevated) and avoid prone; **never alternate floor and standing moves inside a circuit**; mandate ≥2–5 min gradual cooldown + 10–20s seated pause before standing.
* **Stair & Knee Rule:** Climbing up is low-impact (~1.2× BW GRF), but descending is high eccentric patellofemoral load (~3.5–4.5× BW knee compressive force) — cue handrail descent or elevator down early on.
* **Breathing & Comfort:** Teach **pursed-lip breathing** (inhale 2–3s nose, exhale 4–5s pursed lips) during rest intervals; monitor *time-to-full-sentence recovery* (must return within ~2 min); cue cooling/hydration and sturdy weight-rated chairs/equipment.

#### 4.3 Age-Scaled Recovery & Tendon Rules
Tendons adapt **2–3× slower** than cardiovascular stamina and muscle. Never multiply recovery days blindly by age, but enforce progressive guardrails:
* **40–59:** +2–4 min warm-up; cap weekly impact/volume ramp at **≤10%**; ≥48 h between HIIT sessions.
* **60–65+:** 8–12 min warm-up; **≥2–3×/wk supported balance** + **2–3×/wk resistance** (including controlled fast-concentric power once competent); avoid loaded spinal flexion if osteoporotic; cap weekly volume ramp at **≤5–10%**; 2 full rest days/wk initially.

#### 4.4 Red Flags, DOMS vs. Injury & Pain-Monitoring Model
* **In-Session Emergency Red Button (always 1 tap away):** Chest pain, disproportionate dyspnea, dizziness/pre-syncope, palpitations, sharp/popping joint pain.
* **Rhabdomyolysis Red Flag:** Severe unexpected muscle pain/swelling + dark/tea-colored urine 24–72 h post-workout → immediate medical care.
* **DOMS vs. Injury:** Diffuse, symmetric, dull ache peaking 24–72 h that eases with warm-up = normal DOMS (offer light active recovery). Sharp, localized, asymmetric, swelling, or worse with load = injury (auto-swap joint-offending exercises).
* **Silbernagel Pain-Monitoring Rule (flagged joints):** Pain ≤2/10 = proceed; 3–5/10 = proceed cautiously if back to baseline next morning; >5/10 or worse next morning = auto-regress/swap.
* **Deload Trigger:** If 2+ readiness signals drop or session-RPE spikes +2 at normal loads across 2+ sessions, suggest a 5–7 day deload (−30–40% volume, Z1–Z2 only).

---

### Pillar 5: Goal-to-Routine & Persona Matrix

> **Week-1 Calibration Rule:** All new users run Week 1 at **60–70% of template volume** to prevent week-1 burnout/DOMS. Two consecutive `"Too easy"` ratings auto-advance immediately.

| Persona | Profile & Safety Defaults | Weekly Calendar | Starting Session Blueprint | 8–12 Week Progression Path |
| :--- | :--- | :--- | :--- | :--- |
| **A. Stamina Stabilizer (107–110 kg, Low Stamina)** | `T0–T1`, `impactCap = 1`, `RPE ≤ 5`, `noFloorTransitions = true`, `curve = low_to_high_ramp` | **3×** Structured (M/W/F) + **2×** Easy Walk/Bike (Tu/Sa) + **2×** Rest (Th/Su) | **Wk 1 (15–22 min):** 3–4m Z1 prep → `6–10 × (20s brisk / 40–60s easy)` seated march, recumbent bike, or flat walk (full sentences) → 2 rounds × 3 supported moves (High Chair Sit-to-Stand, Wall Push-Up, Band Row, 60–90s rest) → 3m Z1 cooldown + pursed-lip breathing. | **Wk 1–4:** Build continuous Z2 from 5→15–20m; intervals `20/40 → 30/30`.<br>**Wk 5–8:** 20–30m Z2 + 2–3×/wk strength (Box Squat, Counter Push-Up, DB Row).<br>**Wk 9–12:** 150–200 min/wk Z2 + 1× low-impact 20s bursts. Impact Gate unlock only after Wk 8–12. |
| **B. Exercise-Snack Starter (5 min × 4–5/day)** | Desk worker / busy schedule, `officeSafe = true`, daily volume budget | **5–7 d/wk**, 4–5 slots spaced 2–4 h (`08:00 / 11:00 / 14:00 / 17:00` + opt `20:00`) | **08:00:** Mobility + Squats/Bridges (5m)<br>**11:00:** Desk Push/Pull (Counter Push-Up + Band Row, 5m)<br>**14:00:** Post-Lunch Brisk Walk / Stair Ascent (5m)<br>**17:00:** Hinge + Core/Posture (5m)<br>**20:00:** Evening Wind-Down Mobility (Z1, 5m) | Start 2–3 snacks/day if new → 4–5/day (120–175 min/wk). Wk 3–4 add 1×/day Z3–Z4 burst core (e.g., 3×20s brisk stairs); Wk 5–8 add band/DB load or 2×/wk 10-min bridge sessions. |
| **C. 10-Min Short Routine** | Time-crunched starter, `BW` or `MIN` (DBs/bands) | **5 d/wk** (M Lower, Tu Upper, W 20/40 Bursts, Th Hinge/Core, F Circuit) + **2×** Walk/Rest | `1.5–2m` dynamic prep → `6.5–7m` EMOM or `40s/20s` 2-exercise superset (RPE 6–7) → `1–1.5m` nasal cooldown. | Add +1 clean rep/min within clock → progress movement rung → add 2nd daily 10-min walk to reach WHO 150 min/wk. |
| **D. 30-Min "Get in Shape"** | `T2`, balanced fat loss, strength & cardio | **3×** Full-Body Strength (M/W/F) + **2×** Cardio/Recovery (Tu Ramp/Z2, Th Walk+Mob) + opt Sa Z2 + Su Rest | `4–5m` prep → `20m` non-competing supersets (Goblet Squat + DB Row; Push-Up + RDL; Pallof; 3×8–12 @ 2–3 RIR) + optional 5m finisher → `3–5m` cooldown. | Double progression (8→12 reps then +2.5–5% load); Wk 5 add 1×/wk `20/40` or `10×1` interval day; deload Wk 5/9 as needed. |
| **E. 60-Min "Fit & Healthy" / Aesthetic** | `T3+`, gym or full home setup, longevity + physique | **4–5 d/wk:** M Upper Str · Tu Z2 (45m) + Mob · W Lower Str · Th Rest · F Upper/Lower Hyp + Norwegian 4×4 · Sa Long Z2 · Su Rest | `8–10m` prep → `40–45m` compound strength (3–4×6–10) + accessories (10–16 sets/muscle/wk) + polarized 80/20 cardio → `5–8m` mobility. | 4–6 wk mesocycles (accumulation → intensification → deload); progress 4×4 intervals & compound loads. |
| **F. Specialist Archetypes** | Strength / Hypertrophy / Endurance / Mobility / 65+ | • **Strength:** 3–4× (3–6 reps @ 80–90% 1RM, 2–3m rest) + 2× Z2<br>• **Hypertrophy:** 4–6× U/L or PPL (10–20 sets/muscle, 6–15 reps, 0–3 RIR)<br>• **Endurance:** 4–6× 80/20 cardio + 2× low-vol heavy strength<br>• **Mobility / 65+:** Daily 10–15m mobility/balance + 2–3× strength + power reps | Tailored from same block/ladder primitives with age & safety rules applied automatically. | Progress one dimension at a time (volume → load → complexity); monthly optional functional re-tests (30s chair stand, 6-min walk). |

---

## 4. Unified Data Model & Configuration Schema

Separates **immutable versioned definitions** (`MovementVariant`, `ProgramTemplate`, `SafetyRule`), **scheduled calendar state** (`WeekPlan`, `Occurrence`), and **append-only observed telemetry** (`SessionResult`, `Adaptation`). All internal units are SI (`seconds`, `kg`, `cm`).

```ts
// ==================== 1. USER PROFILE & SAFETY ====================
export type SafetyState = 'unknown' | 'emergency' | 'urgent' | 'review' | 'restricted' | 'eligible';
export type CapacityTier = 0 | 1 | 2 | 3 | 4; // T0 very low .. T4 trained
export type Zone = 1 | 2 | 3 | 4 | 5;

export interface UserProfile {
  id: string;
  goalPrimary: 'stamina' | 'get_in_shape' | 'lose_weight' | 'strength' | 'hypertrophy' | 'mobility' | 'fit_healthy';
  goalSecondary?: UserProfile['goalPrimary'];
  ageYears: number;
  weightKg: number;
  heightCm?: number;
  displayWeight: boolean; // default false on daily screens
  preferredUnit: 'metric' | 'imperial';
  sessionFormat: 'snacks_5m' | 'short_10m' | 'standard_30m' | 'extended_60m';
  daysPerWeek: number;
  preferredWindows: Array<'morning' | 'midday' | 'afternoon' | 'evening' | 'distributed'>;
  bedtimeLocal?: string; // "23:00"
  timezone: string;      // IANA e.g. "Europe/Berlin"
  equipment: string[];
  capacityTier: CapacityTier;
  jointFlags: Array<{ joint: 'knee' | 'ankle' | 'hip' | 'lumbar' | 'shoulder' | 'wrist'; severity: 1 | 2 | 3 }>;
  conditionFlags: Array<'htn' | 't2d' | 'beta_blocker' | 'knee_oa' | 'lbp' | 'osteoporosis' | 'asthma' | 'pem' | 'pregnancy'>;
  capabilityFlags: Array<'impact_cleared' | 'overhead_cleared' | 'floor_ok' | 'clinician_cleared'>;
  intensityDisplay: 'talk' | 'rpe' | 'hr'; // forced to 'talk'|'rpe' if beta_blocker
  hrMaxMeasured?: number;
  restingHr?: number;
}

export interface SafetyDecision {
  state: SafetyState;
  assessedAt: string;
  policyVersion: string;
  maxImpactTier: 0 | 1 | 2 | 3;
  maxZone: Zone;
  excludedTags: string[];
  noRapidFloorTransitions: boolean;
  lateVigorousBufferMin: number; // default 120, 240 if sleep-sensitive
  reassessOnChange: boolean;
}

// ==================== 2. MOVEMENT VARIANT & GRAPH ====================
export interface MovementVariant {
  id: string;
  version: number;
  name: string;
  pattern: string; // one of 13 canonical patterns
  equipmentTier: 'BW' | 'MIN' | 'GYM';
  requiredEquipment: string[];
  impactTier: 0 | 1 | 2 | 3;
  difficultyScore: number; // 1..10
  posture: 'standing' | 'seated' | 'supine' | 'prone' | 'quadruped' | 'kneeling' | 'side_lying';
  requiresFloorTransition: boolean;
  laterality: 'bilateral' | 'unilateral' | 'alternating';
  jointStress: Partial<Record<'knee' | 'ankle' | 'hip' | 'lumbar' | 'shoulder' | 'wrist', 0 | 1 | 2 | 3>>;
  contraindicationTags: string[];
  muscleRoles: Array<{
    muscleId: string;
    displayGroup: string; // one of 18 canonical UI groups
    role: 'primary' | 'secondary' | 'stabilizer' | 'target_tissue';
  }>;
  instructions: {
    setup: string[];
    steps: string[];
    breathing: string;
    defaultTempo?: string; // "3-1-1-0"
    commonMistakes: Array<{ mistake: string; fix: string }>;
    stopIf: string[];
  };
  officeSafe: boolean;
  quiet: boolean;
  assetSetId: string; // version-locked to variant; never reused across posture changes
  clinicalReviewApprovedAt?: string;
}

export interface ExerciseEdge {
  fromVariantId: string;
  toVariantId: string;
  relation: 'progression' | 'regression' | 'lateral_swap';
  gate?: {
    minSets: number;
    minReps?: number;
    minSeconds?: number;
    maxRpe: number;
    consecutiveSessions: number;
    requiresPainFree: boolean;
    requiredCapabilities?: UserProfile['capabilityFlags'];
  };
}

// ==================== 3. COMPOSABLE SESSION, BLOCKS & CURVES ====================
export type CurveShape = 'flat' | 'ramp_up' | 'taper_down' | 'wave_intervals' | 'pyramid' | 'custom';

export interface IntensityTarget {
  zone: Zone; // canonical internal currency
  rpeRange: [number, number];
  talkCue: 'sing' | 'full_sentences' | 'short_phrases' | 'few_words' | 'none';
  rirTarget?: number;
}

export interface IntensityCurve {
  shape: CurveShape;
  startZone?: Zone;
  peakZone?: Zone;
  endZone?: Zone;
  keyframes?: Array<{ t: number; zone: number }>; // t in [0..1]
}

export type BlockStructure =
  | { type: 'continuous'; durationSec: number }
  | { type: 'intervals'; workSec: number; restSec: number; rounds: number; includeLastRest: boolean; restZone: Zone; extendableRest?: boolean }
  | { type: 'emom'; intervalSec: number; rounds: number; minRestSec: number }
  | { type: 'amrap'; capSec: number; rpeCeiling: number }
  | { type: 'circuit'; rounds: number; workSec: number; restSec: number; restBetweenRoundsSec: number }
  | { type: 'straight_sets' | 'superset'; sets: number; restSec: number };

export interface SessionBlock {
  id: string;
  phase: 'warmup' | 'main' | 'finisher' | 'cooldown' | 'mobility';
  structure: BlockStructure;
  curve: IntensityCurve;
  intensityTarget: IntensityTarget;
  optional: boolean;
  stations: Array<{
    variantId: string;
    dose: { reps?: number; repRange?: [number, number]; seconds?: number };
    tempo?: string;
    perSide?: boolean;
  }>;
}

export interface ScheduledOccurrence {
  id: string;
  userId: string;
  templateVersion: string;
  localDate: string;      // "YYYY-MM-DD"
  localTime?: string;     // "08:00"
  timezone: string;
  slotGroupId?: string;   // links 4–5 daily snacks under one daily volume budget
  durationCapSec: number;
  curvePreset: CurveShape;
  blocks: SessionBlock[];
  state: 'planned' | 'completed' | 'partial' | 'skipped' | 'rescheduled';
}

export interface SessionResult {
  occurrenceId: string;
  completedAt: string;
  elapsedSec: number;
  activeModerateSec: number; // strictly time at Z2–Z3 aerobic effort
  activeVigorousSec: number; // strictly time at Z4–Z5 aerobic effort
  completionPct: number;
  feedbackEffort: 'too_easy' | 'just_right' | 'too_hard';
  painFlags?: Array<{ joint: string; score: number }>; // Silbernagel 0..10
  symptomRouteTriggered?: SafetyState;
  nextDayFunction?: 'normal' | 'mild_doms' | 'impaired';
}
```

### Mandatory Compiler Invariants (Pure Function: `Profile + Safety + Template + History → WeekPlan`)
1. **Safety First:** Resolve `SafetyDecision` before exercise selection; swaps may **never** silently raise impact, skill, or zone ceiling.
2. **Exact Duration & Recovery Preservation:** When shortening a session, drop `optional` blocks or work rounds first — **never** compress warm-up, cooldown, or rest intervals silently.
3. **Pause & Orthostatic Safety:** Timers must never auto-start the next work interval after an unexpected pause; safety stop actions always override time caps.
4. **Honest Accounting:** Count only active aerobic effort toward WHO weekly targets (`moderate + 2 × vigorous`), never total elapsed clock or strength rest.
5. **Cross-Week & DST Integrity:** Check 48–72h muscle-recovery spacing across Sunday→Monday boundaries; DST shifts must never duplicate snack notifications.

---

## 5. Anti-Bloat UX & Progressive Disclosure Specification

**Core Principle:** *Elaborate engine underneath; effortless surface on top.* Every parameter has a science-backed default; users **swap** rather than configure.

### 5.1 Four-Layer Progressive Disclosure Model

| Layer | Target Audience | Surface & Controls |
| :--- | :--- | :--- |
| **L0 — Just Start** | 100% of users (default home) | Single Today card (plain-language summary, e.g., *"22 min · Gentle ramp · Knee-friendly"*, 5-band intensity sparkline, **`Start`** button) + 7-day strip. In Snack mode: *"Next window"* pill + daily ring (0–5). Always-visible 1-tap **`Stop / Not feeling well`** button in-session. |
| **L1 — Swap Chips** | ~40–60% (occasional tweaks) | Max 4 single-select chips on the Today card: **Duration** (`5m / 10m / 30m / 60m`), **Feel** (`Easy / Steady / Push`), **Equipment**, **Focus** (`Full / Upper / Lower / Cardio / Mobility`). Instant regeneration with 1-tap `Undo / Reset to plan`. |
| **L2 — Shape Your Week** | ~10–20% (active planners) | Visual drag-and-drop weekly calendar board, **5 visual Intensity Curve sparkline cards**, block list with 1-tap exercise swaps (ranked by same pattern + joint safety), and a **live front/back muscle-balance mini-map** showing weekly coverage. |
| **L3 — Pro / Coach Studio** | ~2–5% (power users) | Opt-in "Advanced" drawer per block: exact `workSec / restSec / rounds`, EMOM/AMRAP/Circuit format switcher, 4-digit tempo, RIR / %HRmax / LTHR overrides, custom curve knots, and custom splits. **Still validated by safety invariants.** |

### 5.2 Onboarding Flow (<90 Seconds, ≤7 Screens)
1. **Primary Goal** (6–7 plain-language cards; optional secondary chip)
2. **Age + Weight** (with kg/lb toggle, optional height, explicit "hide my weight on daily screens" option)
3. **Daily Structure & Schedule** (`5-min snacks ×4–5` / `10 min` / `30 min` / `60 min` + days/wk + preferred time/bedtime)
4. **Equipment & Joint Comfort** (1-tap multi-chips: None / Bands & DBs / Gym; optional body-map tap for sensitive joints)
5. **Stamina Baseline** (3 quick taps: brisk walk duration, 2 flights of stairs, current activity — skippable, defaults to gentle familiarization)
6. **Health & Safety Screen** (single concise screen of 8 yes/no ACSM/PAR-Q+ items)
7. **First-Week Preview** ("Why this plan fits you" + 7-day strip → **`Start Day 1`**)

### 5.3 Non-Nagging Contextual Guardrails & Feedback Loop
* **Inline 1-Tap Nudges (never modal walls except `emergency`/`urgent`/`review`):**
  * Late-night vigorous session → *"Hard workouts this late can affect sleep. Switch to Steady Z2 or Mobility?"*
  * Back-to-back heavy lower-body → *"Legs worked hard yesterday — swap today to Upper or Easy Walk?"*
  * High-impact move added under `impactCap <= 1` → *"Jump squats put ~5× bodyweight on knees. Use Box Squat instead?"*
* **5-Second Post-Session Autoregulation:**
  * 1 tap: `Too easy` / `Just right` / `Too hard` + optional `Any joint discomfort?` (body-map + 0–10 slider).
  * 2× `Too easy` (≥90% completion) → progress 1 dimension and explain why (*"Added 1 round because your last two felt easy"*).
  * 2× `Too hard` or <70% completion → auto-regress volume/intensity without guilt copy.
  * Missed ≥7 days → *"Welcome back"* session at ~70% volume.

---

## 6. Pre-Release Golden Test Suite & Next-Step Decisions

### 6.1 Mandatory Golden Compiler Tests (Before MVP Launch)
1. **108 kg, breathless while dressing** → Routes to `review` (no workout generated); severe distress shows emergency screen without login.
2. **108 kg trained & asymptomatic vs. 65 kg sedentary** → Distinct plans driven by `capacityTier`, not weight stereotyping; equipment weight ratings checked independently.
3. **Unknown stamina + no wearable** → Gentle conversational preview after safety screen; zero inferred bpm or sprint protocols.
4. **4 × 5-min walks (3 min moderate each)** → Logs `20 min elapsed`, `12 min active moderate`, `0 strength sets`.
5. **8 × 20/10 rounds** → Exact duration `240s` (with final rest) or `230s` (without); effort target required explicitly.
6. **Hard session moved within 1–2 h of bedtime** → Surfaces inline nudge to lighten or move earlier; retains user override within safety bounds.
7. **Missed Monday lift moved next to Tuesday lift** → Resolves same-muscle 48h collision cleanly; never doubles volume.
8. **Pain ≥4/10 or extended recovery mid-session** → Immediate stop/swap, never auto-restarts next interval, records partial work, routes symptoms.
9. **No band/anchor + cannot get to floor** → Standing/seated alternatives only; transparently discloses uncovered loaded-pulling gap.
10. **Beginner enters L3 Advanced Editor** → Identical safety/duration invariants enforced; cannot auto-generate maximal sprint protocols without clearance.

### 6.2 Open Product Decisions for Phase 2 (Architecture & MVP)
1. **Target Platform & Tech Stack:** Web-first responsive PWA (Next.js/Vite + TypeScript) vs. Cross-platform Mobile + Web (Expo / React Native) — noting offline timer/haptics/notifications are critical for guided workouts and 5-min exercise snacks.
2. **Illustration Pipeline:** Custom rigged 3D mannequin rendered to vector/2D keyframes + data-driven SVG muscle map (highest long-term consistency across 3+ body types) vs. curated 2D vector set for an initial 30–40 core variants.
3. **MVP Scope:** Recommended MVP = **Onboarding + Safety Triage + Pure-TS Routine Compiler + 35–40 Core Seed Variants (covering Personas A–E) + Guided Session Player (Talk-Test/RPE timer + haptics) + L0/L1 UX + Weekly Calendar Strip**, deferring L3 Coach Studio, wearable HealthKit/Health Connect HR sync, and custom periodization to Phase 3.
