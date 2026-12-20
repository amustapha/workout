# AGENTS.md

Repository instructions for automated agents working on the Workout app.

## Authoritative Specs
1. Read `docs/ARCHITECTURE.md` before modifying structure, storage, or dependencies.
2. Read `docs/research/compiled-taxonomy.md` (§4 for frozen data contracts, §3 for exercise-science & safety invariants, §6.1 for golden test cases).
3. Read `docs/BRIEF.md` for product vision and personas.

## Required Verification Commands
Run all four before handoff or completion:
```sh
npm run typecheck
npm run lint
npm test
npm run build:web
```

## Non-Negotiable Rules
- **Pure-TS engine boundary:** Zero React, React Native, or Expo imports inside `src/domain/`, `src/engine/`, or `src/data/` (enforced by ESLint).
- **Strict TypeScript & no nested ternaries:** No `any`, no nested ternaries anywhere (including JSX).
- **SI units internally:** `seconds`, `kg`, `cm` in all domain types, engine functions, and storage payloads; convert via `src/domain/units.ts` at UI boundaries only.
- **Safety invariants:** Never bypass `SafetyDecision` gates, never silently compress warm-up/cooldown/rest, and never reuse standing illustrations for seated variants.
- **Web compatibility:** Keep `expo.web.output: "single"` and guard native-only APIs (`expo-haptics`, `expo-notifications`) with `Platform.OS` checks.
- **Commits:** Atomic, single-line Conventional Commits. Zero AI/model/agent mentions or `Co-Authored-By` trailers in commit messages or code comments.
