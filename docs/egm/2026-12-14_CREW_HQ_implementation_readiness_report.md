# Goldfish Review Report

**Target:** `docs/crew-cubed/crew-hq.md` (lines 252-359, "Detailed Implementation"; lines 1-251 read as context)
**Stage:** 9, Implementation Readiness Test. **Date:** 2026-12-14
**Standard:** `implementation-readiness-standard.md`

**Verdict: not ready to build from.** Steps 2 and 4 cannot end green as written, one row would break the local shell if followed, and several rows leave product or design choices to the implementer.

**Counts:** 5 Blockers, 25 Majors, 11 Nits.

Nothing was run (read-only review): no typecheck, no tests. Paths are from the repository root; "desktop" is `apps/desktop-app`.

## Reviewer Status

| Reviewer | Status |
| --- | --- |
| `egm-implementation-readiness` | completed |
| `egm-codebase-details` | completed |
| `egm-style` | completed (repo claims from greps and listings only; source files not opened) |

## Prioritized Findings (Blockers -> Major -> Nits)

### B1. The desktop e2e fails from step 2, and a second e2e fails at the step 4 rename - Severity: Blocker
* **Reviewer Lens:** all three
* **Affected Scope:** lines 289, 294, 304, 319, 320 (and the "each step ends with its tests" promise, line 227)
* **Discrepancy Description**: Step 2 unmounts `CampusCanvas`; the canvas, GPU-memory and no-GPU checks are only dropped in step 4. Evidence in `apps/desktop-app/e2e/crew-blocks.mjs`: `:148`, `:330`, `:362` `waitForSelector('.campus-canvas canvas', ...)`; `:255` `!!(await page.$('canvas'))`; `:350-354` sets `failed = true` when `window.crewCampusDebug?.memory()` is undefined; `:378-389` waits for `.campus.no-3d` and `'3D view is off on this computer.'`. Separately, `apps/desktop-app/e2e/crew-cubed-local-shell.mjs:352` (`button:has-text("Crew Campus")`) and `:357` (`=== 'Crew Campus'`) are in no table and fail when `viewCampus` is renamed.
* **Rationale & Recommendation**: Move "drop the canvas, GPU-memory and no-GPU checks" from row 319 into step 2's row 294, and name the replacement selectors (building root, character button). Add a step 4 row: "`apps/desktop-app/e2e/crew-cubed-local-shell.mjs` | Switch label and assertion 'Crew Campus' become 'Crew HQ'."

### B2. Step 4 deletes files that `main.tsx` still imports; `main.tsx` has no step 4 row - Severity: Blocker
* **Reviewer Lens:** `egm-implementation-readiness`, `egm-codebase-details`
* **Affected Scope:** lines 289, 311-314, 320
* **Discrepancy Description**: `apps/desktop-app/src/renderer/src/crew-blocks/main.tsx:11` `import { CampusList } from './CampusList'`; `:14` `import { campusView } from './campus/model'`; `:15` `import type { Picked } from './campus/build'`; `:18` imports `./campus.css`; `:103` calls `campusView(snapshot, strings, chiefPicture)`, which feeds `AgentCard`, `BuildingCard` and the ghost-close effect (`:103-104, 150, 166-171`); `:149` uses `strings.noWebgl`, `:205` `strings.hint`. Row 289 only says "Mounts `Building` in place of `CampusCanvas`", so all of this survives step 2 and breaks `ts-check` after step 4 (`tsconfig.web.json` includes `src/renderer/**/*`).
* **Rationale & Recommendation**: Add a step 4 row for `main.tsx` listing what goes (the `CampusList`, `campusView`, `Picked` imports; `no3d` / `onUnavailable` / `onAvailable` / `townOnly` / `focus` / `reveal` / `listOpen` state; the hint paragraph; the `noWebgl` line) and name the function, with its signature, that now supplies the selected agent and Dept. to the cards (for example in `hq/adapt.ts`). In row 289 say what step 2 keeps, and that `<p className="campus-hint">` ("Drag to turn, scroll or pinch to zoom.") goes in step 2. Add `main.tsx` to step 3 too (it must mount `Stage`).

### B3. Deleting `CampusList.tsx` is a product decision, not an import question - Severity: Blocker
* **Reviewer Lens:** all three
* **Affected Scope:** lines 312, 358
* **Discrepancy Description**: The import claim is right (only `main.tsx:11`). But `CampusList.tsx` is the only home of search (`:87`), the New Dept. button (`:88`), the "Needs you" section and "Requests waiting on you: {n}" (`:93-98`), the Dept. actions button (`:113`) and the spoken hand-off live region (`:61-72`, `:132`). `two-views.md:44-49` records these as the list's features in the narrow over-the-chat layout. `main.tsx:130-132` opens the list when the HQ building is picked. e2e lines `139`, `234-241`, `249`, `264-323`, `363-371` depend on `.campus-list-scroll`, `.campus-row`, `.campus-pending`, `[aria-live="polite"]`, `.campus-toggle`, `.campus-panel`.
* **Rationale & Recommendation**: Decide now and delete the bullet at 358. Either keep `CampusList.tsx` (then `ListAgent`, `ListBuilding` and `needsYou` from `campus/model.ts` must move to a named surviving file, not be deleted), or delete it and add rows saying where New Dept., the pending count, search, Dept. actions and the hand-off announcement live in the 2D view, with the e2e sections rewritten.

### B4. The phone strings rows name the wrong files, and "English first" does not typecheck - Severity: Blocker
* **Reviewer Lens:** all three
* **Affected Scope:** lines 335, 352 (and 334's "the only Rerun edit on the phone")
* **Discrepancy Description**: Row 335 offers two places and picks neither. `apps/mobile/crew-cubed/locales/*` (17 files) are the iOS permission prompts: `scripts/crew-cubed-sync.mjs:45` and `patch-surface.md:51`; editing them changes the Expo config and so the fingerprint (`patch-surface.md:58-60`), which defeats the over-the-air goal. The real hook is `apps/mobile/src/config/crew-cubed-messages.ts`, merged at `apps/mobile/src/i18n/messages.ts:273` (`withCrewCubedTexts`). That file is typed `CREW_CUBED_MESSAGES: Record<Locale, CrewCubedTexts>` (`crew-cubed-messages.ts:6-8`) with all 17 locales filled, so a key added for English only is a type error. Row 352's "the phone's 16 locale files" do not exist; it is that one file.
* **Rationale & Recommendation**: Row 335 becomes: "`apps/mobile/src/config/crew-cubed-messages.ts` | Add the exact keys (Crew HQ, Conversation, Chief's Office, Executive Suite, the five status labels) to `CrewCubedTexts`; English text in all 17 entries until step 7 (or make the group optional with an English fallback: pick one). `crew-cubed-messages.test.ts` extended." Row 352 names the same file.

### B5. The "Drop `pictureTile`" row names the wrong file and misses one that fails typecheck - Severity: Blocker
* **Reviewer Lens:** `egm-codebase-details`, `egm-implementation-readiness`
* **Affected Scope:** line 316
* **Discrepancy Description**: `apps/desktop-app/src/main/crew-blocks/pictures.ts` has no `pictureTile`; it has `tile128` (`pictures.ts:19` `export type SizedPicture = { card256: string; tile128: string }`), which the local shell still reads: `src/main/crew-cubed/local-shell/register.ts:65` `if (sized) pictures[id] = sized.tile128`, asserted at `crew-campus-test/data.test.ts:125,150`. `pictureTile` lives in `shared/crew-blocks/types.ts:35` (comment `:25-26`), `main/crew-blocks/register.ts:148,150` and `main/crew-blocks/data.ts:127` (`pictureTile: null,`), and `data.ts` is not in the row. Its only reader is `campus/model.ts:59`.
* **Rationale & Recommendation**: The row becomes `types.ts`, `register.ts:148,150`, `data.ts:127`; state that `pictures.ts` is unchanged and `tile128` stays for the local shell. Also say which picture the 2D character body uses (`pictureUrl` at 256 px or a kept 128 px field).

### M1. `isCrewHqBox` is private, and its move sits in the wrong step - Severity: Major
* **Reviewer Lens:** all three
* **Affected Scope:** lines 287, 314, 331
* **Discrepancy Description**: `apps/desktop-app/src/shared/crew-blocks/campus.ts:113` `function isCrewHqBox(...)` is not exported and is used only at `:125`. `hq/adapt.ts` needs it in step 2; row 314 moves it "first" in step 4. The phone adapter needs the same rule, so a desktop-only home forces a copy (repo `CLAUDE.md`: "never paste a copy").
* **Rationale & Recommendation**: Move it in step 1 into the contracts model (exported, tested), with `campus.ts` importing it until step 4; or define Chief's Dept. as the Dept. of `chiefIdOf(...)` (`packages/contracts/src/crew-cubed-chief.ts`) and drop the name rule. Pick one, and remove "moves to the desktop adapter first" from 314.

### M2. The hand-off tracker move is under-specified and names the wrong caller - Severity: Major
* **Reviewer Lens:** `egm-implementation-readiness`, `egm-codebase-details`, `egm-style`
* **Affected Scope:** lines 268, 273, 274
* **Discrepancy Description**: `HandoffTracker` (`src/main/crew-blocks/handoffs.ts:29-64`) is separable from `readOverview`, but returns the desktop type `Handoff` (`handoffs.ts:7`, defined at `shared/crew-blocks/types.ts:66`), which `packages/contracts` cannot import. The caller is `register.ts:15, 40, 207, 227, 328`, not `handoffs.ts`. The test imports from the desktop path (`crew-campus-test/handoffs.test.ts:4`). "Follows the move" is not an instruction.
* **Rationale & Recommendation**: State that `Handoff` moves to `crew-cubed-hq/events.ts` and `types.ts` re-exports it; that `handoffs.ts` keeps `readOverview` and re-exports `HandoffTracker` (or `register.ts` imports it from `@rerun/contracts`: pick one); and whether the tracker cases move to `events.test.ts` or stay as a desktop test.

### M3. The `workspaceName` rows miss the files that change - Severity: Major
* **Reviewer Lens:** `egm-implementation-readiness`, `egm-codebase-details`
* **Affected Scope:** lines 275-276 (and the claim at line 97)
* **Discrepancy Description**: The name is not dropped in `data.ts`; it is in the `/api/v1/workspaces` read at `register.ts:199`, and `resolveWorkspace` (`data.ts:88-93`) returns only the id. A new required field breaks the literal at `register.ts:172`, the `snapshotFrom(...)` call at `register.ts:215` (`data.ts:117` has no name parameter), and the typed fixtures at `crew-campus-test/campus-scene.test.ts:18` and `campus-view.test.ts:11`. The e2e fixture's `/api/v1/me` carries no name (`e2e/crew-blocks.mjs:76`); only `/api/v1/workspaces` does (`:72`).
* **Rationale & Recommendation**: Add `main/crew-blocks/register.ts` to the row; give the type (`workspaceName: string | null`), the source (the resolved `/api/v1/workspaces` entry), the new `snapshotFrom` parameter, the value used in `withNote`, and list the two fixtures.

### M4. `BuildingCard.tsx` does not import `campus/model`; the replacement type is unnamed - Severity: Major
* **Reviewer Lens:** all three
* **Affected Scope:** line 313
* **Discrepancy Description**: `BuildingCard.tsx:5-8` imports react, `actions`, `labels`, `strings`. Only `AgentCard.tsx:12` has `import type { ListAgent } from './campus/model'`. `ListAgent` (`campus/model.ts:15`) is a desktop card shape with `boxLabel`, `picture` and the desktop status words, not a model type; "the model" also collides with the deleted `campus/model.ts`.
* **Rationale & Recommendation**: Row names `AgentCard.tsx` only: "`ListAgent` moves to `apps/desktop-app/src/renderer/src/crew-blocks/hq/adapt.ts`" (or the chosen file).

### M5. `hires.ts` is not new-hire logic; the Core Crew floor is dropped silently; "good read" is undefined - Severity: Major
* **Reviewer Lens:** `egm-codebase-details`, `egm-style`
* **Affected Scope:** lines 268, 314
* **Discrepancy Description**: `shared/crew-blocks/hires.ts` holds `FOUR_TEMPLATE_IDS` (empty) and `isOfTheFour`; its only importer is `campus.ts:7`. So `events.ts` new-hire detection is written from scratch, and the Why "3D layout, routes and colours" does not cover it. `withMoods` (`data.ts:135`) re-pushes snapshots with the same `fetchedAt`, so pushes are not reads.
* **Rationale & Recommendation**: Say that `hires.ts` is the Core Crew floor rule and goes with the 3D layout, and that new-hire detection is new. Define a good read on the desktop: `Snapshot.note === null` and a changed `fetchedAt`.

### M6. Step 3 has no row wiring hand-off and new-hire events - Severity: Major
* **Reviewer Lens:** `egm-implementation-readiness`
* **Affected Scope:** lines 298-305, 343-346 (order of work, line 221)
* **Discrepancy Description**: "Two good reads in a row", "failed read" and "workspace switch" are known in main (`register.ts:205-209, 241-243`); the renderer sees only `snapshot.note`. No row says where the detector runs on either app.
* **Rationale & Recommendation**: Add a row: either `main/crew-blocks/register.ts` plus a new channel in `shared/crew-blocks/channels.ts`, `preload/crew-blocks.ts` and `CrewBlocksApi` (`types.ts:71`), or the renderer with a stated rule. Add the phone equivalent in step 6 (which file owns the tracker instance; `HomeCoworker.latest`, `components/home/board.ts:17`, already carries the data).

### M7. The rename row puts the visible name in the wrong files and misses others - Severity: Major
* **Reviewer Lens:** all three
* **Affected Scope:** lines 320, 321, 323
* **Discrepancy Description**: `window.ts`, `bar.ts`, `shared/crew-shell/strings.ts:4` and `crew-bar/main.tsx:3` hold the name only in comments (`crew-bar/main.tsx:46` uses the key `strings.viewCampus`). The user-visible strings are all in `shared/crew-blocks/strings.ts:7, 8, 19, 20 ("the last town we saw"), 54, 55`. Unlisted: `apps/desktop-app/src/renderer/crew-blocks.html:6` `<title>Crew Campus</title>`; `main/crew-blocks/register.ts:361` log tag `[crew-campus]`; comments in `renderer/src/crew-blocks/{AgentCard,BuildingCard,FinishPanel}.tsx`, `labels.ts:1`, `preload/crew-blocks.ts`, `vitest.crew-campus.config.ts:1-5`, `crew-campus-test/in-main-window.test.ts:9`, `ipc.test.ts:44,48`, `test/crew-cubed-views.test.ts:1`, and `main/crew-cubed/local-shell/model.ts:33,95`, `local-shell/register.ts:53` (row 321's glob `main/crew-cubed/*` does not reach `local-shell/`). Docs: `docs/crew-cubed/building-rename.md` has one match and is not in row 323.
* **Rationale & Recommendation**: List the string keys and their new texts; add `crew-blocks.html`; say whether the key `viewCampus` is renamed. Replace row 321 with an acceptance command: `rg -n "Crew Campus" apps packages scripts .github CREW_CUBED_SYNC.md docs/crew-cubed` returns only an explicit allow-list. Add `building-rename.md` to row 323.

### M8. More strings lose their only reader than the three named - Severity: Major
* **Reviewer Lens:** `egm-codebase-details`, `egm-implementation-readiness`
* **Affected Scope:** line 320
* **Discrepancy Description**: `notSeated` is a list label, not 3D-only (`campus/model.ts:76, 84`). If `campus/model.ts` and `CampusList.tsx` go, these also lose their readers (`strings.ts:17-37`): `topFloor`, `floor`, `coreCrew`, `more`, `waitingMore`, `search`, `noMatch`, `needsYou`, `pending`, `handoff`, `someone`, `showList`, `hideList`, `agents`. Repo `CLAUDE.md`: "nothing left without a reader".
* **Rationale & Recommendation**: Give the full list, conditional on the B3 decision; grep each before deleting.

### M9. The tsconfig row is incomplete - Severity: Major
* **Reviewer Lens:** `egm-codebase-details`, `egm-implementation-readiness`
* **Affected Scope:** line 318 (and 292-293)
* **Discrepancy Description**: `apps/desktop-app/tsconfig.crew-campus-test.json:25` is the vendor typings line; `:24` `"src/renderer/src/crew-blocks/campus/**/*"` also points at a deleted folder.
* **Rationale & Recommendation**: Drop both in step 4. In step 2 add `"src/renderer/src/crew-blocks/hq/**/*"` so the two new tests typecheck.

### M10. Row 322 states no action for four files - Severity: Major
* **Reviewer Lens:** all three
* **Affected Scope:** line 322
* **Discrepancy Description**: `scripts/crew-cubed-sync.mjs`: `CAMPUS_PATHS` (`:72-82`) stays valid, but `apps/desktop-app/scripts/crew-hq-measure.mjs` is outside it and would survive `--campus-off` as an orphan; the new contracts export line must not end in `// [CREW-CUBED] Blocks` or the counts at `:63-68` break; `:57` bans `/\bBox(es)?\b/` in `strings.ts`; flags `--campus-off` / `--or-campus-off` (`:8-9, 306-308`) carry the old name. `crew-cubed-campus-canary.yml`: `:12` name, `:26` issue title (used as a search key at `:145`, so renaming orphans the open issue), label `crew-campus` (`:123, 144`); `:74-75` reference the two test configs, which survive. `crew-cubed-follow-rerun.yml`: wording at `:138, 141, 174, 182-186`. `CREW_CUBED_SYNC.md`: section at `:90-144`, `:164`. No vendor path, three.js name or deleted test name appears in any of the four.
* **Rationale & Recommendation**: One row per file saying what is renamed and what is kept. Add `crew-hq-measure.mjs` (and any shared fixture module) to `CAMPUS_PATHS`; state that `packages/contracts/src/crew-cubed-hq` must not be added (the phone depends on it).

### M11. `packages/contracts` has no test runner, and no CI job runs the model tests - Severity: Major
* **Reviewer Lens:** `egm-codebase-details`, `egm-implementation-readiness`
* **Affected Scope:** line 271
* **Discrepancy Description**: `packages/contracts/package.json` scripts are `build`, `dev`, `clean`, `lint`; no vitest dependency. Contracts tests run from `apps/ui/vitest.config.ts:43`, or as `scripts/crew-cubed-sync.mjs:159-162` does (desktop's vitest binary, cwd `packages/contracts`, one named file). The canary installs only `rerun-desktop...` (`crew-cubed-campus-canary.yml:70`) and never runs contracts tests.
* **Rationale & Recommendation**: State the command (for example `cd packages/contracts && ../../apps/desktop-app/node_modules/.bin/vitest run src/crew-cubed-hq`) and add it to the canary's release gate, as a row.

### M12. The contracts folder breaks the package's convention and risks export clashes - Severity: Major
* **Reviewer Lens:** `egm-codebase-details`
* **Affected Scope:** lines 262-272
* **Discrepancy Description**: The package can hold the code: `tsc -p tsconfig.json` to `dist`, `strict`, `noUnusedLocals`, `noUnusedParameters`, `verbatimModuleSyntax`, NodeNext, `.js` suffixes on every relative import, tests excluded from the build (`tsconfig.json:17`). But every Crew Cubed file there is flat (`src/crew-cubed-<topic>.ts`); there are no subfolders. The root index is all `export *` (`index.ts:127-131` are the marked lines), so a duplicate name is TS2308: `AgentStatus` exists at `board.ts:58`; `./input.js` is already exported at `index.ts:27`; `crew-cubed-building.ts` already exists and means the Box-to-Building words.
* **Rationale & Recommendation**: State the exact export line (`export * from './crew-cubed-hq/index.js' // [CREW-CUBED] ...`), require `.js` suffixes inside the folder and an `Hq` prefix on every exported name (`HqStatus`, `HqInput`, ...), and rename `building.ts` to avoid the clash of meaning. Note that both apps consume `dist`, so `pnpm --filter @rerun/contracts build` precedes every app check.

### M13. No acceptance commands per step - Severity: Major
* **Reviewer Lens:** `egm-implementation-readiness`
* **Affected Scope:** lines 256-353 (line 227 says only "its tests")
* **Discrepancy Description**: No step says what command proves it done. The brand check and drift check promised at line 227 have no rows either.
* **Rationale & Recommendation**: Add a "Done when" line per step from the commands in the repo: `pnpm --filter @rerun/contracts build`; the model test command (M11); `pnpm --filter rerun-desktop ts-check`; `pnpm --filter rerun-desktop test`; `pnpm --filter rerun-desktop exec tsc --noEmit -p tsconfig.crew-campus-test.json`; `pnpm --filter rerun-desktop exec vitest run -c vitest.crew-campus.config.ts`; `pnpm --filter rerun-desktop build` then `node apps/desktop-app/e2e/crew-blocks.mjs` and `node apps/desktop-app/e2e/crew-cubed-local-shell.mjs`; `node scripts/crew-cubed-sync.mjs --check`; `pnpm hygiene:diff`; `jest` in `apps/mobile`.

### M14. `onBattery` is not battery saver, and the phone has no battery source - Severity: Major
* **Reviewer Lens:** `egm-codebase-details`, `egm-style`
* **Affected Scope:** line 300 (and 147, 346)
* **Discrepancy Description**: `register.ts:168` sends `onBattery: powerMonitor.isOnBatteryPower()` (re-sent at `:384-385`): unplugged, not battery saver. No phone row reads a battery state; a battery module may be native and move the fingerprint.
* **Rationale & Recommendation**: Reword: "cap of 2 when `onBattery` is true (laptop unplugged)". For the phone, name the source or state "the phone has no cap of 2".

### M15. "One marked line" in `HomeScreen.tsx` cannot hold the change - Severity: Major
* **Reviewer Lens:** all three
* **Affected Scope:** line 334 (and 193)
* **Discrepancy Description**: "Already hooked" is correct (`apps/mobile/src/components/home/HomeScreen.tsx:30, 37, 65, 92, 93, 129, 137, 180`). But the body is one `ScrollView` (`:146-217`) with absolutely positioned header and bottom bar (`:221-226`): the switch needs an import, a state read, a conditional and the switch element. `HomeScreen` also renders as a `sidebar` on wide windows (`:53`); behaviour there is undecided.
* **Rationale & Recommendation**: Write the actual lines (or a wrapper component with its props), the sidebar rule, and the count for `patch-surface.md`.

### M16. The debug object has no name or shape - Severity: Major
* **Reviewer Lens:** `egm-implementation-readiness`, `egm-style`
* **Affected Scope:** lines 303, 304, 305
* **Discrepancy Description**: The e2e and the "at full cap" measurement depend on it. Today's is declared at `CampusCanvas.tsx:164` and read at `e2e/crew-blocks.mjs:243, 350, 352`. No row says in which step `crewCampusDebug` is removed.
* **Rationale & Recommendation**: Give the global's name and TypeScript type in row 303, how full cap is forced for the measurement, and the step in which the old object goes (step 2, with the canvas).

### M17. The measuring script has unstated inputs - Severity: Major
* **Reviewer Lens:** all three
* **Affected Scope:** lines 260, 261 (and the 200-member fixture, line 204)
* **Discrepancy Description**: The "fixed 30-member fixture" does not exist; the fake hub is inline and private in `e2e/crew-blocks.mjs:31-81`. `app.getAppMetrics()` is reachable only through Playwright's `app.evaluate` (as at `:93`), on a built app. Three runs are needed (3D, HQ idle, HQ at full cap) but no mode switch is named.
* **Rationale & Recommendation**: Add a row for a shared fixture module (for example `apps/desktop-app/e2e/crew-hub-fixture.mjs`, imported by both, 30 and 200 members) or state the script is self-contained; give the invocation, arguments and output format; say whether the script survives step 4.

### M18. The set art is authored twice, and the phone copy is unchecked - Severity: Major
* **Reviewer Lens:** all three
* **Affected Scope:** lines 284, 292, 330
* **Discrepancy Description**: Desktop `.svg` files (284) and phone `art/corporate.ts` "as SVG markup" (330) with no generation step. `hq-art.test.ts` sums only the desktop folder.
* **Rationale & Recommendation**: Name the source and the generator ("generated from `.../hq/art/corporate/*.svg` by `<script>`; a test fails when stale"), or one shared location. Also state how the desktop loads the SVGs (Vite `?url`, `import.meta.glob` or CSS `url()`).

### M19. Phone rows leave choices open - Severity: Major
* **Reviewer Lens:** `egm-implementation-readiness`, `egm-style`, `egm-codebase-details`
* **Affected Scope:** lines 332, 344, 346 (and 174, 188, 215, 235)
* **Discrepancy Description**: `useHomeView.ts` has no storage location, though `two-views.md:235-236` fixes it (`Paths.document/home-view/<workspaceId>.json`, the `usePinnedAgents.ts:8-9` pattern). `useMotionAllowed.ts` names no APIs: Jest stubs `expo-router` with only `router` (`apps/mobile/jest.setup.js:47`) and pins reduced motion to `false` (`jest.setup.js:4`), so the tests must mock both. "Tests beside each" names no files. The phone clock override (line 174) and the fingerprint check (lines 188, 215, 235) have no rows.
* **Rationale & Recommendation**: Put the storage path in row 332; name the APIs and the mocks in 344; name `useMotionAllowed.test.ts` and `Stage.test.tsx` with their cases (background, blur, lock, reduced motion, cap of 4); add `apps/mobile/src/components/hq/clock.ts` (new) to step 5; add a fingerprint row with its command to steps 5 and 6.

### M20. The two trials have no step and no rows - Severity: Major
* **Reviewer Lens:** `egm-style`
* **Affected Scope:** lines 212-215 against 219-225 and sections 1-7
* **Discrepancy Description**: They are "before the build", but the steps start at "Baseline and model". The desktop trial decides the rig structure, which changes `poses.ts` (265) and `Character.tsx` (286).
* **Rationale & Recommendation**: Add "### 0. Trials (throwaway, not merged)" with two rows (path or channel, 200 rigs with 6 walking, pass criteria including the fingerprint) and add step 0 to the list at 219.

### M21. `campus.css` has no row, and files touched by several steps do not say what each step does - Severity: Major
* **Reviewer Lens:** `egm-style`, `egm-implementation-readiness`, `egm-codebase-details`
* **Affected Scope:** lines 290, 291, 320, 352 (`strings.ts`); 275, 316 (`types.ts`); 294, 304, 319 (`e2e/crew-blocks.mjs`); 278, 323; 323, 353
* **Discrepancy Description**: `main.tsx:18` imports `./campus.css` (65 matches for campus/canvas/no-3d/town), which also carries the card, button and status classes that `AgentCard`, `BuildingCard` and `FinishPanel` keep using. `hq.css` sits in `crew-blocks/` while `rig.css` sits in `hq/`. "Themes" in row 290 is ambiguous now that `themes.ts` is deleted (it is unrelated to `?theme=`, `main.tsx:27`).
* **Rationale & Recommendation**: Add a step 4 row: "`campus.css` | 3D rules removed; card and list rules kept (or moved to `hq.css`)". Write "light and dark" in 290. For each repeated file, say per step what that step does; row 291 should say the old "Crew Campus" strings stay until step 4.

### M22. Taps have no row - Severity: Major
* **Reviewer Lens:** `egm-style`
* **Affected Scope:** lines 286, 313 against 183, 220
* **Discrepancy Description**: No row wires a character click to `openAgent` (`types.ts:76`, `register.ts:374`) or a Dept. sign click to today's Dept. card.
* **Rationale & Recommendation**: Add to 286: "Click calls `openAgent`." Add to step 2: "`.../hq/Room.tsx` | The Dept. sign is a button that opens `BuildingCard`."

### M23. Old names are kept without a stated rule - Severity: Major
* **Reviewer Lens:** `egm-style`, `egm-implementation-readiness`
* **Affected Scope:** lines 254, 274, 292-293, 317-318 against Goal 9 (line 47)
* **Discrepancy Description**: The tables keep `crew-campus-test/`, `tsconfig.crew-campus-test.json`, `vitest.crew-campus.config.ts`, the `crew-blocks` folders, `.campus-*` CSS classes, `createCampusView`, the `[crew-campus]` log tag, CI labels and script flags, by silence.
* **Rationale & Recommendation**: Add to line 254: "Code identifiers, folder names, the test folder, CI labels and script flags keep their old names; only text a person reads changes." Or add rename rows.

### M24. The `patch-surface.md` rows promised at line 254 are not scheduled - Severity: Major
* **Reviewer Lens:** `egm-style`
* **Affected Scope:** lines 254, 272, 323, 334, 353
* **Discrepancy Description**: `patch-surface.md` appears only at 323 (rename) and 353 ("Final state"), though step 1 adds a marked export line and step 5 adds marked lines to `HomeScreen.tsx` (its per-file row is `patch-surface.md:106`).
* **Rationale & Recommendation**: Add a `patch-surface.md` row to steps 1 and 5 with the new counts.

### M25. Step 7's languages contradict a Non-Goal, and existing helpers are not named for reuse - Severity: Major
* **Reviewer Lens:** `egm-style`, `egm-codebase-details`
* **Affected Scope:** line 352 against lines 56, 225; lines 300, 301, 332, 344
* **Discrepancy Description**: Line 56 lists "the 16 other languages in the first stack" as a Non-Goal, yet step 7 of the same stack delivers them; `strings.ts:60` is `BY_LOCALE = { en }` and the row names no mechanism. Separately, the plan rewrites what exists: desktop `useReducedMotion` and `useDark` (`main.tsx:26-49`); `WindowStatus { state: 'front'|'behind'|'hidden'; onBattery }` via `api.onWindowStatus` (`main.tsx:66, 94`); `lookOf` / `chiefLookOf` (`shared/crew-blocks/looks.ts`); phone `usePinnedAgents.ts`; the `covered` shared value from `useFocusEffect` (`HomeScreen.tsx:68-76`); `useReducedMotion` from Reanimated; `moodStatus` and `toHomeCoworkers` (`components/home/board.ts:27, 43`); `chiefIdOf`.
* **Rationale & Recommendation**: Move the language row out of this stack or change line 56, and say whether the 16 languages go inline in `strings.ts` or in sibling files. Name each helper in the row that should use it; `Stage.tsx` cancels on `state === 'hidden'` rather than adding a visibility listener.

### N1. `crew-hq.md` is marked "(new)" but exists - Severity: Nit
* **Reviewer Lens:** all three
* **Affected Scope:** line 277
* **Discrepancy Description**: The file is this document.
* **Rationale & Recommendation**: "First committed here; Status line set to 'step 1 built'."

### N2. Abbreviated and wildcard paths - Severity: Nit
* **Reviewer Lens:** `egm-style`, `egm-implementation-readiness`
* **Affected Scope:** lines 254, 271, 276, 284-290, 300-303, 311-316, 320-321
* **Discrepancy Description**: "Paths are from the repository root" is followed by `.../hq/`, `main/crew-blocks/register.ts`, `bar.ts`, `*.test.ts`, `*.svg`.
* **Rationale & Recommendation**: Define the prefix once or write full paths; list the model test files and the SVG layer names, which `Room.tsx` and the set map must reference.

### N3. Cells that state no action - Severity: Nit
* **Reviewer Lens:** `egm-style`
* **Affected Scope:** lines 276, 304, 323, 337, 353
* **Discrepancy Description**: "Same.", "The cost checks of the table above", "Name and description updated" (8 files), "The new screen.", "Final state."
* **Rationale & Recommendation**: One concrete action each; name the table ("Cost: what is promised and how it is checked").

### N4. Edge-case list wording and gaps - Severity: Nit
* **Reviewer Lens:** `egm-style`
* **Affected Scope:** line 271
* **Discrepancy Description**: "member" for "Crew Member"; "hidden Dept." against line 108's "a Dept. the caller cannot see"; "an empty Dept." and "reduced motion returns nothing" (line 151) are missing.
* **Rationale & Recommendation**: Align the terms and add the two cases.

### N5. The Why of the numbers row contradicts the plan - Severity: Nit
* **Reviewer Lens:** `egm-style`
* **Affected Scope:** line 261 against 209 and Goal 5
* **Discrepancy Description**: "Before the pull request" against "in the first pull request".
* **Rationale & Recommendation**: "Goal 5: 3D numbers recorded before the 3D code is deleted."

### N6. `vendor/*` should be listed by name - Severity: Nit
* **Reviewer Lens:** `egm-implementation-readiness`
* **Affected Scope:** line 311
* **Discrepancy Description**: "Five files" is confirmed: `LICENSE-three`, `OrbitControls.d.ts`, `OrbitControls.js`, `three.module.min.d.ts`, `three.module.min.js`.
* **Rationale & Recommendation**: List them.

### N7. The "no route file" belief can be closed - Severity: Nit
* **Reviewer Lens:** all three
* **Affected Scope:** line 359
* **Discrepancy Description**: The screen is a component inside `HomeScreen.tsx`; tests already stub `router.push`.
* **Rationale & Recommendation**: Move to step 5 as a check ("no file added under `apps/mobile/src/app/`; the tap uses the existing chat route") and delete the bullet.

### N8. The status mapping is not written out - Severity: Nit
* **Reviewer Lens:** `egm-codebase-details`
* **Affected Scope:** lines 293, 331
* **Discrepancy Description**: Desktop `StatusLook` is `working|waiting|error|idle|offline`, with `offline` covering disabled and asleep (`looks.ts:8-27`). Phone `AgentStatus` is `idle|working|error|waiting_human|offline`, with `paused` separate (`packages/contracts/src/board.ts:57`; `apps/mobile/src/components/home/board.ts:43`).
* **Rationale & Recommendation**: Add the table mapping each to the five.

### N9. The desktop Chief of Staff is not covered by the adapter row - Severity: Nit
* **Reviewer Lens:** `egm-codebase-details`
* **Affected Scope:** line 287
* **Discrepancy Description**: `CHIEF_ID = 'chief-of-staff'` (`types.ts:59`) is not in `snapshot.agents` and wears `chief.png` (`campus/model.ts:54-58`; also read at `e2e/crew-blocks.mjs:26`).
* **Rationale & Recommendation**: Say how he is adapted, and that `chief.png`, `labels.ts` and `FinishPanel.tsx` stay.

### N10. The spoken label has no key or template - Severity: Nit
* **Reviewer Lens:** `egm-implementation-readiness`
* **Affected Scope:** line 291
* **Discrepancy Description**: Status words already exist (`strings.ts:22` `look: {...}`).
* **Rationale & Recommendation**: Give the key and template ("{name}, {dept}, {status}") and reuse `look`.

### N11. Rows carry no uniform Create / Modify / Delete mark - Severity: Nit
* **Reviewer Lens:** `egm-codebase-details`
* **Affected Scope:** lines 256-353
* **Discrepancy Description**: "(new)" covers Create only; mixed rows such as 311-316 rely on prose.
* **Rationale & Recommendation**: Add the mark to the Change cell.

## Verified correct

* **Existence.** Every existing file named in the tables is at its path: the five `campus/` files, the five `vendor/` files, `CampusCanvas.tsx`, `CampusList.tsx`, `AgentCard.tsx`, `BuildingCard.tsx`, the eight `shared/crew-blocks` files, `shared/crew-shell/strings.ts`, `crew-bar/main.tsx`, the six `main/crew-blocks` files, the nine tests of row 317 plus `handoffs.test.ts` and `data.test.ts`, `tsconfig.crew-campus-test.json`, `e2e/crew-blocks.mjs`, `scripts/crew-cubed-sync.mjs`, both workflows, `CREW_CUBED_SYNC.md`, the eight docs of row 323 and `mobile-app.md`.
* **Deletion order.** Apart from B2, B3 and M4, no importer survives step 4. `hires.ts` is imported only by `campus.ts:7`. `themes.ts` only by `CampusCanvas.tsx:9`, `campus/build.ts:8`, `campus/model.ts:11` and its test. `scene.ts` and `routes.ts` only by `campus/*`, `CampusCanvas.tsx` and their tests. `shared/crew-blocks/campus.ts` only by `campus/model.ts:7`, `scene.ts:7` and four tests. `motion.ts` by `CampusCanvas.tsx:7`, `campus/life.ts:9`, two tests and `types.ts:8`, which row 315 handles (`WindowState` is defined at `motion.ts:6`, re-exported at `types.ts:11`; `register.ts:8`, `schedule.ts:6`, `window.ts:9` import it from `types`). Nothing in `src/main`, `src/preload`, `e2e` or `scripts` imports any of them.
* **Tests.** The nine tests listed for deletion are exactly those that import deleted code; `actions`, `data`, `handoffs`, `in-main-window`, `ipc`, `looks`, `schedule`, `crew-cubed-hosted-page` do not. The 3D tests and the canary's config stay green through steps 1-3; only the e2e breaks.
* **Build config.** No electron-vite or electron-builder change is needed: the page entry stays `crew-blocks.html` (`electron.vite.config.ts:69`), there is no vendor copy step, and `files: ['out/**/*', ...]` (`electron-builder.config.ts:56`) covers bundled art. No preload change is needed unless M6 adds a channel.
* **three.js.** Vendored only under `renderer/src/crew-blocks/vendor/`; not in `apps/desktop-app/package.json`; no notice outside `vendor/LICENSE-three` names it in the files searched.
* **Contracts.** The desktop main bundles `@rerun/contracts` from `dist` (`electron.vite.config.ts:30`; workspace dependency at `apps/desktop-app/package.json:30`); the renderer already imports it (`labels.ts:7`); `crew-campus-test` resolves it the same way and the canary builds it first (`:71`). `packages/contracts/src/index.ts:127-131` is already hooked.
* **Phone.** `react-native-svg`, `react-native-reanimated` and `expo-image` are dependencies (`apps/mobile/package.json:33, 57, 60`); `react-native-svg` is in `transformIgnorePatterns` and Reanimated is mocked (`jest.config.js:11`, `jest.setup.js:4`); there is no `testMatch` override, so `src/components/hq/*.test.tsx` is picked up; `HomeScreen.tsx:1` already imports `@rerun/contracts` under Jest.
* **Other claims.** `openAgent`, `crewCampusDebug`, `onBattery`, `?theme=`, `notSeated`, `noWebgl`, `hint` exist.

## Not verified

* Whether `expo-image` renders in Jest without a mock, and whether Jest transforms a new sub-folder of the contracts `dist`.
* Whether `ci.yml` or another workflow runs contracts tests (a grep of `.github/workflows/*.yml` for `packages/contracts` found nothing), and whether the follow-rerun gate builds contracts before `ts-check`.
* Whether a NOTICE or third-party licence file outside the root and desktop app names three.js.
* `packages/contracts/src/dist.test.ts` and `apps/mobile/src/config/crew-cubed-messages.test.ts` were not opened; either may need a line for the new exports or keys.
* Whether `me.workspace.name` exists on the phone (line 97, outside the target range).
* Whether every string in M8 has no reader outside the files opened.
* Git state: the directory is not a git repository here, so "new" against existing could not be checked from history.
