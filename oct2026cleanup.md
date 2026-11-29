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
| JS/JSX lines across `client/src`, `server`, and `bot` | ~194,111 | 197,796 |
| Client JS/JSX lines | ~134,339 | 135,405 |
| Files at least 1,000 lines | 34 | 33 |
| Files at least 500 lines | 95 | 96 |
| Files at least 300 lines | 180 | 185 |
| Client test files | 38 | 49 |
| Server test files | 34 | 44 |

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
- [!] Record the current server test result. Baseline: 28 suites and 895 tests pass; current: 35 suites and 972 tests pass. Six DB integration suites (75 tests) cannot connect to PostgreSQL in the sandbox (`EPERM 127.0.0.1:5432`).
- [x] Add a Gielinor Rush resolver contract test covering the complete pre-refactor Query/Mutation surface and exact extracted-function composition.
- [ ] Identify critical flows that lack characterization coverage before their files are split.
- [ ] Add focused tests for Team Balancer scoring, balancing, and CSV generation.
- [x] Add focused tests for Gielinor Rush node completion, uncompletion, buffs, and inn transactions.
- [ ] Add focused tests for Battleship admin/staff operations that will be extracted.
- [ ] Decide on lightweight file-size or complexity guardrails for newly changed files.
- [ ] Add a short refactor checklist to the PR/review workflow if useful.

## Phase 1 — Dead weight and exact duplication

### Dead/commented code

- [x] Remove unused commented GraphQL fragments from `client/src/graphql/queries.js`.
- [x] Remove unused commented GraphQL fragments from `client/src/graphql/mutations.js`.
- [x] Repair or delete the disabled body of `AvailableTasksStrip.test.jsx`; remove the placeholder `expect(true).toBe(true)` test. Replaced with pure filtering and ordering characterization tests.
- [x] Remove commented-out mutations, state, and handlers from `AdminQuickActions.jsx` after verifying they are intentionally retired.
- [x] Remove retired rank/next-team calculations and the placeholder recent-activity signal from `EnhancedTeamStats.jsx`.
- [x] Remove empty barrels such as `client/src/atoms/index.js` and `client/src/organisms/index.js`, or make them intentional and used.
- [x] Remove unused imports exposed by the cleanup. Verified the affected Gielinor Rush files with ESLint after the dead-code pass.

### Exact and near-exact helpers

- [x] Consolidate Champion Forge `calcCountdown` / `useCountdown` implementations.
- [x] Use the canonical Battleship `coordLabel` implementation everywhere.
- [x] Consolidate Discord ID validation across client team/member administration.
- [ ] Consolidate date/time/duration formatting where semantics actually match.
- [~] Consolidate GP and compact-number formatting where semantics actually match. Gielinor Rush GP contracts and the two repeated Group Dashboard precision contracts now use shared helpers; remaining domains still need their own semantic audit.
- [x] Consolidate CSV escaping and browser download behavior while retaining each export's quoting, line-ending, and BOM profile.
- [x] Consolidate repeated status labels and color maps by feature. Battleship and Champion Forge event statuses and shared submission statuses now have canonical maps.
- [~] Consolidate repeated Battleship theme tokens. The shared forest admin/ref and navy participant/guide shells now have immutable theme maps; remaining inline shell literals should migrate as their components are touched.
- [x] Consolidate repeated rank-color constants in Group Dashboard.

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
- [x] Extract rewrite-history tool while retaining mutations, refreshes, and pagination in the parent.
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

- [x] Extract authorization helpers and make their use consistent. Existing access precedence and ID coercion are covered by direct tests.
- [x] Extract query resolvers. Associated-event deduplication, submission filtering and summaries, activity timestamps, authentication, and Discord delegation have direct tests.
- [x] Extract event lifecycle mutations. Creation, derived values, Discord confirmation, launch/completion, transactional map generation, updates, and deletion have direct tests.
- [x] Extract team and staff mutations. Loader/database node lookup, initial team state, creator/admin boundaries, numeric ID normalization, and roster deduplication have direct tests.
- [x] Extract submission mutations. Creation eligibility, location-group exclusivity, review authorization/state, pub/sub, approval/denial notifications, and notification failure handling have direct tests.
- [x] Extract node-state/completion mutations, including completion repairs, location-group repairs, comments, progress, and in-progress toggling.
- [x] Extract buff mutations. Application eligibility, quantity reduction, inventory/history persistence, pub/sub failure handling, admin grant/removal, and legacy cleanup have direct tests.
- [x] Extract inn mutations and transaction helpers, retaining the per-team row lock and key-accounting rules.
- [x] Extract activity logging behind one helper used by node and inn mutations.
- [x] Centralize identical parallel event/team/node loading and validation while leaving transaction-, include-, and error-specific reads local.
- [x] Preserve the current resolver export shape through the assembled-resolver contract.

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
- [x] Event status labels/colors
- [x] Submission status labels/colors
- [ ] Rank colors
- [~] Battleship visual tokens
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
| 2026-10-12 | GR admin cleanup 9 | Extracted Rewrite History rendering and its completion grouping, safe-undo promotion, and re-complete derivation while retaining mutation workflows in the parent | Parent 1,215 → 906 lines; 4 helper tests added; ≥1,000-line files 34 → 33 | 47 client suites / 595 tests; production build; affected-file ESLint | — |
| 2026-10-12 | GR server cleanup 1 | Extracted Gielinor Rush event/team authorization behind a focused module while preserving resolver call sites and access-check precedence | Resolver 2,166 → 2,121 lines; 17 authorization tests added | 29 server suites / 912 tests pass; same 6 PostgreSQL suites / 75 tests sandbox-blocked; Prettier | — |
| 2026-10-12 | GR server cleanup 2 | Extracted the complete Gielinor Rush query resolver surface behind the existing `Query` export and removed newly unused parent imports | Resolver 2,121 → 1,898 lines; 11 query tests added | 30 server suites / 923 tests pass; same 6 PostgreSQL suites / 75 tests sandbox-blocked; syntax, Prettier, diff check | — |
| 2026-10-12 | GR server cleanup 3 | Extracted event lifecycle mutations and derived-value calculation; removed two dead helpers and two unused local bindings | Resolver 1,898 → 1,576 lines; 11 lifecycle tests added | 31 server suites / 934 tests pass; same 6 PostgreSQL suites / 75 tests sandbox-blocked; 39 focused tests; unused-variable audit; syntax, Prettier, diff check | — |
| 2026-10-12 | GR server cleanup 4 | Split team CRUD and event-staff administration into separate mutation modules while preserving the parent mutation surface | Resolver 1,576 → 1,431 lines; 19 team/staff tests added | 32 server suites / 953 tests pass; same 6 PostgreSQL suites / 75 tests sandbox-blocked; 58 focused tests; unused-variable audit; syntax, Prettier, diff check | — |
| 2026-10-12 | GR server cleanup 5 | Extracted submission creation/review and shared the location-group completion rule with node mutations | Resolver 1,431 → 1,288 lines; 9 submission tests added | 33 server suites / 962 tests pass; same 6 PostgreSQL suites / 75 tests sandbox-blocked; 67 focused tests; unused-variable audit; syntax, Prettier, diff check | — |
| 2026-10-12 | GR server safety guard | Added an assembled-resolver contract that locks all 13 queries, all 33 mutations, and direct composition of every extracted function | 2 contract tests added | 34 server suites / 964 tests pass; 69 focused GR tests; same 6 PostgreSQL suites / 75 tests sandbox-blocked | — |
| 2026-10-12 | GR server cleanup 6 | Extracted all four buff mutations while preserving team-specific state, legacy node cleanup, authorization, and best-effort activity publication | Resolver 1,288 → 1,069 lines; 8 buff tests added | 35 server suites / 972 tests pass; 77 focused GR tests; same 6 PostgreSQL suites / 75 tests sandbox-blocked; resolver contract, unused-variable audit, syntax, Prettier, diff check | — |
| 2026-10-19 | GR server cleanup 7 | Extracted node completion, uncompletion, silent repair, and shared activity logging while preserving rewards, location exclusivity, notifications, and the resolver API | Resolver 1,069 → 570 lines; 7 node tests added | 8 focused GR suites / 84 tests; resolver contract, syntax, Prettier, diff check | — |
| 2026-10-19 | GR server cleanup 8 | Finished the node boundary by extracting location repairs, comments, progress, and in-progress toggling | Resolver 570 → 359 lines; 6 node-state tests added | 8 focused GR suites / 90 tests; resolver contract, syntax, Prettier, diff check | — |
| 2026-10-19 | GR server cleanup 9 | Extracted visit, transactional purchase, and refund workflows, leaving a composition-only parent resolver | Resolver 359 → 24 lines; 6 inn tests added | 9 focused GR suites / 96 tests; resolver contract, syntax, Prettier, diff check | — |
| 2026-10-20 | GR server cleanup 10 | Centralized the repeated parallel event/team/node lookup boundary across node, inn, and submission mutations | 5 duplicate lookup blocks replaced; 5 entity-loader tests added | 10 focused GR suites / 101 tests; resolver contract, syntax, Prettier, diff check | — |
| 2026-10-20 | Client dead-code cleanup | Removed the retired team-rank panel, unused props/theme tokens, and false recent-activity placeholder from Gielinor Rush team stats | Component 352 → 180 lines; 2 component tests added | Focused test, affected-file ESLint, Prettier, production build with baseline warnings | — |
| 2026-10-20 | Client barrel cleanup | Removed the zero-byte `atoms` and `organisms` barrel files after verifying there were no directory-level consumers | 2 unused files removed | Repository import search; production build | — |
| 2026-10-20 | Battleship helper cleanup | Replaced the admin and referee pages' local coordinate-label functions with the tested client helper | 2 duplicate functions removed; all Battleship consumers now use one implementation | 63 helper tests; affected-file ESLint; production build; diff check | — |
| 2026-10-20 | GR client cleanup 11 | Centralized the two million-based GP display contracts while preserving their distinct zero labels | 8 local formatters removed; 1 shared helper and 6 focused assertions added | 2 focused suites / 39 tests; affected-file ESLint; production build; diff check | — |
| 2026-10-22 | GR client cleanup 12 | Centralized threshold-based GP formatting across activity, celebration, event-list, refund, and history displays while preserving wrapper-specific zero and suffix behavior | 3 duplicate formatters removed; 2 wrappers simplified; 7 shared-helper cases added | 5 focused suites / 74 tests; affected-file ESLint and Prettier; production build; diff check | — |
| 2026-10-22 | Group Dashboard formatter cleanup | Centralized the two repeated compact-number precision contracts and removed the widget page's unused formatter/import | 3 duplicate formatters and 1 dead formatter removed; 7 helper cases added | Focused tests; affected-file ESLint; production build; diff check | — |
| 2026-10-22 | Client CSV cleanup | Centralized CSV escaping, row serialization, and browser downloads for Team Balancer, Battleship shot logs, and Spoopy payouts | 3 local download paths and 2 local escapers removed; embedded-quote handling corrected; 8 utility cases added | Focused tests; affected-file ESLint; production build; diff check | — |
| 2026-10-22 | Group Dashboard palette cleanup | Replaced three rank-color arrays with one immutable gold/silver/bronze palette and standardized the compact leaderboard's silver | 3 duplicate constants removed; 2 palette assertions added | Focused tests; affected-file ESLint; production build; diff check | — |
| 2026-10-22 | Event-status map cleanup | Routed Battleship dashboard/event views and Champion Forge dashboard/ref views through their feature-level canonical status maps | 3 duplicate maps removed; 4 status-map assertions added | 2 focused suites / 67 tests; affected-file ESLint; production build; diff check | — |
| 2026-10-22 | Submission-status map cleanup | Centralized pending/approved/denied badge colors and lowercase feed labels across the shared submission card and Champion Forge feed | 3 duplicate maps replaced by 2 immutable canonical maps; 2 assertions added | Focused tests; affected-file ESLint; production build; diff check | — |
| 2026-10-23 | Battleship theme cleanup | Separated shared forest admin/ref shell tokens from the navy participant/guide shell and migrated campaign, setup, info, guide, phase-intro, Teams, and Launch surfaces; removed a shadowed content-selection default | 36 local declarations across 9 consumers and 259 inline sites now use 2 immutable theme maps; 1 duplicate object key removed; 2 focused assertions added | Focused tests; affected-file ESLint and Prettier; production build; diff check | — |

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
| 2026-10-12 | 194,265 | 33 | 95 | 180 | Rewrite History extraction; parent is now 906 lines and leaves the ≥1,000-line bucket |
| 2026-10-12 | 194,416 | 33 | 95 | 180 | First server slice; GR authorization extracted with direct coverage |
| 2026-10-12 | 194,629 | 33 | 95 | 180 | GR query extraction added direct coverage while reducing the parent resolver to 1,898 lines |
| 2026-10-12 | 194,924 | 33 | 95 | 181 | GR lifecycle extraction reduced the parent resolver to 1,576 lines; focused lifecycle coverage added one 300-line module |
| 2026-10-12 | 195,140 | 33 | 95 | 181 | GR team/staff extraction reduced the parent resolver to 1,431 lines with direct authorization and state coverage |
| 2026-10-12 | 195,420 | 33 | 95 | 181 | GR submission extraction reduced the parent resolver to 1,288 lines and centralized its shared location-group rule |
| 2026-10-12 | 195,540 | 33 | 95 | 181 | Added the assembled GR resolver compatibility contract |
| 2026-10-12 | 195,848 | 33 | 95 | 181 | GR buff extraction reduced the parent resolver to 1,069 lines and added direct coverage for all four mutations |
| 2026-10-19 | 197,409 | 33 | 96 | 186 | GR node completion extraction reduced the parent resolver to 570 lines; intervening feature work accounts for the repository-wide growth |
| 2026-10-19 | 197,545 | 33 | 96 | 186 | Remaining node-state mutations moved out; the parent Gielinor Rush resolver is now 359 lines |
| 2026-10-19 | 197,838 | 33 | 96 | 186 | Inn workflows extracted; the 24-line parent now only composes focused Gielinor Rush modules |
| 2026-10-20 | 197,899 | 33 | 96 | 186 | Shared entity-loader boundary completes the planned Gielinor Rush resolver decomposition |
| 2026-10-20 | 197,796 | 33 | 96 | 185 | Retired Gielinor Rush team-stat calculations and placeholder UI removed; focused display coverage added |

## Parking lot

Ideas discovered during cleanup that are valuable but not required for the active slice:

- [ ] Add an automated duplication report if a low-noise tool can be configured.
- [ ] Add dependency-cycle detection after feature boundaries are established.
- [ ] Review whether GraphQL code generation would reduce field-selection drift.
- [ ] Review whether repeated content objects should be schema-validated at startup or in CI.
- [ ] Review Story/debug files separately so production refactors do not accidentally remove useful visual fixtures.
