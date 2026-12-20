# CLAUDE.md

Project guide for the Workout cross-platform app (Expo Mobile + Web, TypeScript).

## Key Docs
- Architecture & boundaries: `docs/ARCHITECTURE.md`
- Domain & exercise-science spec: `docs/research/compiled-taxonomy.md`
- Product brief: `docs/BRIEF.md`

## Commands
- `npm run typecheck` — TypeScript strict check (`tsc --noEmit`)
- `npm run lint` — ESLint (enforces pure-TS boundary & no nested ternaries)
- `npm test` — Vitest unit test suite (pure-TS domain/engine/data)
- `npm run build:web` — Expo static SPA web export (`npx expo export --platform web`)

## Architecture & Code Conventions
- **TypeScript strict mode:** `strict: true` and `noUncheckedIndexedAccess: true`; no `any` escapes without justification.
- **No nested ternaries:** Never write nested ternaries (`a ? b : c ? d : e`) in TS or JSX. Use `if/else`, `switch`, lookup maps, or small helpers.
- **Pure-TS engine boundary:** `src/domain/`, `src/engine/`, and `src/data/` MUST NOT import `react`, `react-native`, `expo`, or any `@react-native-*` package.
- **SI units internally:** Store and compute all lengths (`cm`), weights (`kg`), and durations (`seconds`) in SI. Convert to imperial (`lb`, `ft/in`) only at UI boundaries via `src/domain/units.ts`.
- **Platform guards:** Wrap `expo-haptics` and `expo-notifications` behind `Platform.OS` checks; keep `web.output: "single"` in `app.json`.
- **Git hygiene:** Small, atomic, single-line Conventional Commits (`feat(scope): ...`, `fix(scope): ...`). Never mention AI, models, or agents or add `Co-Authored-By` trailers in commits or inline code comments.
