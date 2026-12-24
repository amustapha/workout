# Architecture Specification (Frozen MVP-1)

This document freezes the core technical architecture, directory boundaries, offline storage contract, and visual rendering strategy for the Workout application. All exercise-science rules and domain invariants trace back to [compiled-taxonomy.md](research/compiled-taxonomy.md).

## 1. Platform & Tech Stack

- **Framework:** Expo (React Native + Expo Router + TypeScript in `strict` mode) targeting **iOS**, **Android**, and **Web** (`react-native-web`).
- **Web Export Strategy:** Configure `expo.web.output: "single"` in `app.json` (client-side SPA bundle via `npx expo export --platform web`). Avoid `"static"` SSR prerendering so browser/native APIs (`AsyncStorage`, `window`, haptics, notifications) never execute in a Node build environment.
- **Native Capabilities & Web Guards:**
  - `expo-haptics` (interval transitions, countdown cues) and `expo-notifications` (exercise-snack reminders) must be wrapped behind thin platform adapters checking `Platform.OS !== 'web'` with graceful no-op or Web Notification fallbacks.
  - `react-native-svg` for cross-platform vector muscle maps and intensity-curve sparklines.
- **Testing & Quality Tooling:**
  - **Vitest** for fast, deterministic unit tests on pure TypeScript modules (`src/domain/`, `src/engine/`, `src/data/`). Vitest stays scoped to pure-TS modules (never importing `react-native`).
  - **TypeScript (`tsc --noEmit`)** with `strict: true`, `noUncheckedIndexedAccess: true`, and `noImplicitOverride: true`.
  - **ESLint** enforcing strict boundary rules (`no-restricted-imports`) and code style (no nested ternaries).
- **Runtime Pinning:** Node `26.x` (pinned in `package.json` `engines` and `.nvmrc`).

## 2. Directory Layout

```text
app/                # Expo Router screens, layouts, and navigation entrypoints (thin UI shell)
  (tabs)/           # Bottom-tab group: Today (index), Plan (customize), Moves (exercise library)
src/
  domain/           # Frozen domain types, literal unions, type guards, and SI unit conversion helpers
  engine/           # Pure-TS safety triage, routine compiler, curve evaluator, and adaptation logic
  data/             # Immutable versioned seed data (MovementVariant catalog, ExerciseEdge graph, SafetyRules, templates)
  components/       # Screen sections plus reusable UI (MuscleMap SVG, effort hill, timers, chips)
    ui/             # "Sunrise" design-system primitives: AppText, Button, Card, Chip, Banner, ProgressRing, EffortHill…
  theme/            # Light/dark design tokens (palette, Nunito type scale, radii), ThemeProvider, motion helpers
  storage/          # Offline-first repository interfaces and AsyncStorage / future SQLite adapters
__tests__/          # Vitest test suites (domain contracts, compiler invariants, golden 10-case release suite)
docs/               # Product brief, Phase 1 research, and frozen architecture docs
```

## 3. Pure-TS Engine Boundary

`src/domain/`, `src/engine/`, and `src/data/` MUST remain **100% pure TypeScript** with **zero** imports from `react`, `react-native`, `expo`, or any `expo-*` / `@react-native-*` package.

- **Why:** Guarantees deterministic execution (`Profile + Safety + Template + History → WeekPlan`) identically in Vitest, iOS/Android Hermes, and Web browsers without mocking native bridges.
- **Enforcement:** ESLint `no-restricted-imports` rule applied to `src/domain/**`, `src/engine/**`, and `src/data/**`.
- **Internal Units:** All domain and engine values are stored and computed in **SI units** (`seconds`, `kg`, `cm`). Imperial conversions (`lb`, `ft/in`) occur exclusively at display/input boundaries via `src/domain/units.ts`.
- **Timezones & DST:** Hermes does not yet ship `Temporal`. Scheduled occurrences store explicit `localDate` (`YYYY-MM-DD`), optional `localTime` (`HH:MM`), and IANA `timezone`. All DST-sensitive scheduling and snack reminder calculations must use explicit IANA timezone utilities (never naive UTC offset arithmetic) and be covered by DST transition unit tests.

## 4. Offline-First Storage Strategy

All user data (profile, safety decisions, weekly plans, scheduled occurrences, and append-only session results) is stored **locally on-device first** so guided workouts, timers, and safety screens work with zero network connectivity.

### Repository Abstraction (`src/storage/`)
UI and application hooks interact exclusively with a clean async `WorkoutRepository` interface:
- `getProfile() / saveProfile(profile)`
- `getLatestSafetyDecision() / saveSafetyDecision(decision)`
- `getWeekPlan(weekStartDate) / saveWeekPlan(plan)`
- `listOccurrences(fromDate, toDate) / upsertOccurrence(occurrence)`
- `appendSessionResult(result) / listSessionResults(limit?)`
- `getSchemaVersion() / migrateIfNeeded()`

### Privacy (Local-Only Health Data)
Profile, safety, plan, and session data are stored on-device in plaintext (`AsyncStorage` on native, `localStorage` on web). There is zero remote sync or telemetry. **Reset** wipes all stored data, including scheduled reminders and alarms.

### Adapter Roadmap
1. **MVP Default (`AsyncStorage`):** Backed by `@react-native-async-storage/async-storage` (uses `localStorage` on web automatically).
   - **Versioning & Migrations:** Persist a top-level `schemaVersion` integer key and run deterministic sequential migrations on startup before reading domain records.
   - **Quota & Retention Guardrail:** `AsyncStorage` has a ~5–6 MB practical cap on Android/Web and lacks multi-key transactions. Store each aggregate under namespaced keys, write atomic JSON payloads per key, and roll up / prune raw `SessionResult` logs older than 180 days into compact weekly summaries.
2. **Future Native Upgrade (SQLite):** Because callers depend only on `WorkoutRepository`, native iOS/Android can swap to `expo-sqlite` later for transactional multi-table queries without touching `src/engine/` or `app/`. `expo-sqlite` is intentionally deferred on Web to avoid SharedArrayBuffer COOP/COEP header requirements.

## 5. Colorblind-Safe SVG Muscle-Map Strategy

Muscle targeting is rendered with `react-native-svg` using paired **Front + Back** anatomical silhouettes driven directly by `MovementVariant.muscleRoles[]` (18 canonical `MuscleDisplayGroup` regions).

- **Multi-Channel Encoding (Never Hue Alone):**
  - `primary` (`P`, 1.0 set credit): Solid Vermilion (`#B83A16`) fill + `P` badge.
  - `secondary` (`S`, 0.5 set credit): Diagonal-hatched Blue (`#1765A3` SVG `<Pattern>`) fill + `S` badge.
  - `target_tissue` (`T`, mobility lengthened tissue): Dotted Violet (`#7042A1` stroke + light tint) + `T` badge.
  - `stabilizer` (0.0 set credit): Muted dotted outline in detail view only.
- **Safety Color Reserve:** Bright saturated red UI elements are reserved strictly for the in-session Emergency Stop button and clinical stop alerts.
- **Accessibility:** Every muscle-map component emits structured `accessibilityLabel` text enumerating primary, secondary, and target tissues for screen readers, paired with visible `P / S / T` text chips.

## 6. "Sunrise" Design System (UI Layer Only)

- **Tokens & theming:** `src/theme/tokens.ts` defines paired light/dark palettes, the Nunito type scale (loaded via `expo-font` + `@expo-google-fonts/nunito`, one file per weight), radii and spacing. `AppThemeProvider` follows the device colour scheme (`app.json` keeps `userInterfaceStyle: "automatic"`); components read tokens with `useTheme()` / `useThemedStyles()`. All text/background pairs meet WCAG AA (4.5:1) in both schemes.
- **Plain-language effort:** UI shows the §3.1 user labels (Easy / Steady / Brisk / Hard / All-out) and a smooth `EffortHill` instead of raw `Z1–Z5` numbers. Engine copy is translated at the display boundary with `plainZoneText()` in `src/components/effort-helpers.ts`; the engine itself still works in zones.
- **Motion:** springy press feedback (`PressableScale`), entrance fades, animated progress rings, a breathing pacer and a one-shot completion burst. Every animation checks `useReducedMotion()` and renders its final state when the OS setting is on. The native driver is disabled on web.
- **Illustrations on a plate:** stick figures and muscle maps always render on a light "plate" so the §5 colour encoding stays identical in dark mode.
- **Safety colour reserve still applies:** saturated red is used only for the emergency stop, "Not feeling well" entry points and clinical stop screens.

