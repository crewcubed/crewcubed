# [CREW-CUBED] Crew HQ 2D: concepts brief

Author: jayzizi
Date: 2026-12-14

Mode: BRAINSTORM. Sources: the owner's brief (`/Users/jasonazizi/Code/biz-in-a-box/docs/app-briefs/2026-12-14-crew-hq-2d.md`, "BRIEF" below), the brainstorm notes (`docs/egm/2026-12-14_CREW_HQ_2D_brainstorm-notes.md`, "NOTES"), `docs/crew-cubed/two-views.md`, `crew-dept-words.md`, `patch-surface.md`, and the desktop and phone code. Paths are relative to the repo root unless absolute.

Reviewer status:

| Lens | Status |
| --- | --- |
| `egm-design` | completed |
| `egm-codebase-details` | completed |
| `egm-zoom-out` | completed |
| `egm-comprehension` | completed |
| `egm-implementation-readiness` | completed |
| `egm-structural` | completed |
| `egm-inventive-catalyst` | completed |

Nothing was run or measured by any reviewer. Every claim below comes from reading files. Items no reviewer could confirm are listed under "Not verified" at the end.

## Overview

The idea: replace the 3D three.js Crew Campus with a 2D side-view cutaway building. One building per workspace, one floor per Dept., Crew Members at desks with their status drawn on them, a few motions tied to real events, a sky that follows the clock. Desktop is DOM and CSS; the phone gets a new native screen.

The goal behind it (stop the GPU and battery drain, keep the charm) is sound, and the desktop data mostly fits. But the concept as written is not ready for a design doc. All seven reviewers found the same four problems:

1. **The concept is out of date on 3D.** It keeps 3D behind an Option-click switch. The owner's last recorded answer removes the switch and deletes 3D in the same work (NOTES:32-33). All seven reviewers flagged this.
2. **"Idle = 0 frames per second" contradicts the status looks.** The typing bob, pulsing badge and screen glow are endless loops. They also break the cap of about 6 motions as soon as more than 6 Crew Members are working.
3. **Two of the three "real events" have no data source.** There is no hire event and no finished-task event. Both must be guessed by comparing snapshots, and the guess misfires in known cases.
4. **Several facts in the concept are wrong against the code.** The desktop strings are English only, not 17 languages. The snapshot has no workspace name for the roof sign. The existing layout code is a 3D town with 13 seats per building, so it cannot be reused. "Crew HQ" already names something else.

None of these kill the idea. Each needs a decision from the owner or a small spike before drafting.

## Analysis

### Blockers

**B1. The hidden 3D switch is already overruled.** (all seven lenses)
- NOTES:32-33: "Let's do away with the 3D model completely. No hidden switch." This overrides BRIEF:11. NOTES lines 6, 19 and 28 still list the switch as locked, open and a default.
- Consequences: the Option-click question (and what it means on Windows and Linux), the "owner approves 2D" test, and the rot question all go away. The removal plan becomes "the last desktop PR deletes 3D; rollback is a git revert and a new release".
- New risk it creates: the 3D energy and memory numbers must be recorded in the first PR, while 3D still exists. After deletion there is no baseline to compare against.
- Needed: rewrite NOTES 6, 19, 28; add a dated amendment to the brief; drop the switch from the concept.

**B2. "0 fps idle" is not achievable as described, and is not defined.** (design, readiness, comprehension, inventive, zoom-out)
- BRIEF:19-20 asks for a typing bob and a pulsing badge. BRIEF:22 says motion is "not a loop". BRIEF:33 says an idle building is 0 fps. "Idle building" is never defined.
- A CSS infinite animation on `transform` skips the main thread but the compositor still produces every frame. On the phone, Reanimated `withRepeat` ticks the UI thread every frame. The phone code already records this cost: `apps/mobile/src/components/buddy/motion.tsx:15-16, 27-32`.
- With 50 or 100 working Crew Members there are 50 or 100 loops, not 6. If the cap is applied to status loops, identical statuses look different and the still ones read as idle.
- A `steps()` "heartbeat" lowers paint cost on CSS but is not zero and saves nothing on Reanimated. Rejected.
- Nothing in the repo counts CSS animations today. The only frame logic is the 3D loop (`apps/desktop-app/src/shared/crew-blocks/motion.ts:18-24`, `apps/desktop-app/src/renderer/src/crew-blocks/CampusCanvas.tsx:301-320`).
- Proposed resolution (see Key Decisions): status is a static pose; motion plays only when a status is entered, a fixed number of times, then stops.

**B3. Hires and finished tasks have no source; the derived version misfires.** (design, codebase, readiness, inventive, zoom-out, comprehension)
- `apps/desktop-app/src/shared/crew-blocks/hires.ts:8-12` is an empty list of template ids, not hire events. NOTES:12 misreads it.
- "Finished" is a guess from working to idle (NOTES:14). Cancelled, paused and errored tasks also end in idle. A burst on a cancelled task is a false "done".
- Known misfire cases when comparing snapshots:
  - On any hub error the snapshot is replaced by an empty one (`apps/desktop-app/src/main/crew-blocks/register.ts:171-175`). On recovery every Crew Member looks like a new hire.
  - Status switches source between the dock's live mood and the slower list status (`apps/desktop-app/src/shared/crew-blocks/looks.ts:8-11`, `main/crew-blocks/data.ts:135-140`). A page reload can produce mass false "finished".
  - Nothing is read while the window is hidden (`main/crew-blocks/schedule.ts:24-31`, `register.ts:268, 290`). Coming back to front produces a storm.
  - Rerun's Chief of Staff is only ever working or idle (`looks.ts:31`).
- Timing: overview is read every 20 s, the town every 60 s (`schedule.ts:47-48`). A hire can show a minute late; a hand-off up to 20 s late.
- Hand-offs are real data on desktop (`main/crew-blocks/handoffs.ts:29-58`) but the sender can be null (`shared/crew-blocks/types.ts:63-66`), so the elevator ride often has no origin floor.

**B4. "Reuse main/crew-blocks data unchanged" does not hold.** (codebase, zoom-out, structural, readiness)
- Roof sign: `Snapshot` carries `workspaceId` only (`shared/crew-blocks/types.ts:41-53`). The name is fetched and dropped (`main/crew-blocks/data.ts:88-98`, `register.ts:199-203`). A small change to main is needed.
- Layout: `shared/crew-blocks/campus.ts:10-14` seats 13 per Dept. and sends the rest to overflow (`:84-99`), places Depts. on rings (`:130-137`), and folds the Box named "Crew HQ" into the centre building (`:111-128`). The 2D model is one floor per Dept. with no seat limit. A new pure layout module is needed.
- 3D is not fenced: `renderer/src/crew-blocks/campus/model.ts` is imported by files that stay (`AgentCard.tsx:12`, `CampusList.tsx:9`, `main.tsx:14`) and itself imports types from the 3D `build.ts` (`model.ts:13`).
- The phone cannot import anything under `apps/desktop-app`. The hand-off tracker, the status rule and any layout live there today.

**B5. The name "Crew HQ" is taken, and the brief never names the view.** (comprehension, structural, codebase, readiness)
- In the code "Crew HQ" is the centre building and Chief's Box (`shared/crew-blocks/strings.ts:9`, `types.ts:55-56`, `two-views.md:55-57`, `apps/desktop-app/e2e/crew-blocks.mjs:47`). The view, menu item and switch are "Crew Campus" (`strings.ts:7-8, 54`; D3 at `two-views.md:76`).
- Only the notes say "Crew HQ" (NOTES:1, 28). `crew-dept-words.md:14-19` settles Dept. and Crew Member only.
- As written, a building called Crew HQ would contain a floor called "Crew HQ Dept."

**B6. "English + 16 locales exist for crew-blocks strings" is false on desktop.** (codebase, design, structural, zoom-out, readiness)
- `shared/crew-blocks/strings.ts:4, 60` is English only. The only translated words are action labels pulled through `renderer/src/crew-blocks/labels.ts:22-33`. `crew-dept-words.md:60-61` says the 16 languages still say "Building".
- Translating the new view is separate work that the concept does not budget.

### Major

**M1. Chief's seat is contradictory.** Chief is an ordinary Crew Member in the Dept. named Crew HQ, and others share it (`campus.ts:123-128`; `two-views.md:261, 323`). The concept gives Chief the top floor (BRIEF:17) and has Chief greet hires in the lobby (BRIEF:27). Unless decided, Chief is drawn twice or missing from his own floor. `chief` can also be null (`types.ts:45-47`).

**M2. Edge sizes are undefined.**
- 0 Depts.: today agents with no visible Box are dropped (`campus.ts:119-120`). The building would be a lobby and a roof. Needs an empty state with "New Dept.".
- 1 Crew Member: fine; avoid a stretched empty floor.
- 200 Crew Members: about 1,600 DOM nodes on desktop, fine with `content-visibility: auto` per floor. About 1,200 native views on the phone, which needs a virtualised list of floors. The data layer allows up to 500 (`main/crew-blocks/data.ts:17`); the e2e fixture already has 40 Depts. and 500 members (`apps/desktop-app/e2e/crew-blocks.mjs:54`).
- 30 Depts.: vertical scroll works, but waiting Crew Members are off screen. Needs sticky floor signs with count chips ("2 need you") that jump to the desk.
- Each snapshot push resends every picture as a data URL on every mood change (`register.ts:141-165`). Unmeasured at 200.
- Undefined: a Crew Member whose `boxId` matches no Box; long names on signs; the existing "In the lobby (building full)" string (`strings.ts:30`) clashing with the lobby as the hire entrance. Two Depts. per member is impossible (`types.ts:30`); say so.
- Sideways scroll per floor inside a vertical scroller is poor on trackpad and touch and hides waiting desks. Zoom-out recommends wrapping desks instead. The brief asks for sideways scroll (BRIEF:29). Owner decision.

**M3. The phone has the data without new polling, but not the same statuses.**
- `fetchBoard` returns agents (status, `disabledAt`, `spaceId`), the overview and the Boxes (`apps/mobile/src/api/board.ts:18-23`). `useBoard` re-reads on Realtime changes and on foreground, with no timer (`apps/mobile/src/data/useBoard.ts:48-67`). Hand-off origin is in the schema (`packages/contracts/src/conversation.ts:48-49`), optional.
- No hub change and no new `mobileApi` entry is needed. This answers the polling question: comparing successive board reads gives events for zero new requests.
- Gaps: desktop status prefers the dock's live mood (`looks.ts:8-10`); the phone only has list status (`packages/contracts/src/board.ts:57`, value `waiting_human`). "Working" may differ between devices. Only the latest conversation per member is visible (`conversation.ts:261-268`), so phone hand-offs are lossy. Machine-away forces offline (`apps/mobile/src/components/home/HomeScreen.tsx:137`).

**M4. Accessibility goes backwards unless designed in.**
- Today the list is "the whole town for a screen reader" (`CampusList.tsx:3-4`); the canvas is `aria-hidden` (`CampusCanvas.tsx:532`); beside the chat the list and spoken hand-offs are hidden (`two-views.md:46-49`, `main.tsx:208`).
- Needed: floor = labelled group or heading ("Sales Dept., 4 Crew Members"); desk = button ("Scout, Working, Sales Dept."); arrow keys inside a floor rather than 200 tab stops; one throttled polite live region for hand-offs; status never by colour or motion alone (error and waiting are both "a badge" today); 44 pt targets on the phone.
- Status words drift: code says Working, Needs you, Error, Idle, Asleep (`strings.ts:22`); the concept says "waiting on a person" and "offline". `disabled` is a separate flag (`types.ts:33`) that shares the greyed look.

**M5. "Tap a floor sign = that Dept.'s settings" has no target.** Desktop "take me there" for a Box carries no id (`shared/crew-blocks/actions.ts:33`) and only shows the main app (`main/crew-blocks/ipc.ts:50-56`); today it is a card of instructions (`strings.ts:40-50`, `main.tsx:172-185`). Editing from the phone is out of scope (`two-views.md:388-389`). Taps on the Chief floor sign, lobby and roof sign are undefined.

**M6. No budget line can be measured today.** The one existing check is three.js GPU memory (`apps/desktop-app/e2e/crew-blocks.mjs:350-354`), which dies with 3D, as does `window.crewCampusDebug` (`CampusCanvas.tsx:232`). No clock override exists; the e2e emulates colour scheme only (`crew-blocks.mjs:126`). Precedents to copy: `?theme=` (`main.tsx:27`) and the injected `now` in `snapshotFrom` (`data.ts:117`).

**M7. Phone: over-the-air is plausible, testing is thin.**
- Reanimated 4.7.1, react-native-svg 15.16.0 and expo-image are already native dependencies (`apps/mobile/package.json:57-62`). The runtime policy is `fingerprint` (`apps/mobile/app.json:10-12`), so any dependency, plugin or config change blocks the update. Do not remove `react-native-webview` in this work.
- No shared pause mechanism: each screen calls `useReducedMotion` itself (`components/buddy/AgentBuddy.tsx:87`), background handling is ad hoc (`components/chat/useOpenChats.ts:116`). The building stays mounted under a pushed chat screen, so it must also stop on blur. `covered` at `HomeScreen.tsx:68-76` is a usable hook.
- No phone e2e or screenshot harness beyond Jest (`package.json:81`) and the store-shot script (`apps/mobile/scripts/capture-store-shots.mjs:14-24`, iOS only). Phone energy will likely be "not measured".
- The phone has no view switch today, and `two-views.md:353-354` wrongly claims a marked line in `HomeScreen.tsx` choosing the Board body.

**M8. Existing decisions that must be reversed in writing.** D2 (rising chat sheet, `two-views.md:75`) deferred by NOTES:24. D9 (`:82`, "the town alone, no list") and lines 46-49. D10 (`:83`, everything on desktop is also on the phone) if desktop goes first. D12 (`:85`) already replaced. The Phone section (`:237-255, 273-274`, WebView and WebGL fallback) and order-of-work steps 3-5 (`:374-376`) are dead. BRIEF:28 (bottom sheet) versus NOTES:24 (normal chat screen) is approved but the brief is not amended.

**M9. One elevator cannot carry 6 hand-offs.** Recommend one ride at a time; the rest show a brief static flash on the recipient so skipped events still inform.

### Nits

- "A few times an hour" (BRIEF:26) contradicts four phases a day. Give a number. Lit windows follow status, not the clock, and make little sense on a cutaway with no front wall.
- "~6", "small", "under 300 KB" (compressed or not) are untestable as written.
- Screen glow must be a pre-drawn layer faded by opacity, never `box-shadow` or `filter`. Animate HTML wrappers or `Animated.View`, not nodes inside an SVG (belief, needs the spike).
- Do not rename `crew-blocks`: it is wired into `scripts/crew-cubed-sync.mjs:73-81`, `.github/workflows/crew-cubed-follow-rerun.yml:137, 147`, `electron.vite.config.ts:42, 69` and the menu id. Keep the stored view value `'board'` so no setting migrates.
- The task brief gave the e2e path as `e2e/crew-blocks.mjs`; it is `apps/desktop-app/e2e/crew-blocks.mjs`.
- Code still says "Agents", "Search agents", "Chief of Staff" (`strings.ts:15, 23-26`).

### What holds up

- The polling and pause layer is reusable as is: nothing is read when hidden, and `WindowStatus {state, onBattery}` is already pushed to the renderer (`main/crew-blocks/window.ts:173-176`, `register.ts:167-169`). The 2D view should set a paused class from it rather than rely on CSS alone.
- All five statuses are real data (`types.ts:13`, `looks.ts:8-28`). Creation order exists (`types.ts:31`).
- three.js is vendored, not a dependency, so deleting it changes no lockfile. `three.module.min.js` alone is 671 KB.
- Patch surface stays flat: one more marked line in `packages/contracts/src/index.ts` (already hooked, lines 127-131) and one in `HomeScreen.tsx` (already counted, `patch-surface.md:106`).

## Goals vs. Non-Goals

**Goals**
- Remove the GPU and battery cost of the 3D view on desktop, proven by before and after numbers on a fixed fixture.
- A 2D building that shows, at a glance, who is working, who needs the person, and who is broken, readable with all motion off.
- Zero running animations when nobody's status is changing and no event is playing (the proposed definition of "idle").
- One pure shared model (layout, event derivation, motion admission, sky phase) used by desktop and phone.
- The building itself is the accessible view: no separate list fallback required to use it.
- Deterministic day and night captures through an injected clock.
- 3D, three.js and the WebView phone plan deleted in the same stack.

**Non-Goals (proposed; owner to confirm)**
- A hidden 3D switch or build flag (overruled, NOTES:33; the repo rule is that features ship on).
- Continuous status loops (typing bob, endless pulse).
- Any hub change, new `mobileApi` entry, new polling, or new native module.
- Editing Dept. settings from the phone; a tappable floor sign on the phone in the first cut.
- The phone bottom-sheet chat (later).
- A "what happened while you were away" recap (conflicts with the 2-minute age rule, `handoffs.ts:26`).
- Translating into 16 languages in the first stack, unless the owner says otherwise.
- Measured phone energy.
- Renaming `crew-blocks` directories or stored keys.

## Alternatives Weighed

| Option | What it is | Cost | Main trade-off |
| --- | --- | --- | --- |
| **Cutaway building, static status, finite motion** (recommended form) | The concept, with status as still art and motion only on status change or event | Medium | A long-working desk looks still; the lamp carries "alive" |
| Cutaway building as written | Endless bob, pulse and glow | Medium | Cannot meet 0 fps or the cap of 6; rejected |
| **Building as restyled list** (zoom-out) | The same semantic DOM as `CampusList.tsx:106-129` (sections are floors, buttons are desks), styled as a building | Cheap | Accessibility, search, "Needs you" and keyboard come free; choreography is constrained by document flow. Can be the implementation of the recommended form on desktop |
| A. Dept. board | Grid of cube faces per Dept. with status rings | Cheap | Scales best; no elevator, no lobby, not "extra cool" |
| B. Street facade | Building from outside, one window per Crew Member | Medium | Fits 200 on a phone; cube pictures become tiny, hand-offs hidden |
| C. One-floor office map | Depts. as rooms on one pannable floor | Medium | Two-axis panning is awkward on a phone; breaks "one floor per Dept." |
| D. Pre-rendered isometric sprites | Keeps today's look as images | Expensive | Breaks the 300 KB art budget |
| Keep 3D behind a switch or build flag | Fallback | Ongoing | Overruled by the owner; rots; a flag breaks the repo rule |

**Where the lenses disagree**
- *Desktop and phone together, or desktop first?* Zoom-out says desktop first: the battery complaint is a desktop problem and the phone has nothing to fix. Design and readiness both order the phone after desktop but in the same stack. D10 says both. Owner decision.
- *How much event motion in the first cut?* Zoom-out would defer the elevator, burst and hire walk until the owner has seen the static building. Design and readiness keep them as a third PR behind guards. The brief asks for them.
- *Sky steps:* four phases (simplest, deterministic) versus about 12 fixed steps (closer to "a few times an hour").

## Key Decisions & Staging for Next Steps

### Decisions the owner must make before a design doc

1. **Confirm 3D is deleted in this work, no switch** (NOTES:33 wins over BRIEF:11 and the concept).
2. **Define "idle = 0 fps".** Proposed: no running animations when nobody is changing status and no event is in flight. Status is static art (lamp on, screen lit at fixed opacity, hand up, badge). Entering "working" plays 2 to 3 bobs then stops; entering "needs you" plays 3 pulses, re-armed only by a new snapshot, the view becoming visible, or the desk scrolling into view. Or: allow exactly one slow opacity loop for "needs you" and state "0 fps when nobody is waiting". Pick one.
3. **Does the first cut include the elevator, the finished burst and the hire walk?** If yes, accept the guards in item 9 below and that "finished" is a guess.
4. **The view's on-screen name**, and what the Box called "Crew HQ" becomes. Proposed: it becomes Chief's top floor, with Chief in it once.
5. **Desktop first, or both platforms in one stack** (reverses D10 in time if desktop first).
6. **English only in this stack, or translations included.**
7. **Sky: 4 phases or about 12 steps**, and how it looks in dark theme.
8. **Sideways scroll per floor, or wrapping desks.**
9. **Floor sign tap:** desktop keeps today's card and "finish in the main app"; phone sign not tappable in the first cut. Confirm.
10. **Still only proposed in the notes (NOTES:26-30):** error and offline looks; empty-floor look and creation order; phone energy "not measured".

### Shared model (answers "build once")

One pure file, `packages/contracts/src/crew-cubed-hq.ts`, over a small neutral input type (not the desktop `Snapshot`, not the phone `BoardRead`); each app adapts its data. One marked export line in `packages/contracts/src/index.ts`.

- `layoutFrom(input)`: floors and desks in grid units. Reuses the ordering idea of `boxOrder` (`campus.ts:60`) and `countsOf` (`:101`). Handles 0 Depts., null Chief, unknown `boxId`.
- `eventsFrom(prev, next, handoffs)`: hand-off, finished, hired. Rules: nothing on the first snapshot, after a workspace change, after a snapshot with a `note`, or after a gap over about 90 s; a hire is a new id seen in two good snapshots in a row; a finish needs two snapshots as working first, working to waiting or error is not a finish, at most one burst per Crew Member per minute; a null sender starts in the lobby. `HandoffTracker` and `lookOf` move here ("moved, behaviour unchanged").
- `planFrom(events, running, visible)`: admits at most 6 timed motions, drops the rest (a cap, not a queue), skips targets off screen, one elevator ride at a time.
- `skyPhase(now)`: a discrete phase from an injected date. One timeout to the next boundary, cleared when hidden. Never an interval.

### Spikes before drafting

- **S1 desktop:** fixture with 200 members, 100 working. Pass: `document.getAnimations()` is empty at rest and renderer plus GPU CPU is near zero. Also confirms the inner-SVG transform belief. Fail: status becomes fully static.
- **S2 phone:** nested lists with 200 members in a development build; compare the fingerprint with the production build. Pass: smooth scroll, motion stops on background and blur, fingerprint unchanged.

### Acceptance tests the design must name

- Motion cap and transform/opacity only: `document.getAnimations()` count and keyframe properties in the desktop e2e.
- Reduced motion: `emulateMedia({ reducedMotion: 'reduce' })`, expect zero animations.
- Hidden: minimise, expect all paused. Decide whether "behind" (`window.ts:174-175`) also pauses.
- Art: a unit test summing the new art folder under 300 KB.
- Energy and memory: sample Electron `app.getAppMetrics()` for 5 minutes on a fixed fixture, before (3D) and after.
- Captures: `?hour=` (or `?clock=`) beside `?theme=` on desktop; a dev-only deep-link parameter on the phone.
- A debug object replacing `crewCampusDebug`: `{activeMotions, skippedMotions, paused, reducedMotion}`.

### Smallest PR stack

1. **Baseline and model.** Measuring script and the 3D numbers; `crew-cubed-hq.ts` with unit tests for 0, 1, 200 members and 30 Depts.; move the list types out of `campus/model.ts`; add `workspaceName` to `Snapshot`.
2. **Desktop static building.** Statuses, taps, accessibility, edge states, clock override, day and night captures. Owner reviews captures here.
3. **Desktop motion.** Status-entry motion, events if approved, pause, reduced motion, the budget tests.
4. **Delete 3D.** After-numbers. List below.
5. **Phone static screen** and the two-segment switch (one marked line in `HomeScreen.tsx` between `:146` and `:221`), Jest tests.
6. **Phone motion** with one `useMotionAllowed()` hook (reduced motion, app state, screen focus).
7. **Locales and docs**, if approved.

### Deletion list (PR 4; needs one import-graph pass first)

- Renderer: `CampusCanvas.tsx` (535 lines), `campus/build.ts`, `life.ts`, `lifeView.ts`, `atlas.ts`, `vendor/*` (three.js, OrbitControls, typings, licence).
- Shared: `scene.ts`, `routes.ts`, the ring and seat code in `campus.ts`, `motion.ts` except the `WindowState` type (move it first; `types.ts:8` imports it), and check `themes.ts`.
- Tests in `apps/desktop-app/crew-campus-test/`: vendor, campus-scene, scene, routes, life, motion, parts of campus and campus-view; `tsconfig.crew-campus-test.json:24-25`.
- e2e canvas and no-GPU checks: `apps/desktop-app/e2e/crew-blocks.mjs:148, 243, 255, 330, 350-354, 362, 378-395`.
- Strings `notSeated`, `noWebgl`, `hint` (`strings.ts:30, 38, 39`); the `no3d` paths (`main.tsx:72-76, 136-137, 149, 202-216`); `pictureTile` (`types.ts:25, 35`; `register.ts:148`).
- Docs: the WebView phone plan (`two-views.md:237-274`).
- Afterwards the paths in `scripts/crew-cubed-sync.mjs:73-81` and the canary workflow must still match.

### Shape of the design doc

A new doc (suggested `docs/crew-cubed/crew-hq.md`, name pending decision 4) with a status line added to the top of `two-views.md` marking what is superseded. Sections: decisions and amendments; glossary (view, building, floor, lobby, desk, each status plus disabled, hand-off, finished task, new hire, idle building, what counts as a motion, hidden); state model; event model; layout model; budget table with a measurement per row; phone data path; accessibility and reduced motion; clock and captures; 3D deletion list; patch surface; strings; PR stack.

### Not verified

- The store build's fingerprint, and so whether the phone screen truly ships over the air.
- Whether a new phone route needs an edit to a Rerun `_layout` file; where the phone gets the workspace name; whether two `useBoard` mounts share one read; whether Reanimated's reduced-motion value updates live.
- Whether a phone Dept. settings screen exists.
- Whether the hub's list status is as live as the dock mood.
- Art size against 300 KB; current energy numbers; picture push cost at 200 members.
- electron-builder `files` and licence notices that mention three.js; the full import graph for the deletion list.
- Chromium's behaviour for a hidden view and for transforms inside an SVG.
- Git state: the worktree reports as not a git repository.


## Owner decisions after the review (Jason, 2026-12-14)

These settle or replace the "Decisions the owner must make" list above. Source: `2026-12-14_CREW_HQ_2D_brainstorm-notes.md`.

1. 3D is deleted in this work. No hidden switch.
2. The budget rule changes from "idle = 0 fps" to: **a handful of characters move at a time; nothing at all runs when Crew HQ is not showing.**
3. Crew Members are jointed characters (legs walk, arms act) that move around the building. The feel is "The Office": desk chats, breakrooms, small funny scenes and pranks. Life no longer comes only from hub events; Crew Members with no work play ambient scenes.
4. The view and the building are "Crew HQ". "Crew Campus" is retired. The top floor is "Chief's Office": a suite as large as the floors under it (office with a large desk, conference room, mini golf, basketball, punching bag, gym, TV room, balcony over the city), reached only by the elevator. Only Chief has a desk there; others visit for meetings and, when idle, to play.
5. The floor under it is the "Executive Suite": everyone else in Chief's Dept.
6. Dept. floors below: 4 Depts. per floor, a sign in each; the lobby is the first floor; the building grows upward.
7. Sets: the background art is swappable without changing behaviour (4 customer-pickable scenes later; only the default Corporate Office is built now).
8. Phone first cut: tapping a Crew Member opens the normal chat screen.
9. Assumed, not contradicted: desktop first, then phone; English first; four sky phases.
