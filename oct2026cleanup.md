# October 2026 Cleanup

Living tracker for reducing duplication, shrinking oversized files, clarifying boundaries, and removing dead or needlessly verbose code across OSRS Bingo Hub.

Started: 2026-10-12

## Goals

- Make features easier to understand and change without tracing thousands of lines.
- Keep route/page components focused on composition and page-level coordination.
- Extract reusable behavior where there are real repeated consumers.
- Organize code by feature and business capability rather than component size labels alone.
- Remove dead code and comments that merely narrate the implementation.
- Preserve comments that explain business rules, concurrency, security, or compatibility constraints.
- Keep behavior stable while structural work is in progress.

## Working rules

- Refactors should be behavior-preserving unless a behavior change is explicitly documented.
- Run the relevant tests after each slice; run the client build and broader suites at phase boundaries.
- Add characterization tests before moving complicated or weakly tested logic.
- Prefer small, reviewable vertical slices over giant repository-wide rewrites.
- Extract state and behavior with UI when they form one responsibility; do not only move JSX around.
- Share within a feature first. Promote code to `shared` only when multiple real consumers need it.
- Delete commented-out code instead of preserving it “just in case.” Git is the archive.
- Do not introduce an abstraction whose API is harder to understand than the duplication it replaces.
- Keep public module APIs stable when splitting large registries or resolver modules.

## Status legend

- [ ] Not started
- [~] In progress
- [x] Complete
- [!] Blocked or needs a decision

## Baseline snapshot

These numbers are directional and include tests and migrations where applicable. Refresh them after major phases.

| Metric | 2026-10-12 baseline | Current |
| --- | ---: | ---: |
| JS/JSX lines across `client/src`, `server`, and `bot` | ~194,111 | 194,165 |
| Client JS/JSX lines | ~134,339 | 134,393 |
| Files at least 1,000 lines | 34 | 34 |
| Files at least 500 lines | 95 | 95 |
| Files at least 300 lines | 180 | 180 |
| Client test files | 38 | 46 |
| Server test files | 34 | — |

### Largest production modules at kickoff

| Lines | File | Main concern |
| ---: | --- | --- |
| 3,557 | `server/utils/contentRegistry.js` | Large declarative registry and selectors in one module |
| 3,174 | `client/src/pages/battleship/BattleshipAdminPage.jsx` | Page owns most of the Battleship admin application |
| 2,938 | `client/src/pages/TeamBalancerPage.jsx` | Algorithms, data fetching, orchestration, and all UI together |
| 2,510 | `client/src/organisms/GielinorRush/AdminQuickActions.jsx` | Many unrelated admin tools and dialogs in one component |
| 2,413 | `server/schema/typeDefs.js` | Every GraphQL domain in one schema file |
| 2,320 | `client/src/pages/championForge/ChampionForgeBarracksPage.jsx` | Access, tasks, roles, submissions, and phase views together |
| 2,166 | `server/schema/resolvers/GielinorRush.js` | Queries and all mutation domains together |
| 2,065 | `client/src/pages/groupDashboard/GroupDashboardManagePage.jsx` | Seven management areas in one page |
| 2,056 | `client/src/organisms/ChampionForge/OutfittingScreen.jsx` | Inventory UI, calculations, persistence, and simulator together |
| 1,876 | `client/src/pages/battleship/BattleshipEventPage.jsx` | Gameplay orchestration and presentation mixed together |

## Definition of “cleaner”

These are guidelines, not automatic pass/fail rules.

- Pages generally stay below 300–500 lines and mostly compose feature components and hooks.
- Ordinary components generally stay below 200–250 lines.
- Resolver modules center on one business capability.
- Pure calculations live outside React components and have direct tests.
- Repeated formatting, validation, status mapping, and async-action behavior have one canonical implementation.
- Static data may remain large when that is the clearest representation, but it should be partitioned by domain and accessed through a stable public API.
- Comments explain **why**, constraints, and non-obvious behavior—not what each line visibly does.

## Phase 0 — Safety and guardrails

- [x] Record the current client build result. Passes with pre-existing warnings.
- [x] Record the current client test result and identify skipped, placeholder, or disabled suites. Baseline: 38 suites passed; current: 39 suites and 552 tests passed.
- [!] Record the current server test result. 28 suites and 895 tests pass; six DB integration suites (75 tests) cannot connect to PostgreSQL in the sandbox (`EPERM 127.0.0.1:5432`).
- [ ] Identify critical flows that lack characterization coverage before their files are split.
- [ ] Add focused tests for Team Balancer scoring, balancing, and CSV generation.
- [ ] Add focused tests for Gielinor Rush node completion, uncompletion, buffs, and inn transactions.
- [ ] Add focused tests for Battleship admin/staff operations that will be extracted.
- [ ] Decide on lightweight file-size or complexity guardrails for newly changed files.
- [ ] Add a short refactor checklist to the PR/review workflow if useful.

## Phase 1 — Dead weight and exact duplication

### Dead/commented code

- [x] Remove unused commented GraphQL fragments from `client/src/graphql/queries.js`.
- [x] Remove unused commented GraphQL fragments from `client/src/graphql/mutations.js`.
- [x] Repair or delete the disabled body of `AvailableTasksStrip.test.jsx`; remove the placeholder `expect(true).toBe(true)` test. Replaced with pure filtering and ordering characterization tests.
- [x] Remove commented-out mutations, state, and handlers from `AdminQuickActions.jsx` after verifying they are intentionally retired.
- [ ] Remove retired calculations from `EnhancedTeamStats.jsx` after verification.
- [ ] Remove empty barrels such as `client/src/atoms/index.js` and `client/src/organisms/index.js`, or make them intentional and used.
- [ ] Remove unused imports exposed by the cleanup.

### Exact and near-exact helpers

- [x] Consolidate Champion Forge `calcCountdown` / `useCountdown` implementations.
- [ ] Use the canonical Battleship `coordLabel` implementation everywhere.
- [x] Consolidate Discord ID validation across client team/member administration.
- [ ] Consolidate date/time/duration formatting where semantics actually match.
- [ ] Consolidate GP and compact-number formatting where semantics actually match.
- [ ] Consolidate CSV escaping and browser download behavior.
- [ ] Consolidate repeated status labels and color maps by feature.
- [ ] Consolidate repeated Battleship theme tokens.
- [ ] Consolidate repeated rank-color constants in Group Dashboard.

### Comment cleanup

- [ ] Remove decorative banner comments when module structure makes them unnecessary.
- [ ] Remove comments that only restate the next statement or loop.
- [ ] Keep and tighten comments explaining transactions, race prevention, authorization, hidden-information rules, and compatibility behavior.
- [ ] Convert useful public GraphQL documentation into schema descriptions where appropriate.
- [ ] Move long operational explanations into focused docs or tests when they interrupt implementation flow.

## Phase 2 — Frontend decomposition

### Gielinor Rush admin quick actions

Target: `client/src/organisms/GielinorRush/AdminQuickActions.jsx`

- [ ] Reduce the parent to layout, action availability, and dialog coordination.
- [x] Extract GP split calculator. Parent state remains controlled to preserve behavior; calculations have direct characterization tests.
- [ ] Extract event guide/details dialog.
- [x] Extract unverified-members dialog and its grouping/mention helpers.
- [x] Extract Discord channel-check dialog and response-state normalization.
- [ ] Extract rewrite-history tool.
- [x] Replace the duplicated active/post-event activity history dialogs with one shared component and tested derivation helpers.
- [x] Extract unlock-history dialog and its sorting/date-grouping helpers.
- [x] Extract inn-refund dialog and its formatting/grouping helpers.
- [x] Keep buff granting in its own focused, controlled dialog component.
- [ ] Extract activity grouping/reward-pill calculations into tested pure helpers.
- [ ] Review whether independent dialogs can own their own disclosure and mutation state.

### Battleship admin

Target: `client/src/pages/battleship/BattleshipAdminPage.jsx`

- [ ] Move shot-log CSV generation into a pure utility with tests.
- [ ] Extract placement suggestions section.
- [ ] Extract vote-threshold editor.
- [ ] Extract team management section and its data/mutation hook.
- [ ] Replace mirrored Admins/Refs implementations with a configurable staff manager.
- [ ] Extract event settings sections.
- [ ] Extract Discord setup/test controls.
- [ ] Extract WOM sync controls.
- [ ] Extract launch/game-over controls and confirmation state.
- [ ] Leave the page responsible for route access, top-level query state, and composition.

### Team Balancer

Target: `client/src/pages/TeamBalancerPage.jsx`

- [ ] Move presets and column definitions into focused configuration modules.
- [ ] Move scoring and balancing algorithms into pure domain modules.
- [ ] Move CSV/export logic into a tested utility.
- [ ] Extract WOM fetching/retry/batching into a hook or service.
- [ ] Extract player-input and resolution UI.
- [ ] Extract preset/weight controls.
- [ ] Extract sortable player/team table components.
- [ ] Extract drag-and-drop team management.
- [ ] Extract summary/export actions.
- [ ] Keep the page as workflow orchestration.

### Champion Forge barracks and outfitting

- [ ] Extract Barracks access overlay.
- [ ] Extract task detail, task row, and task-section feature modules.
- [ ] Extract role selection.
- [ ] Extract submission feed and subscription behavior.
- [ ] Give each Barracks phase its own module.
- [ ] Split Outfitting into inventory, paper doll, stats, consumables, and special-picker modules.
- [ ] Move champion stat calculations into a tested pure module.
- [ ] Move battle-preview simulation out of the outfitting UI.
- [ ] Isolate local-storage draft behavior in a hook.

### Group Dashboard management

- [ ] Give Events, Theme, Discord, Editors, Leagues/DMM, Embed, and Settings dedicated modules.
- [ ] Extract archived-event and rerun workflows.
- [ ] Consolidate group-goal number/date formatting.
- [ ] Keep the route page responsible for access, the dashboard query, tabs, and composition.

### Other oversized client targets

- [ ] Review and decompose `BattleshipEventPage.jsx`.
- [ ] Review and decompose `SpoopyAdminPage.jsx`.
- [ ] Review and decompose `RainbowTeamBoardPage.jsx`.
- [ ] Review and decompose `SpoopyEventPage.jsx`.
- [ ] Review and decompose `RainbowRefsPage.jsx`.
- [ ] Review and decompose `BSPlacementView.jsx`.
- [ ] Review and decompose `SpoopyBoard.jsx`.
- [ ] Review and decompose `CFDraftPanel.jsx`.
- [ ] Review whether the 980-line `NavBar.jsx` should remain a “molecule.”

## Phase 3 — Reusable frontend building blocks

Only extract these when the concrete consumers and differences are understood.

- [ ] `EventStaffManager` for admin/ref search, roster display, add, and remove flows.
- [ ] `DiscordMemberPicker` or canonical Discord member-entry behavior.
- [ ] `SubmissionStatusBadge` and shared feature-level submission display pieces.
- [ ] `ScreenshotThumbnail` with expand dialog.
- [ ] `ConfirmDestructiveActionDialog` with optional typed confirmation.
- [ ] Shared async-action/loading/error pattern.
- [ ] Shared empty/loading/error section states.
- [ ] Shared event-status presentation primitives.
- [ ] Shared responsive admin-section shell.
- [ ] Shared countdown hook and label formatter.
- [ ] Shared file/CSV download utility.

## Phase 4 — GraphQL and server decomposition

### Schema

Target: `server/schema/typeDefs.js`

- [ ] Define a schema-composition approach and prove it on one feature.
- [ ] Extract core/user types.
- [ ] Extract Bingo types and operations.
- [ ] Extract Gielinor Rush schema.
- [ ] Extract Blind Draft schema.
- [ ] Extract Champion Forge schema.
- [ ] Extract Rainbow Bingo schema.
- [ ] Extract Spoopy schema.
- [ ] Extract Group Dashboard schema.
- [ ] Extract Battleship schema.
- [ ] Extract Whodunnit schema.
- [ ] Preserve one composed schema export from `server/schema`.

### Gielinor Rush resolvers

Target: `server/schema/resolvers/GielinorRush.js`

- [ ] Extract authorization helpers and make their use consistent.
- [ ] Extract query resolvers.
- [ ] Extract event lifecycle mutations.
- [ ] Extract team and staff mutations.
- [ ] Extract submission mutations.
- [ ] Extract node-state/completion mutations.
- [ ] Extract buff mutations.
- [ ] Extract inn mutations and transaction helpers.
- [ ] Extract activity logging.
- [ ] Centralize repeated event/team/node loading and validation.
- [ ] Preserve the current resolver export shape.

### Other resolvers

- [ ] Split `SpoopyBingo.js` by query, lifecycle, board, team, submission, WOM, and subscription concerns.
- [ ] Split `GroupDashboard.js` by queries, goals, administration, Discord, following, and field resolvers.
- [ ] Review `RainbowBingo.js` for the same treatment.
- [ ] Use the existing Battleship and Champion Forge resolver layouts as starting patterns, then remove duplication between those patterns where justified.

### Client GraphQL operations

- [ ] Move remaining feature operations out of generic `queries.js` and `mutations.js`.
- [ ] Co-locate reusable fragments with their feature operations.
- [ ] Remove duplicate field selections where fragments improve correctness and readability.
- [ ] Avoid giant operation modules becoming replacements for the current giant generic files.

## Phase 5 — Static registries and content data

### Content registry

Target: `server/utils/contentRegistry.js`

- [ ] Preserve one stable registry entrypoint.
- [ ] Extract bosses.
- [ ] Extract raids.
- [ ] Extract skills.
- [ ] Extract minigames.
- [ ] Extract clues.
- [ ] Extract Champion Forge mappings/tasks.
- [ ] Extract selectors and compatibility adapters.
- [ ] Add validation for duplicate IDs, missing keys, and malformed quantities.
- [ ] Remove fields that are truly unused, such as future-facing stubs, only after repository-wide verification.

### Other large data modules

- [ ] Split `server/utils/championForge/cfItems.js` by slot/category or adopt a compact source format.
- [ ] Split `server/utils/rainbow/rainbowTiles.js` by color/category or adopt a compact source format.
- [ ] Decide whether generated data files would be clearer than hand-maintained repetitive objects.
- [ ] Keep data validation close to the registry boundary.

## Phase 6 — Structure and naming

- [ ] Decide whether to migrate from atomic-design folders toward feature-first folders.
- [ ] Document the intended roles of `pages`, feature components, shared components, hooks, and utilities.
- [ ] Move feature-specific “atoms/molecules/organisms” into their feature directories as touched.
- [ ] Avoid a big-bang directory rename; migrate along with real refactors.
- [ ] Remove unused barrel files and avoid barrels that hide ownership or create cycles.
- [ ] Standardize naming for event/admin/ref/team/submission modules across game modes where useful.

## Duplication watchlist

Use this list during reviews; check items off when there is one intentional source of truth.

- [ ] Countdown calculation and interval hook
- [ ] Battleship coordinate labels
- [ ] Discord ID validation
- [ ] GP/compact-number formatting
- [ ] Date/time/duration formatting
- [ ] CSV escaping and browser downloads
- [ ] Event status labels/colors
- [ ] Submission status labels/colors
- [ ] Rank colors
- [ ] Battleship visual tokens
- [ ] Admin/ref roster management
- [ ] Screenshot proof thumbnails
- [ ] Submission review cards/actions
- [ ] Event access overlays and password reminders
- [ ] Typed destructive confirmations
- [ ] Apollo mutation loading/error/toast boilerplate

## Decisions needed

Record architectural decisions here before they become accidental conventions.

| ID | Decision | Status | Outcome |
| --- | --- | --- | --- |
| D-001 | Feature-first folders vs. retaining atomic-design folders | Open | — |
| D-002 | Preferred GraphQL schema composition mechanism | Open | — |
| D-003 | Soft or enforced maximum file-size/complexity limits | Open | — |
| D-004 | Keep registry data as JS, JSON, or generated output | Open | — |
| D-005 | Scope of truly shared UI versus per-game themed components | Open | — |

## Cleanup log

Add one row per merged cleanup slice. Link the PR or commit when available.

| Date | Area | Summary | Lines/files before → after | Verification | PR/commit |
| --- | --- | --- | --- | --- | --- |
| 2026-10-12 | Repository audit | Created cleanup baseline and prioritized backlog | — | Read-only audit | — |
| 2026-10-12 | Client cleanup 1 | Removed retired GraphQL/admin code, consolidated countdown and Discord ID validation, and replaced a disabled Available Tasks suite with pure characterization tests | 194,111 → 193,734 JS/JSX lines | 39 client suites / 552 tests; production build; affected-file ESLint | — |
| 2026-10-12 | GR admin cleanup 2 | Extracted the GP split modal and pure calculation module from `AdminQuickActions` | Parent 2,510 → 2,315 lines; 10 calculation tests added | 40 client suites / 562 tests; production build; affected-file ESLint | — |
| 2026-10-12 | GR admin cleanup 3 | Extracted the Unverified Members dialog, clipboard controls, grouping, and mention generation | Parent 2,315 → 2,182 lines; 4 helper tests added | 41 client suites / 566 tests; production build; affected-file ESLint | — |
| 2026-10-12 | GR admin cleanup 4 | Extracted the Discord Channel Check dialog and normalized its loading, idle, error, and success states | Parent 2,182 → 2,092 lines; 4 helper tests added | 42 client suites / 570 tests; production build; affected-file ESLint | — |
| 2026-10-12 | GR admin cleanup 5 | Extracted the Inn Refund dialog while retaining mutation and refresh ownership in the parent; isolated GP formatting and transaction grouping | Parent 2,092 → 1,957 lines; 8 helper tests added | 43 client suites / 578 tests; production build; affected-file ESLint | — |
| 2026-10-12 | GR admin cleanup 6 | Consolidated duplicate active/post-event Comprehensive Move History renderers; extracted filtering, date grouping, reward pills, and node-label fallbacks | Parent 1,957 → 1,379 lines; 8 helper tests added | 44 client suites / 586 tests; production build; affected-file ESLint | — |
| 2026-10-12 | GR admin cleanup 7 | Extracted the read-only Unlock History dialog with newest-first sorting, date grouping, node resolution, and timezone formatting | Parent 1,379 → 1,271 lines; 3 helper tests added | 45 client suites / 589 tests; production build; affected-file ESLint | — |
| 2026-10-12 | GR admin cleanup 8 | Extracted the Grant Team Buff dialog around the existing manager while preserving parent-controlled first-team selection on every open | Parent 1,271 → 1,215 lines; 2 component tests added | 46 client suites / 591 tests; production build; affected-file ESLint | — |

## Metrics history

Update after each major phase rather than optimizing for raw deletion after every commit.

| Date | JS/JSX lines | ≥1,000-line files | ≥500-line files | ≥300-line files | Notes |
| --- | ---: | ---: | ---: | ---: | --- |
| 2026-10-12 | ~194,111 | 34 | 95 | 180 | Initial directional baseline; includes tests and migrations |
| 2026-10-12 | 193,734 | 34 | 95 | 180 | First behavior-preserving client cleanup slice |
| 2026-10-12 | 193,920 | 34 | 95 | 180 | GP split extraction added focused code and tests while shrinking the parent module |
| 2026-10-12 | 193,991 | 34 | 95 | 180 | Unverified Members extraction; parent is now 2,182 lines |
| 2026-10-12 | 194,065 | 34 | 95 | 180 | Discord Channel Check extraction; parent is now 2,092 lines |
| 2026-10-12 | 194,147 | 34 | 95 | 180 | Inn Refund extraction; parent is now 1,957 lines |
| 2026-10-12 | 193,993 | 34 | 95 | 180 | Comprehensive Move History deduplication; parent is now 1,379 lines |
| 2026-10-12 | 194,068 | 34 | 95 | 180 | Unlock History extraction; parent is now 1,271 lines |
| 2026-10-12 | 194,165 | 34 | 95 | 180 | Grant Team Buff extraction; parent is now 1,215 lines |

## Parking lot

Ideas discovered during cleanup that are valuable but not required for the active slice:

- [ ] Add an automated duplication report if a low-noise tool can be configured.
- [ ] Add dependency-cycle detection after feature boundaries are established.
- [ ] Review whether GraphQL code generation would reduce field-selection drift.
- [ ] Review whether repeated content objects should be schema-validated at startup or in CI.
- [ ] Review Story/debug files separately so production refactors do not accidentally remove useful visual fixtures.
