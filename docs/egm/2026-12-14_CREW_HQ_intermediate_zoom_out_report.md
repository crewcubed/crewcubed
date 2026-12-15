# Goldfish Review Report

**Target:** `docs/crew-cubed/crew-hq.md` (full file, 538 lines)
**Stage:** 8, Intermediate Zoom Out (re-audit after fixes). **Mode:** REVIEW. **Date:** 2026-12-14
**Standard:** `resources/document_standards/zoom-out-standard.md`
**Reviewer:** `egm-zoom-out`, completed. Nothing was run; findings come from reading the document, the four earlier reports, the notes and the code.

| Severity | Count |
| --- | --- |
| Blocker | 0 |
| Major | 6 |
| Nit | 13 |

The document passes context sufficiency and root-problem focus. Alignment against a root `README.md` was not checked.

## Were the earlier Blockers and Majors really fixed

**All ten Blockers are fixed in the document text.**

| Earlier Blocker | Where it is fixed |
| --- | --- |
| Critic B1 (hand-off moves working characters) | line 292 |
| Critic B2 (per-floor scrolling) | lines 196, 315, 326 |
| Critic B3 ("hidden" undefined) | lines 267-276, 339 |
| Critic B4 (cap has no unit) | lines 52-53, 243, 258-259, 340 |
| Critic B5 ("stage" and "set" overloaded) | lines 45-48 |
| Readiness B1 (e2e fails from step 2) | lines 454, 468, 490 |
| Readiness B2 (`main.tsx` rows) | lines 449, 467, 480 |
| Readiness B3 (deleting the list) | lines 299-303, but see M3 |
| Readiness B4 (phone strings) | lines 329, 509 |
| Readiness B5 (`pictureTile`) | line 484 |

**Majors listed as fixed that are only partly fixed:**

- Zoom-out M4 (Chief of Staff): see M2.
- Zoom-out M9 (library before the first recording): see M5.
- Readiness M25 (languages): see M6.
- Zoom-out M1 / Readiness B3 (the list): see M3.
- Critic M1 and Readiness M6 (who owns memory): see M4.

Comprehension M1-M14 cannot be judged, because their itemised findings were lost.

## Majors

### M1. "Fresh and healthy" is mixed up with "good read", so every push would cancel scenes
* **Affected scope:** lines 54, 156, 245
* **Finding:** Line 156 defines the desktop's fresh-and-healthy input as "`Snapshot.note` is null and `fetchedAt` changed". Line 245 says that while data is not fresh and healthy, no scene starts and scenes in flight are cancelled. The desktop re-pushes the same snapshot with an unchanged `fetchedAt` on every dock mood change (`withMoods`, `apps/desktop-app/src/main/crew-blocks/data.ts:135-140`; `register.ts:294-295`), on a pending change (`register.ts:228-231`) and when pictures load (`register.ts:186`). Read literally, each of those pushes cancels the scene. The readiness review asked for the `fetchedAt` rule for the new-hire "good read" only.
* **Fix:** Line 156 becomes "Healthy: `Snapshot.note` is null" on the desktop, and "board ready, `fresh`, not machine-away" on the phone. Keep "good read = healthy and `fetchedAt` changed" (line 54) and use it only in the new-hire rule (line 293). Line 245 refers to "healthy".

### M2. The two apps pick a different Chief for the same workspace
* **Affected scope:** lines 41, 155, 161, 179-181
* **Finding:** The desktop seats Rerun's Chief of Staff whenever `workspace.chiefOfStaff !== false`, even when a Crew Member named Chief exists (`data.ts:102-113`). The document gives the phone `chiefIdOf` over the board only (line 155). The phone already has the same flag: `useChiefOfStaff()` (`apps/mobile/src/data/useForemanName.ts:56`), used at `HomeScreen.tsx:91, 97` with `foremanOnBoard(foreman.running, …)`. On such a workspace the desktop shows the Chief of Staff in Chief's Office and the phone shows the Crew Member named Chief there, or no Chief's Office at all. Line 161 accepts "two differences" and this is a third, structural one. It contradicts line 144 and the rejected alternative at line 386.
* **Fix:** Pick one of two.
  - The one model function takes a `hasChiefOfStaff` flag and his working/idle state from both adapters. Line 155's phone cell becomes "`useChiefOfStaff()` and `useForemanLast().running`, else `chiefIdOf`", with the adapter change in the step 5 row (line 505).
  - Simpler for a first version: drop the Chief of Staff from Crew HQ on both apps, so Chief is `chiefIdOf` only, and remove lines 181 and the `chief.png` clause of line 445.

### M3. "The list stays, only its words change" cannot be built as written
* **Affected scope:** lines 198, 301, 446, 482, 487
* **Finding:** The list's groups are the 3D seat layout. `campusView` builds `ListBuilding.floors` from `campusFrom` seats: "Top floor", "Floor {n}", "Core Crew" and the overflow group "In the lobby (building full)" (`renderer/src/crew-blocks/campus/model.ts:72-86`; `CampusList.tsx:118-127`). Step 4 deletes `shared/crew-blocks/campus.ts`, which is that layout. Line 446 says the types are "now built from the model" but never says what the groups become. Three further gaps:
  - Line 198 promises a Crew Member whose Dept. is not in the input "appears in the list"; today's list drops it (`campus/model.ts:67`).
  - `campus/model.ts` loses three exports in step 2 but lives until step 4, with `campus-view.test.ts` still testing it, and step 2 has no row for it.
  - Line 487 leaves the string keys `topFloor`, `floor`, `coreCrew`, `notSeated`, `more` and `waitingMore` to "a search", although their fate is this decision.

  This is the same kind of gap as Readiness B3: a product choice left to the implementer.
* **Fix:** Add to "The list stays": "The list groups are computed by the model (`floors`): Chief's Office, Executive Suite, then one group per Dept. in building order, then 'No Dept.' for members whose Dept. is not in the input. There are no floor sub-headings." Then:
  - Line 446: `ListFloor` goes; name the builder function.
  - Step 2: add a row "`campus/model.ts`: Modify, imports the three names from `HQ/list.ts` until step 4".
  - Line 487: name the keys deleted.

### M4. Hand-off and new-hire memory has three owners
* **Affected scope:** lines 251, 292-293, 417, 462, 519
* **Finding:** Three places hold or run the same memory.
  - Director state holds "the ids seen in the last good reads and how many good reads there have been, the hand-off keys already shown" (line 251).
  - `crew-cubed-hq-events.ts` holds new-hire detection and the `HandoffTracker` class (line 417), which keeps its own `seen` set and is "moved unchanged, each app owns one instance" (line 292; `main/crew-blocks/handoffs.ts:29-31`).
  - `Stage.tsx` "runs new-hire detection with the good-read rule" (line 462).

  The fixes for Critic M1 and Readiness M6 were both applied without merging. An implementer cannot tell whether `hqStep` detects hires or receives them, and hand-off keys are remembered twice.
* **Fix:** One sentence in "The director": "Events are detected outside the director: the `HandoffTracker` instance and `hqNewHires(prev, roster)` in `events`, both called by the stage. Their output is the `events` field of the director's input. Director state holds only what is playing, cool-downs, the event keys already played, and Chief's last roam." Delete "the ids seen … good reads there have been" from line 251.

### M5. The two-cut library is half done: "as data only" is not true
* **Affected scope:** lines 217, 282-288, 355, 365, 414, 442, 465, 470
* **Finding:** Step 3b touches only `crew-cubed-hq-scenes.ts` (line 470). The second cut needs things that are not data:
  - props drawn by the stage (rubber duck, paper ball, doughnut, delivery box; line 211) in `Props.tsx` on both apps;
  - an extra (the delivery person);
  - poses (throw, shoot, punch, lift, lounge, stretch);
  - activity spots.

  Either these are built in steps 1 to 3 (lines 414 and 465 list all poses and props), in which case the first recording costs the whole pose and prop library and line 365 ("costs six scenes, not twenty") overstates the saving; or they are not, and 3b is not data only. Zoom-out M9 also asked to trim the first pose and prop lists, which was not done. It is unstated whether 3b, which waits on Jason, gates step 4.
* **Fix:** Line 282: "First cut ships only the poses, props and spots its seven scenes use." Rows 414 and 465 list that subset. Row 470 for 3b adds `crew-cubed-hq-poses.ts`, `HQ/Props.tsx` and the set map. State "3b does not block steps 4 to 6; phone `Props.tsx` (step 6) covers whatever cut exists".

### M6. Step 7 has no mechanism on the desktop and adds unstated scope
* **Affected scope:** lines 78, 108, 532
* **Finding:** Line 532 adds "the new words in the 16 other languages" to `D/src/shared/crew-blocks/strings.ts`. That file is English-only: `BY_LOCALE = { en }` and `BlocksStrings = typeof en` (`strings.ts:58-60`), with a comment "English only for now". A second locale must carry every key (about 50), so step 7 either translates the whole desktop view into 16 languages or needs a partial-pack fallback. Neither is stated. Readiness M25 asked exactly this and is marked fixed. Step 7 is also the only step with no "Done when".
* **Fix:** Simplest: "The desktop view stays English-only, as today; step 7 translates the phone keys in `crew-cubed-messages.ts`", and move desktop languages to Non-Goals. Otherwise add a row for the fallback (`{ ...en, ...partial }`) and say whether old keys are translated. Add "Done when: `crew-cubed-messages.test.ts`, `jest`, the fingerprint compare".

## Nits

| # | Lines | Finding | Fix |
| --- | --- | --- | --- |
| N1 | 172, 174, 424 | The table wants an unknown status word to be "idle, never picked", but `lookOf` returns plain `idle` (`looks.ts:25-26`) and is "moved, unchanged"; five values cannot carry "never picked". | Add a `known: boolean` to the roster entry, or accept unknown as plain idle and delete row 172. |
| N2 | 253, 260 | The stage calls the director on timer, step end and roster. Desktop hand-offs arrive on their own channel (`register.ts:232`), so an event can wait for an unrelated push, against "never queued". | Add "and when hand-offs arrive". |
| N3 | 271, 462 | The desktop lists three hidden conditions, but main's state is already `hidden` when the view is not shown, which covers Conversation view (`window.ts:174`). | "`WindowStatus.state === 'hidden'` (covers Conversation view, minimised, hidden) or page visibility not `visible`." Keep the three e2e cases. |
| N4 | 159, 198, 303 | `pending` (request count) is a model input with no reader in the building; the chip counts raised hands, a different number. | State the chip's formula; leave `pending` out of `HqInput` if only the list reads it. |
| N5 | 198, 303 | The chip counts undrawn Crew Members but "scrolls to the next raised hand"; the phone has no list to fall back on. | Say what a tap does for an undrawn one (for example, opens its chat). |
| N6 | 100, 103-115, 258, 263 | Decision 12 cites the gate, but the battery cap is now 3 (the gate draft said 2). Chief's two thirds, widened guests and the hire guards are in the consolidated "Left for the owner" but not in "Assumed, to confirm". | Add them to the list at lines 107-115. |
| N7 | 128-136, 144, 414, 420 | The diagram omits `poses` and the hash file. "Holds no timers … pure" sits beside a player that sequences steps through a driver. | Add the two rows; "pure except the player, which is driven by its injected driver". |
| N8 | 411-422 | Step 1 builds director, scenes, events and player, which nothing uses until step 3; step 2 needs only input, floors, set, status poses and sky. | Move those four files and their tests to step 3, for a smaller step 1 and an API shaped by its first caller. |
| N9 | 401, 513, 526 | "The fingerprint compare" has no command (the word was found only in `scripts/crew-cubed-sync.mjs`); "jest and tsc" is inexact (`pnpm --filter rerun-mobile ts-check` exists). Step 5's over-the-air update names no channel. Step 6 has no check by Jason although line 348 promises one. | Name the commands and the test channel; add "Jason has judged it on his phone" to step 6. |
| N10 | 209-211, 293, 307 | First-version trims to consider: the director's per-set activity filter (one set offers everything; the test-only set already proves the swap); new-hire walk-in on the phone, where reads are irregular; a full roving-keyboard building next to a list that keeps its own keyboard and search. | Keep the core/activity split as data; defer the three. |
| N11 | 409, 449 | `--view 3d` cannot run after step 2 unmounts the canvas, not "after step 4". | "The `3d` mode is removed in step 2." |
| N12 | 221, 261 | "Off-screen characters are … at their desks" against "placed at its end" of a skipped leg, which may be the elevator or Chief's Office. | "At their current spot." |
| N13 | 161, 307-308, 370 | "Two differences" undercounts: the phone has no spoken hand-off line (no list) and no battery cap. | List them or say "these differences". |

## Are the seven steps buildable alone

| Step | Verdict |
| --- | --- |
| 0 | Yes (throwaway). |
| 1 | Yes, but oversized (N8). `campus.ts` importing `isCrewHqBox` from contracts and the re-exports keep the 3D green. |
| 2 | Not as written: needs the list grouping and the `campus/model.ts` row (M3). |
| 3 | Buildable once M1 and M4 are settled; 3b is not data-only (M5). |
| 4 | Deletion order holds except for the list's dependence on `campus.ts` (M3). |
| 5 | Yes. `SegmentedControl`, `usePinnedAgents`, `useMachineAway`, `covered`, `fresh`, `latest`, `paused` and `pending` all exist (`HomeScreen.tsx:22, 59, 68, 125`; `components/home/board.ts:8-23`; `useBoard.ts:13`). |
| 6 | Yes; done criteria are thin (N9). |
| 7 | Not on the desktop (M6). |

## Claims checked and found correct

- `HandoffTracker` uses only `agentId` and `latest` and can be fed from the phone's `HomeCoworker.latest` (`handoffs.ts:29-58`).
- `isCrewHqBox` is private at `shared/crew-blocks/campus.ts:113`.
- The hash is a local function at `packages/contracts/src/crew-cubed-cube-props.ts:61`.
- `crew-cubed-building.ts` exists and means the word rule.
- `MAX_ITEMS = 500` (`data.ts:17`).
- The workspaces read keeps only the id (`data.ts:88-98`, `register.ts:199-203`).
- `CrewCubedTexts` is `Record<Locale, …>` (`crew-cubed-messages.ts:6-8`).
- `rerun-desktop` has `ts-check`; root `hygiene:diff` exists.
- The contracts test command matches `scripts/crew-cubed-sync.mjs:159-162`.
- `two-views.md` D2, D9 and D10 are at lines 75, 82 and 83.

## Not verified

- `me.workspace.name` on the phone, and that the board's list order is creation order.
- Any fingerprint command.
- That `pushWindowStatus` fires on every switch to Conversation view (N3 depends on it).
- The owner's brief outside the repository.
