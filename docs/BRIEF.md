# Workout Project — Product & Research Brief

## Core Vision

Build an elaborate yet easily configurable workout planning and guidance product that adapts cleanly to very different people and goals **without** turning the interface into a bloated wall of controls.

## Product Requirements

### 1. Movement Library & Visual Guidance
- Clear, anatomically accurate illustrations for every movement.
- Explicit display of **primary and secondary muscles targeted** (visual muscle map + structured metadata).
- Step-by-step **proper execution cues**, breathing, tempo, common form mistakes, and low-impact/joint-friendly regressions & progressions.

### 2. Configurable Workout Calendar & Scheduling
- Plan routines across the week:
  - **Muscle-group targeting** per day (splits, full-body, push/pull/legs, upper/lower, cardio/mobility, etc.).
  - **Rest and active-recovery days** placed intentionally during the week.
  - **Time-of-day scheduling** (morning, midday, evening, or distributed slots throughout the day).
- Support flexible **daily session structures**, including:
  - **Micro-workouts / "exercise snacks"**: e.g., 5-minute bouts every 2–4 hours, 4–5 times per day (or 10-minute short routines).
  - **Standard routines**: e.g., 30-minute sessions.
  - **Extended routines**: e.g., 60-minute sessions.

### 3. Interval, Bout & Intensity Mixing
- Configurable work/rest periods (e.g., 20-second bursts, Tabata, EMOM, AMRAP, circuit, steady-state).
- Configurable **intensity profiles and curves** within a session:
  - Slow & low-intensity (Zone 2 / steady / mobility / recovery).
  - High-intensity bursts (HIIT / sprint / power) followed by recovery.
  - Ramped mixes: start low and build up, or start with a high-intensity block then taper to steady/low intensity, and custom hybrid patterns.
- Elaborate underlying model, exposed via simple presets + progressive disclosure so everyday users are never overwhelmed.

### 4. Onboarding & Personalized Routine Generation
- At signup, collect concise baseline inputs:
  - **Primary goal** (and optional secondary focus)
  - **Age**
  - **Weight** (and optional stamina/breathing baseline & schedule preference)
- Generate a realistic, safe, tailored starting routine and weekly calendar automatically.

### 5. Diverse User Personas & Goals (Examples)
Must accommodate wide-ranging profiles seamlessly:
- **Deconditioned / Higher-Weight Stamina Builder**: e.g., ~107–110 kg, low stamina, gets out of breath quickly, wants to stabilize cardiovascular capacity, build endurance safely, protect joints, and work at a manageable percentage of capacity.
- **Micro-Session / Busy Schedule Starter**: wants short 5–10 minute bouts spread across the day (e.g., 5 min every 2–4 hours, 4–5×/day).
- **General "Get in Shape" User**: balanced strength, cardio, and consistency on 30-minute sessions.
- **Fit & Healthy / Aesthetic Maintenance User**: well-rounded physique, mobility, longevity, 30–60 minute routines.
- **Strength / Hypertrophy / Endurance / Mobility-focused users** across age brackets.

## Phase 1: Independent Multi-Model Research Scope

Three independent researchers will investigate the domain in isolation (without reading each other's outputs) and produce comprehensive, evidence-based reports covering:

1. **Movement & Exercise Taxonomy**: Categorized movements (bodyweight, minimal-equipment, gym, low-impact/joint-friendly, cardio/conditioning, mobility), exact primary/secondary muscle targets, movement patterns, illustration/visual cue requirements, form cues, and regression/progression ladders.
2. **Weekly Programming, Recovery & Time-of-Day Science**: Optimal weekly frequencies per muscle group, rest-day placement, fatigue management, circadian/time-of-day effects (morning vs afternoon vs evening; sleep impact of late HIIT; distributed micro-workouts / exercise snacks).
3. **Interval, Bout & Intensity-Curve Design**: Evidence-based protocols (20s bursts, HIIT, SIT, Zone 2, low-to-high ramp, high-to-low reverse-pyramid/front-loaded, steady-state, exercise snacks every 2–4h) — when each works best and how to parameterize them cleanly.
4. **Safety, Side Effects & Contraindications**: What helps vs what causes adverse side effects (joint/knee/ankle/lower-back overload at higher body weights like 107–110 kg, orthostatic/breathlessness/overexertion in low-stamina beginners, DOMS management, overtraining, age-related recovery & tendon/cardiovascular considerations, red-flag stop signals).
5. **Goal-to-Routine Mapping & Anti-Bloat UX Architecture**: Concrete routine templates mapped to distinct personas/goals (including 107–110 kg low-stamina endurance builder, exercise-snack starter, 30-min general fitness, 60-min fit & healthy, etc.) plus how to keep the configuration UI effortless (smart defaults + progressive disclosure).
