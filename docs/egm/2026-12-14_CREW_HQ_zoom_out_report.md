# Goldfish Review Report

**Target:** `docs/crew-cubed/crew-hq.md` (full file)
**Stage:** 5, Initial Zoom Out. **Mode:** REVIEW.
**Standard:** `resources/document_standards/zoom-out-standard.md`
**Date:** 2026-12-14

## Reviewer Status

| Reviewer | Status |
| --- | --- |
| `egm-zoom-out` | completed |
| `egm-inventive-catalyst` | completed |

## Summary

| Severity | Count |
| --- | --- |
| Blocker | 0 |
| Major | 9 |
| Nit | 15 |

Both reviewers passed the doc on context sufficiency and root problem focus: the problem, the owner's verdict and the goals say what and why, and deleting three.js removes the cost at its source. Neither found premature optimisation. Alignment against a root `README.md` or `context.md` was not checked.

Findings M1, M2, M3 and nits N1 and N3 were raised by both reviewers independently. File and line references outside `crew-hq.md` are the reviewers' own repo checks.

## Prioritized Findings (Blockers -> Major -> Nits)

No Blockers.

### M1. Deleting `CampusList.tsx` drops four working features, not only the screen-reader view - Severity: Major
* **Reviewer Lens:** `egm-zoom-out`, `egm-inventive-catalyst`
* **Affected Scope:** lines 182, 312, 358
* **Discrepancy Description**: The doc says the list "is no longer needed for that purpose" (screen reader) and deletes it. The list also carries search (`CampusList.tsx:87`), the only "New Dept." button in the view (`CampusList.tsx:88-90`, wired at `main.tsx:214`), the "Needs you" section with the pending count (`CampusList.tsx:93-104`), and the polite live region that speaks hand-offs (`CampusList.tsx:61-72, 132-134`). It is also the panel behind the show/hide list toggle when the view is not beside the chat (`main.tsx:208-217`). With 30 Depts. and floors that scroll sideways, a Crew Member who needs the customer can be off screen with no summary anywhere, which works against Goal 3 (status at a glance). The concepts brief asked for count chips (M2) and a live region (M4); neither reached the doc. The open question at line 358 is already answerable: the list's only importer is `main.tsx:11`.
* **Rationale & Recommendation**: Replace the last sentence of line 182 and row 312 with a "What replaces the list" subsection under Desktop stage that decides each feature:
  1. A sticky "N need you" chip that scrolls to the next raised hand, computed by the model so the phone gets it too.
  2. One throttled polite `aria-live` line for hand-offs in the stage.
  3. Where "New Dept." lives, including in the 0-Dept. building.
  4. Search: kept (say where) or dropped (add to Non-Goals).

  Make each floor and room a labelled group with arrow-key movement inside it, not 200 tab stops. Delete the second bullet of "Not decided here".

### M2. Two shared rules end up copied per adapter - Severity: Major
* **Reviewer Lens:** `egm-zoom-out`, `egm-inventive-catalyst`
* **Affected Scope:** lines 90-95, 104, 197, 287, 314, 331
* **Discrepancy Description**: Line 314 moves `isCrewHqBox` "to the desktop adapter", but the phone adapter must also say which Dept. is Chief's (line 91), so it would need its own copy. The function is private today and is a name match on "crew hq" (`apps/desktop-app/src/shared/crew-blocks/campus.ts:111-115`), which also breaks if the customer renames the Dept. Line 95 has each adapter map its own status words, although `lookOf` already does this, including the phone's `waiting_human` (`shared/crew-blocks/looks.ts:8-28`; phone enum at `packages/contracts/src/board.ts:57`). The concepts brief said to move `lookOf` into the model; the doc dropped that. The doc also coins a third status vocabulary ("needs you", "off") beside `StatusLook` (`types.ts:13`) and `AgentStatus`. All of this contradicts the doc's own rejected alternative at line 247 ("Separate logic in each app").
* **Rationale & Recommendation**: The reviewers offered two fixes for the Chief's Dept. rule; pick one and state it.
  * Option A (zoom-out): line 314 becomes "`isCrewHqBox` moves to `packages/contracts/src/crew-cubed-hq/input.ts`, beside `chiefIdOf`; both adapters call it."
  * Option B (inventive catalyst): the adapters do not supply it. The model derives it: Chief's Dept. is the Dept. Chief is in, using the already shared `chiefIdOf` (`packages/contracts/src/crew-cubed-chief.ts`). This survives a rename, but moving Chief to another Dept. turns that Dept. into the Executive Suite, which needs a sentence and a test.

  For status, line 95 becomes: "The status rule (`lookOf`, today in `shared/crew-blocks/looks.ts`) moves into the model with its test; both adapters call it. The model's status type keeps the `StatusLook` values (`working | waiting | error | idle | offline`); 'needs you' and 'off' are display words only." Add both moves to the step 1 table.

### M3. The set's art exists twice and its map lives in a third place - Severity: Major
* **Reviewer Lens:** `egm-zoom-out`, `egm-inventive-catalyst`
* **Affected Scope:** lines 114-119, 208, 215, 264, 284, 292, 330
* **Discrepancy Description**: The desktop ships `hq/art/corporate/*.svg`, the phone ships `hq/art/corporate.ts` "as SVG markup the phone can draw", and the coordinates sit in `packages/contracts/.../set.ts`. Nothing ties the three together, so Goal 7 ("a set is art plus a map") becomes art twice plus a map, and each later set must be made twice. This is the drift the doc rejects at line 247. The 300 KB test (line 292) sums the desktop folder only, and the phone trial (line 215) tests rigs, not room art inside nested scrollers.
* **Rationale & Recommendation**: Add to "The set": "The SVG files are the single source. The phone's `corporate.ts` is generated from them by a script, and a test fails when it is stale. A test checks that every spot name in the `corporate` map has a matching anchor id in the art. The 300 KB test covers both outputs." Add "room art rendered in the list" to the phone trial's pass criteria. If generation is not wanted, say plainly that each set is drawn twice and list it under Risks. Cost: a generation script, a committed generated file and an id naming convention for the artist.

### M4. Rerun's Chief of Staff is neither kept nor removed - Severity: Major
* **Reviewer Lens:** `egm-zoom-out`, `egm-inventive-catalyst`
* **Affected Scope:** lines 92, 103-104, 139, 311-316
* **Discrepancy Description**: The model assumes Chief is a Crew Member with a Dept. The desktop code also supports Rerun's Chief of Staff, who is in no Dept. and not in the agent list: `CHIEF_ID` (`shared/crew-blocks/types.ts:58-61`), `chiefSeatOf` (`main/crew-blocks/data.ts:108-113`) and a bundled `chief.png` (`renderer/src/crew-blocks/main.tsx:16`, handled in `campus/model.ts:54-58`). The doc does not say what happens to this path, so the input shape (line 92) and the deletion list are both ambiguous. The no-Chief case is also unstated.
* **Rationale & Recommendation**: Add one sentence to "What the model takes in". Either "Crew Cubed workspaces have no Rerun Chief of Staff; that path (`CHIEF_ID`, `hasChiefOfStaff`, `chief.png`) is removed in step 4", with rows in table 4; or "he is shown in Chief's Office only, with no Executive Suite". Also state that with no Chief, that Dept. is an ordinary floor.

### M5. The motion cap and the "needs you" pulse contradict each other, and real events lose to pranks - Severity: Major
* **Reviewer Lens:** `egm-inventive-catalyst`
* **Affected Scope:** lines 134, 147, 204
* **Discrepancy Description**: Line 134 pulses every needs-you badge three times when the view is shown again. Line 147 caps motion at 6/4/2 "counting walkers and gesturers alike". Line 204's e2e asserts running animations never exceed the cap. With more than six Crew Members needing the customer, re-showing the view either breaks the test or the cap hides true status. Separately, "not started and not queued" (line 147) applies equally to hand-offs and new hires, so a real event is dropped whenever six idle characters are mid-prank.
* **Rationale & Recommendation**: Split the budget in the Director rules. Ambient scenes are dispensable: a hand-off or hire pre-empts the newest ambient scene, whose cast walks back. State whether the badge pulse is outside the character cap (then line 204 counts character animations only) or inside it (then only on-screen badges pulse, up to the cap). If a real event still cannot play, show a still mark on the receiver, as the brief's M9 proposed. Cost: pre-emption logic and its tests; a scene can end abruptly.

### M6. Cross-floor travel is undefined against "only what is on screen is mounted" - Severity: Major
* **Reviewer Lens:** `egm-inventive-catalyst` (the on-screen rule gap was also noted by `egm-zoom-out`)
* **Affected Scope:** lines 117, 148, 162, 167, 180, 190, 214-215
* **Discrepancy Description**: Conferences, hand-offs and deliveries cross floors. On the phone each floor is a virtualised row with its own sideways scroller (line 190); on the desktop each character is an element in a room (line 180). A character cannot be animated through unmounted or clipped rows. "A scene is started only if its room is on screen" (line 148) does not say which room for a multi-room scene. Elevator sharing is unspecified (brief M9). Both trials test walking within one floor only.
* **Rationale & Recommendation**: Define the ride as a discontinuity in the model: "walk to the elevator stop on floor A, exit; enter at the elevator stop on floor B, walk". Each floor then animates only its own characters and no element crosses rows. State the visibility rule as "a leg plays only if its floor is on screen; otherwise the character is placed at the leg's end". State one car, one party at a time. Add a cross-floor case to both trials. Cost: no visible ride between floors, and a character can arrive without the customer seeing the trip.

### M7. The new-hire guard and "truth first" do not hold on the phone as written - Severity: Major
* **Reviewer Lens:** `egm-inventive-catalyst`
* **Affected Scope:** lines 95, 97, 168, 331
* **Discrepancy Description**: The phone board opens on a cached copy and then a fresh read (`apps/mobile/src/data/useBoard.ts:13, 21-24, 31`). "Never on the first read after opening" excludes only the cached one, so everyone hired since the last visit counts as new on the fresh read and walks in. The phone has no timer (reads come on Realtime changes and foreground), so "two good reads in a row" can complete at an arbitrary later time. On truth: Home forces every row to offline when the machine is away (`HomeScreen.tsx:125, 137`) and treats `disabledAt` as offline (`components/home/board.ts:43`). Line 331 carries neither into the model's input, so Crew HQ could show pranks while Home shows everyone asleep.
* **Rationale & Recommendation**: The input gains a per-read "fresh" flag; the events baseline starts at the first fresh read; a hire candidate expires if not confirmed within about 90 seconds. Name the machine-away state and `disabledAt` as adapter inputs that map everyone affected to "off". Not verified: whether the desktop's agent read carries a creation date; `boardAgentSchema` (`packages/contracts/src/board.ts:60-76`) has none, so a stateless "created recently" rule is not available on the phone without a hub change.

### M8. The phone Home hook is understated and the wide layout is undecided - Severity: Major
* **Reviewer Lens:** `egm-inventive-catalyst`
* **Affected Scope:** lines 188, 193, 334, 359
* **Discrepancy Description**: `HomeScreen.tsx` is a single `ScrollView` body (lines 146-217) with an absolutely placed header (221-223). A switch plus a choice of body needs an import, a hook call and a conditional around the scroll view, which is not "one marked line". The file count in `patch-surface.md` is unaffected, but the claim is wrong. `HomeScreen` is also drawn as a sidebar in wide windows (`HomeScreen.tsx:51-53, 80-85`), and the doc does not say whether the switch and the building appear there, although `two-views.md:272` had "Campus beside the chat".
* **Rationale & Recommendation**: Say "a few marked lines in one already-hooked file". Add one sentence for sidebar mode; the simplest is "no switch in sidebar mode, Conversation only, in the first version".

### M9. About twenty scenes, fifteen poses and seven props land before the owner sees one scene move - Severity: Major
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** lines 123, 157-163, 221, 231-232
* **Discrepancy Description**: The doc calls this "the largest piece of new drawing in the project so far" and says taste "is judged by eye" at a step 3 recording. It also says scenes are data that can be added without touching the stage. Yet the whole library is built before the first recording. The owner asked for every category, so this is a question of ordering, not of cutting.
* **Rationale & Recommendation**: Line 157: "The first library is a starter of about six scenes, one or two per group; the rest of the list below is added after the step 3 recording is approved, as data only." Line 221: "a starter scene library", plus a step "3b. Remaining scenes". Trim the first pose and prop list to what the starter needs.

### N1. Step 4 names the wrong file as importing `campus/model` - Severity: Nit
* **Reviewer Lens:** `egm-zoom-out`, `egm-inventive-catalyst`
* **Affected Scope:** line 313
* **Discrepancy Description**: `BuildingCard.tsx` does not import `campus/model` (its imports are lines 5-8). The files that do are `AgentCard.tsx:12`, `CampusList.tsx:9` and `main.tsx:14`; `main.tsx:15` also imports `Picked` from `campus/build`.
* **Rationale & Recommendation**: Drop `BuildingCard.tsx` from that row and name `main.tsx` in its place (`CampusList.tsx` goes per M1).

### N2. "Battery saver" is not what `onBattery` reports - Severity: Nit
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** lines 147, 300
* **Discrepancy Description**: `onBattery` is `powerMonitor.isOnBatteryPower()` (`main/crew-blocks/register.ts:168`), meaning any unplugged laptop; `motion.ts:57-60` keeps `onBattery` and `lowPower` apart.
* **Rationale & Recommendation**: Write "On battery power (the desktop already reports `onBattery`) the cap is 2", or say a new low-power signal is needed. State the phone's low-power rule or say there is none.

### N3. The workspace-name change misses `register.ts` - Severity: Nit
* **Reviewer Lens:** `egm-zoom-out`, `egm-inventive-catalyst`
* **Affected Scope:** lines 97, 275-276
* **Discrepancy Description**: The workspaces read is at `main/crew-blocks/register.ts:199` and `:211`; `resolveWorkspace` (`data.ts:88-98`) returns only the id. `Snapshot` literals are built at `register.ts:172` and `data.ts:132`.
* **Rationale & Recommendation**: Add `main/crew-blocks/register.ts` to row 276 and reword line 97 to "which the workspaces read in `register.ts` already returns and `resolveWorkspace` drops". Give the roof sign a fallback for a missing name (the name appears nullable at `packages/contracts/src/me.ts:10`; not confirmed).

### N4. `HomeViewSwitch.tsx` duplicates an existing control - Severity: Nit
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** lines 333-334
* **Discrepancy Description**: `apps/mobile/src/components/ui/SegmentedControl.tsx` and `.android.tsx` already exist with a typed `options/value/onChange` API.
* **Rationale & Recommendation**: Delete row 333 and note "the switch is the existing `SegmentedControl`" in row 334.

### N5. `useMotionAllowed.ts` should reuse Home's covered-screen signal - Severity: Nit
* **Reviewer Lens:** `egm-zoom-out` (confirmed by `egm-inventive-catalyst`)
* **Affected Scope:** lines 191, 344
* **Discrepancy Description**: `HomeScreen.tsx:68-76` already keeps a `covered` shared value and feeds it to `BuddyClock resting` (`components/buddy/motion.tsx:19`).
* **Rationale & Recommendation**: Write "screen focused comes from Home's existing `covered` value, not a second focus listener".

### N6. "Seeded choice" names no source - Severity: Nit
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** lines 143, 267
* **Discrepancy Description**: `packages/contracts` has no shared seeded random, only local hashes (`crew-cubed-cube-props.ts:61`, `desktop-screen-sweep.ts:1`). `hashUnit` lives in `packages/ui/src/iso-grid/iso.ts:117`. The desktop's `fnv1a` is in `themes.ts`, which step 4 deletes.
* **Rationale & Recommendation**: Name one source in the `director.ts` row, for example "moves the FNV hash of `crew-cubed-cube-props.ts` to a shared contracts helper and uses it; no new copy". (Assumes `packages/contracts` cannot import `@rerun/ui`; not verified.)

### N7. The measuring script adds a second fixture - Severity: Nit
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** line 260
* **Discrepancy Description**: `apps/desktop-app/e2e/crew-blocks.mjs:13, 67` already serves a fixture hub.
* **Rationale & Recommendation**: Write "reuses the e2e fixture hub from `e2e/crew-blocks.mjs` with a 30-member data set".

### N8. The model is called pure but must remember things, and the hand-off boundary is stated two ways - Severity: Nit
* **Reviewer Lens:** `egm-zoom-out`, `egm-inventive-catalyst`
* **Affected Scope:** lines 83, 93, 143, 150, 167-168, 267-268
* **Discrepancy Description**: Line 93 has the adapter hand in "recent hand-offs", while lines 167 and 268 move `HandoffTracker` into the model. The tracker consumes hub overview rows (`handoffs.ts:39`) and is a stateful class (`handoffs.ts:29-31`). Variety cooldowns and the hire baseline also need memory, and the director's listed inputs omit history. None of this fits "one neutral input" and a model with no memory.
* **Rationale & Recommendation**: State that the model is functions over an explicit state value the stage holds and passes back, reset on workspace switch. For hand-offs: "the tracker moves to `packages/contracts` as its own small stateful helper that each app owns; its output is the 'recent hand-offs' field of the input. `events.ts` holds only new-hire detection."

### N9. Generic names would be star-exported into the contracts root - Severity: Nit
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** lines 270-272
* **Discrepancy Description**: `building`, `set`, `sky`, `director` and `scenes` would join every consumer's namespace; existing Crew Cubed exports are flat prefixed files (`packages/contracts/src/index.ts:127-131`).
* **Rationale & Recommendation**: Write "exported as one namespace (`export * as crewHq`) or with `hq`-prefixed names".

### N10. The step 2 `main.tsx` row understates the swap - Severity: Nit
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** line 289
* **Discrepancy Description**: `main.tsx:14-15, 103` builds its agent map and Dept. list from `campusView` and takes `Picked` from `campus/build`; both feed the cards.
* **Rationale & Recommendation**: Write "Mounts `Building`; the agent map and Dept. list the cards use come from the HQ model through `adapt.ts` instead of `campusView`".

### N11. The set id is a field with one value and no reader - Severity: Nit
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** line 119
* **Discrepancy Description**: "The set id is already a field" describes a field with one value and no picker or reader. (The swappable set itself is owner-requested, so the art/map split is not in question.)
* **Rationale & Recommendation**: Keep the art/map split and drop the field until a second set exists.

### N12. The stage polls the director forever while visible - Severity: Nit
* **Reviewer Lens:** `egm-inventive-catalyst`
* **Affected Scope:** lines 143, 151
* **Discrepancy Description**: The stage asks "every few seconds" even under reduced motion or when nobody idle is on screen.
* **Rationale & Recommendation**: Arm the tick only while the model reports at least one eligible idle character on screen, and never under reduced motion; add this to the "still when nothing is playing" check. Cost: one more condition that can leave the office dead if wrong.

### N13. "Clicking a character opens its chat as today" is not what the code does - Severity: Nit
* **Reviewer Lens:** `egm-inventive-catalyst`
* **Affected Scope:** lines 35, 183
* **Discrepancy Description**: Outside the split view a click opens `AgentCard` with an "Open chat" button; `openAgent` runs directly only beside the chat (`main.tsx:125-128, 187`).
* **Rationale & Recommendation**: State both cases.

### N14. The "Crew HQ" name collision survives outside the building - Severity: Nit
* **Reviewer Lens:** `egm-inventive-catalyst`
* **Affected Scope:** lines 47, 197
* **Discrepancy Description**: The Dept. named "Crew HQ" is still listed under that name in the hosted chat list (`hosted-page-script.ts`, `hqFirst`) and in the phone Home sections (`HomeScreen.tsx:98`), next to a switch segment also called "Crew HQ".
* **Rationale & Recommendation**: Say so, and either accept it or rename the Dept. label in those places.

### N15. Disk space is in the Problem but has no goal or check - Severity: Nit
* **Reviewer Lens:** `egm-inventive-catalyst`
* **Affected Scope:** line 11, table at lines 201-210
* **Discrepancy Description**: The Problem cites disk space, but no goal or check measures it.
* **Rationale & Recommendation**: Add a row comparing packaged renderer size before and after (vendored three.js out, art in).

## Claims checked and found correct

* `StatusLook` has five values and `Snapshot` has `workspaceId` but no name (`shared/crew-blocks/types.ts:13, 41-53`); the phone's `AgentStatus` enum is at `packages/contracts/src/board.ts:57`.
* Reads run every 20 s and 60 s and never while hidden (`main/crew-blocks/schedule.ts:25, 47-48`).
* `HandoffTracker` guards against old work replaying and depends only on `@rerun/contracts` types and an injected `now` (`main/crew-blocks/handoffs.ts:6, 29-58`).
* `onBattery` is already pushed to the renderer (`register.ts:167-169`).
* `?theme=` exists (`main.tsx:27`); `vendor/` holds five files; all nine test files listed for deletion exist in `apps/desktop-app/crew-campus-test/`.
* `WindowState` lives in `motion.ts:6`; `pictureTile` appears at `types.ts:35`, `register.ts:148-150` and `data.ts:127`.
* `packages/contracts/src/index.ts` (lines 127-131) and `HomeScreen.tsx` (lines 30, 92-93) are already hooked.
* `expo-image`, Reanimated and `react-native-svg` are in `apps/mobile/package.json:33, 57, 60`; there is no Lottie or Rive dependency.
* The 3D-only shared files have no importers outside the code being deleted.
* `.github/workflows/crew-cubed-campus-canary.yml` exists; `scripts/crew-cubed-sync.mjs:73-81` lists the `crew-blocks` paths.

## Not verified by either reviewer

* The owner's brief, which lives outside the repo.
* Whether the build fingerprint stays unchanged, and so whether the phone screen ships over the air.
* Whether two `useBoard` mounts share one read.
* `react-native-svg` performance with the full set art.
* Chromium's behaviour for transforms inside an SVG.
* Whether `react-native-svg`, Reanimated and `expo-image` are each used in phone source, beyond being listed in `package.json`.
* `strings.ts` contents.
