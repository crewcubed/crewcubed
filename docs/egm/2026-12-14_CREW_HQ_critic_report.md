# Goldfish Review Report

**Target:** `docs/crew-cubed/crew-hq.md` (lines 1-251)
**Stage:** 7, Critic Review. **Mode:** REVIEW. **Date:** 2026-12-14
**Standard:** `feature-spec-standard.md` (applied by egm-design and egm-structural)

**Verdict: not ready to build.** 5 Blockers, 16 Majors, 20 Nits after merging duplicates.

## Reviewer Status

| Reviewer | Status | Raw findings (Blocker / Major / Nit) |
| --- | --- | --- |
| `egm-design` | completed | 4 / 12 / 8 |
| `egm-structural` | completed | 1 / 14 / 9 |
| `egm-style` | completed | 4 / 14 / 14 |

Nothing was run by any reviewer; every finding comes from reading the document, the four context files and the code.

Conventions used below:

- "Doc" lines are lines of `docs/crew-cubed/crew-hq.md`.
- NOTES is `docs/egm/2026-12-14_CREW_HQ_2D_brainstorm-notes.md`. BRIEF is `docs/egm/2026-12-14_CREW_HQ_2D_concepts_brief.md`.
- Desktop code paths are relative to `apps/desktop-app/src/` unless they start with `apps/` or `packages/`.

## Prioritized Findings (Blockers -> Major -> Nits)

### B1. The hand-off scene contradicts the truth-first rules - Severity: Blocker
* **Reviewer Lens:** `egm-design`, `egm-structural`, `egm-style`
* **Affected Scope:** Doc 133-134, 139, 147-148, 165-168
* **Discrepancy Description**:
  - Doc 133 says a working Crew Member is "Never picked for a scene"; Doc 134 says the same for needs-you. Doc 167 has the hand-off sender leave its desk and carry a folder to the receiver.
  - A hand-off is one agent calling another mid-task (`main/crew-blocks/handoffs.ts:3-4, 45-56`), so the sender is normally working and the receiver has just become working. Either the hand-off never plays or a working character leaves its desk.
  - Doc 165 calls hand-off and new hire "Two things", not scenes. The document never says whether they count against the cap (147), obey the on-screen rule (148), or are dropped when the cap is full ("not started and not queued").
  - The "messenger from the lobby" (167) is not a Crew Member. Its cap, button and label treatment is unstated.
* **Rationale & Recommendation**: The director's truth-first unit test cannot be written as the text stands. Define two classes in "Truth first":
  - Ambient scenes use idle characters only.
  - Event scenes (hand-off, new hire) are triggered by data and have their own rule: "A hand-off never moves a working, needs-you, error or off Crew Member. If the sender is idle it carries the folder; otherwise a courier (a non-crew extra, hidden from the screen reader, counted in the cap) carries it from the sender's desk, or from the lobby when the sender is unknown. The receiver stays seated."
  - State what happens when the cap is full or the desk is off screen (BRIEF:114 suggested one elevator ride at a time and a still mark on the receiver).

### B2. Per-floor sideways scrolling breaks the elevator and every cross-floor walk - Severity: Blocker
* **Reviewer Lens:** `egm-design` (also `egm-style`, `egm-structural`)
* **Affected Scope:** Doc 108, 117, 148, 162-163, 167, 180, 190
* **Discrepancy Description**:
  - Doc 108 has each floor scroll sideways on its own; Doc 190 makes each phone floor "a sideways scroller, so only what is on screen is mounted".
  - Doc 117 makes every cross-floor route "walk to the elevator, ride, walk to the spot". With floors at different scroll offsets the shaft is not one vertical column.
  - A character is "one element" (Doc 180) inside a room or floor. It must change parent mid-ride, and on the phone its destination row may not be mounted.
  - Doc 148 starts a scene "only if its room is on screen" and keeps off-screen characters "as still pictures". A visit to Chief's Office spans the guest's floor, the shaft and the top floor; in a 30-Dept. building these are never all on screen. Guests and couriers start on off-screen floors (162, 167).
* **Rationale & Recommendation**: Pick one and write it down:
  - The whole building scrolls as one plane in both directions, with characters in a single overlay layer positioned in building coordinates; or
  - Keep per-floor scrolling, put the elevator in a fixed column outside the scrollers, and make the ride a disappear-and-reappear at the doors.

  Also state which room "its room" means for a multi-floor scene, and what happens when the customer scrolls away mid-scene (finish unseen, or place the character at the step's end spot).

### B3. "Nothing runs when hidden" has no definition of hidden and no mechanism - Severity: Blocker
* **Reviewer Lens:** `egm-design`, `egm-style`, `egm-structural`
* **Affected Scope:** Doc 31, 44, 97, 149, 178, 191, 203
* **Discrepancy Description**:
  - **Wrong noun.** Doc 149 and 178 say "the window". Crew Campus is a view inside the main window (`docs/crew-cubed/two-views.md:25, 41`) and is hidden in Conversation view (`two-views.md:93`). Conversation view is not in Doc 149's list, and it is the common case.
  - **Desktop signal not named.** Main already pushes `WindowStatus {state, onBattery}` on show, hide, minimise, restore, focus and blur (`main/crew-blocks/window.ts:143, 173-176`; `main/crew-blocks/register.ts:167-169, 275-280`) and the renderer subscribes (`renderer/src/crew-blocks/main.tsx:66, 94`). Doc 149 never names it.
  - **Page stays alive.** Switching to Conversation view removes the view but keeps the page (`window.ts:162-171`), so page timers keep running unless the stage stops on that push.
  - **Three states, two covered.** The code has `WindowState = 'front' | 'behind' | 'hidden'` (`shared/crew-blocks/motion.ts:6`). `behind` is undecided, though BRIEF:205 asked for it and the owner's rule is "while the customer is watching it or working in that view" (NOTES:44).
  - **No lock or sleep signal.** `powerMonitor` is wired only for battery (`register.ts:384-385`).
  - **Phone.** Crew HQ is a segment inside Home, not a route. Route focus (`apps/mobile/src/components/home/HomeScreen.tsx:68-76`) cannot tell which segment shows, so "this screen is focused" (Doc 191) is true while the Conversation segment is displayed.
  - **"Nothing" is false as written.** The main process keeps its read schedule object; the rule sits under "The director" but the stage performs it.
  - **Test covers minimise only** (Doc 203).
* **Rationale & Recommendation**: Replace Doc 149 with a "Hidden" subsection owned by the stage:

  "Crew HQ is hidden when any of these holds. Desktop: the view is Conversation; main reports a state other than `front` [Jason decides whether `behind` runs]; `document.visibilityState` is not `visible`; the screen is locked or the display asleep (main adds `powerMonitor` `lock-screen`, `suspend` and `unlock-screen` to the status push). Phone: the app is not active; the Home route is not focused; the Crew HQ segment is not selected (its subtree is unmounted); another screen is pushed over Home. On becoming hidden the stage clears its ask timer and its sky timer, cancels every running animation, and renders every character in its status pose at its desk. While hidden the stage holds no timer and no animation, the director is not called, and the desktop main process makes no Crew HQ read (its existing rule, `main/crew-blocks/schedule.ts:24-32`)."

  Reword Doc 31 and 44 to "No timer, animation or Crew HQ read while hidden (defined under Hidden)". Add e2e cases for Conversation view, lock and `behind`.

### B4. The motion cap has no unit and three other rules break it - Severity: Blocker
* **Reviewer Lens:** `egm-design`, `egm-style`, `egm-structural`
* **Affected Scope:** Doc 134, 139, 147, 167-168, 181, 204-205, 207
* **Discrepancy Description**:
  - **No unit.** One walker is several animations (body, limbs). "Running animations never exceed the cap's worth" (Doc 204) has no number an e2e can assert.
  - **Badge pulse.** Doc 134 pulses the needs-you badge three times "when the view is shown again". With 50 waiting Crew Members that is 50 animations against a cap of 6. It is not said whether off-screen badges pulse or whether the pulse plays under reduced motion (Doc 207 expects zero animations).
  - **Walk-backs.** Doc 139 forces a walk-back "at once". If 6 are moving and 3 more get work, either the cap is exceeded or they jump.
  - **Unclassed motion.** The elevator car, props, bubbles, the sky change, the messenger and the delivery are not classed as motion or not.
  - **"Empty at rest" test.** `document.getAnimations()` also returns finished animations that hold their end state, so Doc 181 and 205 fail unless each step commits its final style and cancels. This comes from the Web Animations specification; it was not run.
* **Rationale & Recommendation**: Define it once:

  "A mover is one character or extra with any running animation on its element or a child (limbs, prop, bubble, badge); its parts count once. Cap: 6 on desktop, 4 on phone. The cap counts ambient scenes, hand-offs, new-hire walks, the messenger, walk-backs and badge pulses. Walk-backs are never refused: they cancel an ambient scene to make room, or snap when the cap is full. A hand-off or new hire refused by the cap shows as a still folder on the receiver's desk. Badge pulses play only on screen, at most N at once, and not under reduced motion. Each step ends with `commitStyles()` then `cancel()`."

  Have the debug object report movers, and reword Doc 204 to "the number of movers never exceeds the cap (read from the debug object)".

### B5. "Stage" and "set" each name more than one thing, so the director/stage boundary cannot be read - Severity: Blocker
* **Reviewer Lens:** `egm-style` (Blocker), `egm-structural` (rated Major)
* **Affected Scope:** Doc 33, 51, 63, 72, 79-80, 110, 112-119, 143, 149, 174, 176, 180, 186, 208
* **Discrepancy Description**:
  - Doc 33: "The stage (the 'set') is the background art plus a map". Heading at Doc 110: "The set: stage and cast kept apart". Here stage means data.
  - Doc 79-80, 143, 149, 174, 176, 186: the stage is the per-app component that asks the director, holds timers and animates.
  - "Set" is map-only at Doc 72, art plus map at 112-115, and the art at 180 and 208.
  - Doc 51 says "the other three scenes" meaning sets (the owner's word, NOTES:47); elsewhere a scene is a unit of behaviour (Doc 155).
  - "Plan", "scene", "part" and "step" (Doc 77, 83, 125, 143, 155) are never tied together.
* **Rationale & Recommendation**: Cheap to fix, but every other section depends on it.
  - Reserve "stage" for the per-app player. Doc 33: "The office is built as a set and characters. A set is background art plus a map of named spots." Doc 110 heading: "The set: art and map, kept apart from behaviour".
  - Doc 72: "set -> the map half of a set (the art half lives in each app under the same set id)".
  - Doc 51: "the other three sets".
  - Add once: "A scene has one to four parts; a part is a list of steps for one character; a step is a walk, a pose, a bubble, a wait or a prop hand-over. The director returns a plan: one scene with a character assigned to each part and each walk resolved to a route."
  - Add the glossary BRIEF:233 asked for: Chief, Chief's Dept., Chief's Office, Executive Suite, guest, set, art, map, spot, stage, director, scene, part, step, plan, hidden, mover.

---

### M1. The director is called pure but three rules need memory, and no one owns it - Severity: Major
* **Reviewer Lens:** `egm-design`, `egm-style`
* **Affected Scope:** Doc 63, 83, 93, 131, 143, 147, 150-151, 168, 191, 247
* **Discrepancy Description**:
  - Doc 83 says the model holds no timers and is pure. Variety cool-downs (150), "two good reads in a row" (168) and the hand-off tracker (a class with a `seen` set and a `started` flag, `main/crew-blocks/handoffs.ts:29-31`) all need state that is not in the director's inputs (143). If each stage holds it, the logic is written twice, which Doc 247 rejects.
  - The director is asked only "at spaced moments" and "whenever a step finishes" (143). A new roster is not a trigger, so nothing notices a status change mid-scene.
  - Ask spacing "with variation" and walk duration live in the stage, unseeded, and can differ between the two apps.
  - Reduced motion and the cap are director rules (147, 151) but are not director inputs; Doc 191 gates motion in a phone hook.
  - Doc 63 says the stages "only draw"; they also hold timers, watch visibility and cancel. Doc 131 says "the director never lets fun hide the facts" and then lists pose, lamp and badge rules the director does not produce.
  - Doc 93 takes "recent hand-offs" as input while `events.ts` is to hold the tracker that reads overview rows: detection sits on both sides of the boundary.
* **Rationale & Recommendation**: Make the director a reducer: `step(state, input) -> { state, plan, askAgainInMs }`.
  - `state` holds cool-downs, the previous roster ids, the tracker's keys and what is playing.
  - `input` carries the roster, what is on screen, the time, the seed, the cap and whether motion is allowed.
  - Step durations are in the plan.
  - The stage calls it on a timer tick, on step end and on every new roster.
  - Decide whether the adapter passes overview rows or finished hand-offs.
  - Doc 63: "the other two hold the timers, ask the model, and draw and animate what it returns". Doc 131: name a `poseFor(status)` function in the model as the owner of status poses.

### M2. Truth-first rules do not cover every state the data can produce - Severity: Major
* **Reviewer Lens:** `egm-design`, `egm-structural`, `egm-style`
* **Affected Scope:** Doc 108, 131-139, 143, 234
* **Discrepancy Description**: Doc 139 covers only "gets work, or starts needing the customer". No rule exists for:
  - **Error, off, deleted or moved Dept. mid-scene.** Today's code closes ghosts (`renderer/src/crew-blocks/main.tsx:165-171`).
  - **The other participants** when one leaves a scene.
  - **"At once" has no clock.** Desktop reads are spaced, so it means "on the next roster update". "By the shortest route" has no content, since Doc 117 allows one route. The pose during the walk-back and its maximum length are unstated, so a working member is away from its desk for a full elevator trip.
  - **Stale or empty snapshot.** On `unreachable` the old snapshot is kept with a note and back-off can reach 10 minutes (`main/crew-blocks/register.ts:171-175`; `main/crew-blocks/schedule.ts:8, 20`). On `signed-out` or `no-workspace` it is empty. Before the first read it is null. Doc 234 calls the lag "some seconds".
  - **Unknown status words** become `idle` on the desktop (`shared/crew-blocks/looks.ts:25-26`), which makes the character free to play.
  - **Phone machine-away.** Home forces every row to offline (`apps/mobile/src/components/home/HomeScreen.tsx:125, 137`), but that is not in the board the adapter reads.
  - **Phone cached board.** The first value can be the copy from the last visit (`apps/mobile/src/data/useBoard.ts:12-13, 30-31`, the `fresh` flag).
  - **Invisible Dept.** A Crew Member whose Dept. is not visible is "left out" (Doc 108); if it needs the customer it disappears.
  - **`pending`.** The workspace-wide "Requests waiting on you" count (`shared/crew-blocks/types.ts:48-49`) has no place in the building.
  - **Null workspace name** is allowed (`packages/contracts/src/board.ts:13`); the roof sign needs a fallback.
* **Rationale & Recommendation**: Replace Doc 139 with a short table (status change by role: member in scene, guest, Chief) and add:
  - "On every roster update the stage compares each character in an ambient scene with its new status. If it is no longer idle (working, needs you, error or off), the stage cancels its remaining steps and plays a walk to its desk, snapping after 4 s; with reduced motion it is placed there. The scene ends for every other participant too."
  - "While the snapshot carries a note or is older than 90 s, no ambient scene starts."
  - "The adapter maps an unknown status to a value drawn as idle and never picked."
  - "The phone adapter also reads `useMachineAway()` and waits for `fresh` before scenes or the hire rule."
  - A lobby seat or a count for members of invisible Depts., a home for `pending`, and a roof-sign fallback.
  - Doc 234: "A Crew Member can stay in a scene for up to one read interval plus its walk home after it was given work."

### M3. Chief and "Chief's Dept." are defined differently in the document and the code - Severity: Major
* **Reviewer Lens:** `egm-design`, `egm-structural`, `egm-style`
* **Affected Scope:** Doc 21-22, 26, 90, 92, 103-104, 108, 139, 197
* **Discrepancy Description**:
  - Chief is found by name (`packages/contracts/src/crew-cubed-chief.ts:4-8`). On the desktop Chief can instead be Rerun's Chief of Staff, who is not in the agent list, has no Dept. and is only ever working or idle (`main/crew-blocks/data.ts:107-113`; `shared/crew-blocks/looks.ts:30-33`; `shared/crew-blocks/types.ts:45-47, 58-59`).
  - "Chief's Dept." in code is any Box named "crew hq", wherever Chief sits (`shared/crew-blocks/campus.ts:111-128`). Doc 104 reads as "the Dept. Chief is in". The term is used at Doc 22, 90 and 104 and only explained at 197.
  - No rule for: Chief moved to another Box; the Box renamed; two Boxes with that name; a "Crew HQ" Box with no Chief; two agents named Chief; the Chief of Staff case.
  - Wording: "his office" is both the floor and a room on it (Doc 21, 108); "his suite" (26, 139) means Chief's Office, next to the separate "Executive Suite".
* **Rationale & Recommendation**: Put one function in the model, shared by both adapters: "Chief's Dept. is the Dept. Chief belongs to; if Chief is the Chief of Staff or has none, the Dept. named Crew HQ; otherwise there is no Executive Suite." Test each case above. Use "Chief's Office" only for the floor, "desk room" for the room, and replace "his suite" at Doc 26 and 139.

### M4. Chief's desk time and the guest rules are not in the mechanism - Severity: Major
* **Reviewer Lens:** `egm-design`, `egm-structural`, `egm-style`
* **Affected Scope:** Doc 26, 103, 139, 155, 162
* **Discrepancy Description**:
  - The owner said Chief is "behind his desk handling business most of the time" (NOTES:37). Doc 139 ties the desk to `working` only, so an always-idle Chief may roam all day. No rule or test produces "most of the time". Chief's needs-you, error and off looks are unstated.
  - "Guest" is used at Doc 155 and 162 without a definition.
  - It is not said whether guests may be in Chief's Office when Chief is working, absent, or when the workspace has no Chief (Doc 103 removes the floor), nor where guests go when Chief gets work mid-conference.
  - The owner's guests "work out, watch TV, play golf and so on with him" (NOTES:45). Doc 162 gives guests a conference, "a putt or a game"; gym, TV and balcony are Chief alone.
* **Rationale & Recommendation**: Add to "The director":
  - "Chief follows the five status rules. When idle, the director picks Chief for a scene at most [N% of asks / once every M minutes], so he is at his desk most of the time."
  - "A guest is an idle Crew Member other than Chief taking part in a Chief's Office scene. Guests go up only in a scene that includes Chief, so only while Chief is idle. If Chief stops being idle, every guest walks back."
  - List the guest scenes (conference, putt, video game, gym, TV), or state which are cut and get the owner's yes.

### M5. The set/map abstraction leaks, so a later background swap would touch behaviour - Severity: Major
* **Reviewer Lens:** `egm-design`, `egm-style`, `egm-structural`
* **Affected Scope:** Doc 33, 89-93, 103-108, 112-119, 123, 133-136, 155-163, 174
* **Discrepancy Description**:
  - **Spot names are corporate furniture** (putting green, hoop, punching bag, treadmill, TV couch, balcony rail, coffee machine). Scenes, poses (putt, shoot, punch, lift) and props (golf club, cigar) are tied to them. A mansion must supply every one or scenes break.
  - **Topology is not in the set.** Four Depts. per floor, two desk rows, the lobby, walkway-plus-elevator routing and the two-storey top floor all sit in `building` and the director.
  - **Status marks are art** ("lamp on, screen lit", "lit windows", Doc 133-136, 174).
  - **Scenes alter set art** ("a chair lowered", "a desk item moved", "a rubber duck left on a desk", Doc 161) against "never refer to the art".
  - **Rooms are as wide as their desks** (Doc 108), so spots must be generated per desk; the document describes a fixed table per room kind.
  - **"The set id is already a field"** (Doc 119) of nothing: it is not in the input list (89-93).
  - **The art exists twice** (desktop SVG files and a phone copy); the 300 KB test covers the desktop only.
  - The spot list (Doc 115) lacks spots the scenes need: water cooler, doughnut, lobby delivery point.
* **Rationale & Recommendation**:
  - "A set is `{id, art, map}`." Add `setId` to "What the model takes in"; only `corporate` is valid in this work.
  - Spots are roles with a required core (desk seat, visitor, door, elevator stop, lobby door) plus optional activity spots. A set declares which activities it offers and the director filters scenes by that.
  - The set owns room metrics and a spot generator `spots(roomKind, deskCount)`.
  - Status marks become named set layers. Objects a scene moves are props drawn by the stage.
  - One art source generates both apps' assets.
  - Add a second, test-only set to the model tests to prove the swap. Say plainly that `building`, poses, props and scenes do not change with a set.

### M6. Accessibility goes backwards and has no single home - Severity: Major
* **Reviewer Lens:** `egm-design`, `egm-structural`, `egm-style`
* **Affected Scope:** Doc 46, 134-136, 151, 182-183, 186-193, 207
* **Discrepancy Description**:
  - Doc 182 removes `CampusList.tsx`. That list carries features with no replacement in the building: search and "New Dept." (`renderer/src/crew-blocks/CampusList.tsx:87-90`); the Needs-you section and pending line (`:93-104`); spoken hand-offs through a polite live region (`:61-72, 132-134`); arrow, Home and End keys (`:74-82`). Their loss is not in Non-Goals.
  - 200 characters become 200 tab stops. BRIEF:99 asked for floors as labelled groups, arrow keys within a floor, a live region, status not by colour alone, and 44 pt targets. None has a home.
  - No rule for focus when the focused character walks away or its row is unmounted.
  - Reduced motion is stated three ways ("nobody walks" at 46, "the director returns nothing" at 151, "zero animations" at 207) while the badge still pulses (134). No still equivalent is given for a hand-off or a new hire.
  - Needs-you and error are both "a badge"; nothing on contrast, greyed "off" legibility, or forced colours.
  - The phone stage (Doc 186-193) has no screen-reader statement. Phone Dept. signs are not tappable (192) and are not said to be headings.
  - Doc 182 embeds an open item ("unless the import pass finds another user") in a requirement; "scene decoration" is undefined.
* **Rationale & Recommendation**: Add an "Accessibility" section covering both apps, and a goal "the building is the accessible view":
  - Floors and Depts. are labelled groups with headings and counts ("Sales Dept., 4 Crew Members, 1 needs you").
  - Each character is a button labelled name, Dept., status word; the label does not change during a scene. Bubbles, props and the messenger are hidden from assistive technology.
  - Roving tabindex within a floor; a "Needs you" jump control; a stated home for search and "New Dept.".
  - One throttled polite live region for hand-offs and needs-you.
  - Every status has a shape or icon plus text.
  - Reduced motion: "no animation runs: no scenes, no badge pulse, no hand-off or new-hire walk. A hand-off shows a still folder on the receiver for N seconds; the new hire appears at its desk."
  - Phone: `accessibilityLabel` and `accessibilityRole` on characters, 44 pt targets, signs as headers.

### M7. Owner decisions the document contradicts, drops or presents as settled - Severity: Major
* **Reviewer Lens:** `egm-design`, `egm-structural`, `egm-style`
* **Affected Scope:** Doc 5, 21, 26, 56, 103, 105-106, 108, 135-136, 139, 147, 162, 170, 174, 183, 192, 210, 217-225, 249
* **Discrepancy Description**:

  | # | Owner decision or status | Document | Kind |
  | --- | --- | --- | --- |
  | 1 | Chief's Office "as large as all the floors under it" (NOTES:37; BRIEF:254) | Doc 103 makes it "two storeys tall" and misquotes "it" as "him"; Doc 21 says "as large as the floors under it" | Changed, no recorded approval, and the document contradicts itself |
  | 2 | Chief "behind his desk handling business most of the time" (NOTES:37) | Doc 139 ties the desk to `working` only | Dropped in the mechanism (see M4) |
  | 3 | "Breakrooms" on the floors (NOTES:46) | One "breakroom corner" in the lobby (Doc 106), off screen for most floors | Changed silently |
  | 4 | Comes to life only "while the customer is watching it or working in that view" (NOTES:44) | An unfocused `behind` window is not addressed | Dropped (see B3) |
  | 5 | "Finished task burst" locked (NOTES:8); left to the owner as BRIEF decision 3 | Dropped at Doc 170 and 249 | Dropped with no recorded answer |
  | 6 | Workspace name on the roof sign (NOTES:7) | In the input (Doc 89), absent from the building (101-106); the lobby has a "Crew Cubed sign" | Partly dropped |
  | 7 | A floor shows Crew Members in creation order (NOTES:29) | Dept. order given (Doc 105); desk order not | Dropped |
  | 8 | Idle members "work out, watch TV, play golf and so on with him" (NOTES:45) | Guests get a conference, a putt or a game (Doc 162) | Narrowed (see M4) |
  | 9 | "A few/handful" moving (NOTES:44) | 6, 4 and 2 (Doc 147) | Made exact; confirm the numbers |
  | 10 | Error and off looks: "Defaults proposed ... Jason may correct" (NOTES:26-27) | Stated as decided (Doc 135-136) | Open item written as settled |
  | 11 | Empty Dept. and sideways scroll: proposed (NOTES:29); BRIEF:183 leaves scroll versus wrap to the owner | Stated as decided (Doc 108) | Open item written as settled |
  | 12 | Phone energy not measured: proposed (NOTES:30) | Stated as decided (Doc 210) | Open item written as settled |
  | 13 | English first, four sky phases, desktop first: "Not answered, taken as assumed" (NOTES:48) | Stated as decided (Doc 56, 174, 217-225) | Open item written as settled |
  | 14 | Dept. sign taps: BRIEF:184 says "Confirm"; no answer in the notes | Stated as decided (Doc 183, 192) | Open item written as settled |
  | 15 | Notes are headed "EGM Step 1, in progress" and record no approval | Doc 5: "Design approved section by section by Jason" | Could not be confirmed from the supplied context |

* **Rationale & Recommendation**: Add a "Decisions" table (decision, NOTES line, date) and an "Assumed, to confirm" list. Move rows 1, 3, 5, 8-14 into the second and get the owner's answer on each. Make Doc 21 match 103: "The whole top floor: full width and two storeys tall, the largest floor (the owner asked for 'as large as all the floors under it'; see The building)." Add the roof sign and desk order to "The building". Either cite the approval behind Doc 5 or soften the line.

### M8. Status words are not mapped, and "battery saver" is not what the code reports - Severity: Major
* **Reviewer Lens:** `egm-design`, `egm-structural`, `egm-style`
* **Affected Scope:** Doc 26, 43, 91, 95, 136, 147, 204
* **Discrepancy Description**:
  - The document's five are working, needs you, error, idle, off, plus a separate "whether switched off" input. The desktop has `'working' | 'waiting' | 'error' | 'idle' | 'offline'` and a separate `disabled` flag (`shared/crew-blocks/types.ts:13`); the phone has `waiting_human` and `offline` (`packages/contracts/src/board.ts:57`); the desktop strings show offline as "Asleep" (`shared/crew-blocks/strings.ts:22`). Whether "off" means offline, disabled or both is not said. Doc 43 and 95 list the statuses in different orders.
  - Doc 147 sets the cap to 2 "on battery saver (the desktop already reports `onBattery`)". `onBattery` means on battery power (`main/crew-blocks/register.ts:168`; `types.ts:68`), so an unplugged laptop always gets 2. `lowPower` is hard-coded false (`renderer/src/crew-blocks/CampusCanvas.tsx:247`). The phone has no battery module (`apps/mobile/package.json:33-61`), yet Doc 204 tests "6, 4, 2".
* **Rationale & Recommendation**: Add a three-column mapping table (model, desktop, phone) to "What the model takes in", with: "off = offline (the code's 'Asleep') or switched off by the customer (`disabled`); the adapter maps both to off." Fix one order and one spoken word. Reword Doc 147: "on battery power (desktop only) the cap is 2; the phone cap is always 4", or name a real low-power signal for each platform.

### M9. The new-hire rule contradicts itself and does not carry to the phone - Severity: Major
* **Reviewer Lens:** `egm-design`, `egm-style`
* **Affected Scope:** Doc 97, 168
* **Discrepancy Description**:
  - "Seen for the first time in two good reads in a row" cannot both hold. "Good read" is undefined. The "never" list reads two ways. Returning from hidden is not covered (BRIEF:59).
  - The phone reads only on a live change or on return to the foreground (`apps/mobile/src/data/useBoard.ts:48-67`; `apps/mobile/src/data/useLiveReload.ts:57-62`), so two reads can be seconds or hours apart. Gaining access to a Dept. (`useBoard.ts:63-64`) also looks like a hire.
* **Rationale & Recommendation**: "A Crew Member is a new hire when its id was absent from one successful read and present in the next two successful reads, and its creation time is under 2 minutes old. The first successful read after any of these never produces a hire: the view opening, becoming shown again, a failed read, a workspace switch. On the phone a read is each fresh board reload." Add the agent's creation time to the input, or drop the walk-in on the phone.

### M10. The phone's hand-off source is not stated - Severity: Major
* **Reviewer Lens:** `egm-structural` (with `egm-design` evidence)
* **Affected Scope:** Doc 93, 97, 167
* **Discrepancy Description**: The model needs "recent hand-offs" and Doc 167 says the phone "gets the same" once the tracker moves. The Home board exposes only `coworkers` and `boxes` (`apps/mobile/src/data/useBoard.ts:13-15`). The hand-off fields do exist in the contracts and the phone's board API (`packages/contracts/src/conversation.ts:42, 48-49, 261-268`; `apps/mobile/src/api/board.ts:18-23`), but the document does not say the adapter reads them. BRIEF:95 calls phone hand-offs lossy, since only the latest conversation per member is visible. Whether `HomeCoworker` carries a hand-off origin was not verified.
* **Rationale & Recommendation**: State in "What the model takes in" which field the phone adapter reads, and accept the lossiness in writing, as Doc 95 does for mood.

### M11. Snapshot pushes are costly while the view is showing - Severity: Major
* **Reviewer Lens:** `egm-design`
* **Affected Scope:** Doc 31, 97, 180
* **Discrepancy Description**: Every dock mood change resends the whole snapshot with every picture as a data URL (`main/crew-blocks/register.ts:141-165, 282-296`). With one DOM element per character this re-renders up to 500 characters (`main/crew-blocks/data.ts:17`). BRIEF:88 raised it; the document is silent.
* **Rationale & Recommendation**: State that characters are memoised by id, status and picture, and that building layout is recomputed only when Depts. or membership change. Or send pictures separately from statuses.

### M12. Risks omit what the standard requires - Severity: Major
* **Reviewer Lens:** `egm-design`, `egm-structural`
* **Affected Scope:** Doc 108, 229-235
* **Discrepancy Description**: The standard's "Risks & Limits" asks for failure modes, security implications and scalability limits.
  - No scale limit, though the data layer allows 500 members (`main/crew-blocks/data.ts:17`) and the tests stop at 200.
  - No failure states: the desktop snapshot's `note` of signed-out, no-workspace or unreachable (`shared/crew-blocks/types.ts:52`), or the phone board's loading and error states (`apps/mobile/src/data/useBoard.ts:13`).
  - No security statement, though uploaded pictures and SVG markup are drawn in both apps.
* **Rationale & Recommendation**: Add a stated member limit, an "Empty and failed states" paragraph in "The building", and "no new request, no new surface; uploaded pictures are drawn as images and never injected as raw HTML".

### M13. Alternatives attribute rejections to the owner without a link - Severity: Major
* **Reviewer Lens:** `egm-design`, `egm-structural`
* **Affected Scope:** Doc 239, 240, 242, 243, 246
* **Discrepancy Description**: The standard says a rationale must "not attribute a rejection to a maintainer without linking their issue, discussion, or PR" (`feature-spec-standard.md:19-21`). Five entries say "Rejected by the owner" with no link. Doc 242 gives only the owner's quote and no technical trade-off.
* **Rationale & Recommendation**: Cite the notes file and line for each (NOTES:33, :44, :46) and give Doc 242 a concrete trade-off.

### M14. The stage is thinly tested, and only on the desktop - Severity: Major
* **Reviewer Lens:** `egm-design`
* **Affected Scope:** Doc 188, 203-210
* **Discrepancy Description**: The phone has a hook test and a cap test only. Nothing checks that running Reanimated steps are cancelled or that only transform and opacity are animated. Limbs drawn with `react-native-svg` (Doc 188) animate through SVG props, not view transforms.
* **Rationale & Recommendation**: Put play, cancel and snap logic in a platform-neutral "player" with an injected animation driver, tested in the model package; each app supplies only the driver. Say limbs are `Animated.View`s, or accept the cost in writing.

### M15. Pass criteria that cannot be judged - Severity: Major
* **Reviewer Lens:** `egm-style`, `egm-structural`
* **Affected Scope:** Doc 30, 42, 43, 95, 143, 150, 208-209, 212-225
* **Discrepancy Description**: "Measurably less energy and memory" (43, 209) has no threshold and no consequence. "Near-zero CPU at rest, smooth walking" (214) and "smooth scrolling" (215) have no figure. "A few seconds apart", "wait a while" and "a handful" (143, 150, 30) are not testable. "A little sooner" (95). The 300 KB art limit lives only in a table row and an alternative, not in Goals. The two trials are not step 0 in "Order of work".
* **Rationale & Recommendation**:
  - Doc 209: "Pass: Crew HQ at full cap has lower average CPU and lower memory than 3D on the same fixture; idle Crew HQ CPU is under X%. If not, step 4 does not start."
  - Doc 214: "under 1% renderer CPU averaged over 60 s at rest; no more than [n] dropped frames in a 10 s walk recording".
  - Doc 215: a frame figure, or "judged by Jason on device".
  - Doc 143: "every 4 to 8 s, drawn from the seed". Doc 150: name the constants.
  - Doc 42: add "accepted by Jason from a recording at step 3".
  - Move the art limit into Goals and the trials into "Order of work" as step 0.

### M16. The reversals of two-views.md are not listed - Severity: Major
* **Reviewer Lens:** `egm-structural` (`egm-design` rated Nit)
* **Affected Scope:** Doc 7
* **Discrepancy Description**: Doc 7 names only "the 3D town, the phone WebView plan". `docs/crew-cubed/two-views.md` still carries D2 (rising sheet, :75), D9 (:82), D10 (:83), the Phone section (:237-274) and order-of-work steps 4-5 (:375-376), with no superseded line. BRIEF:112 required these to be reversed in writing.
* **Rationale & Recommendation**: List the reversed or deferred decisions by number under Doc 7 or in the "Decisions" table.

---

### Nits - Severity: Nit

| # | Doc line | Lens | Finding and evidence | Fix |
| --- | --- | --- | --- | --- |
| N1 | 6 | structural | Predecessors are bare filenames; they live in `docs/egm/`. The owner's brief is outside the repo. `docs/egm/2026-12-14_CREW_HQ_2D_design_draft.md` exists and is not listed. | Give root-relative paths; list the draft. |
| N2 | 95-97, 167, 178 | structural | Abbreviated paths (`shared/crew-blocks/types.ts`) sit next to full ones (`packages/contracts/src/board.ts`). | Root-relative paths throughout. |
| N3 | 229 | structural | "Risks" is an H3, the sixteenth subsection of "Technical Plan". | Make it an H2 "Risks & Mitigations" beside "Alternatives Considered". |
| N4 | 123, 157, 159-163, 232 | structural, style | Prop list lacks the sticky note, doughnut, paper ball, rubber duck and delivery box. Pose list lacks stretch, chair spin, throw, celebrate and groan, yet Doc 232 counts "fifteen". "About twenty scenes" while the list holds 22 plus two event scenes. | Complete both lists; fix the counts. |
| N5 | 70 | structural | `packages/contracts/src/crew-cubed-hq/` is a directory; the convention is flat `crew-cubed-*.ts` files (for example `crew-cubed-chief.ts`), and BRIEF:189 proposed one file. | Say why a directory. |
| N6 | 174 | all three | Lit windows on a building "with the front wall off" (Doc 17); BRIEF:118 already asked. The four sky phases have no hours or time zone, and cut versus fade is unstated. | Say what a window is; "device local time; dawn 05-07, ..."; state cut or fade. |
| N7 | 97 | design | The workspaces fetch is in `main/crew-blocks/register.ts:199`, not `data.ts` (`data.ts:88-98` only resolves the id). Empty snapshots built at `register.ts:172` also need the new field. | Correct the file; mention the empty snapshots. |
| N8 | 97 | design | "Two existing reads" are two clocks; the town read is four GETs (`register.ts:199, 211`) plus extra triggers (`register.ts:278, 296`) and back-off. | Describe them as they are. |
| N9 | 234 | design | Status does not lag "20 to 60 seconds": it follows the dock mood live (`register.ts:294-295`) with the list every 60 s; the 20 s read is hand-offs and pending. | Correct the figures. |
| N10 | 183 | design | "Opens its chat as today (`openAgent`)" is true only beside the chat; otherwise a click opens the agent card (`renderer/src/crew-blocks/main.tsx:121-129, 187`). The Chief's Office and Executive Suite signs have no stated action; today the HQ key has no Dept. card (`main.tsx:130`; `CampusList.tsx:112`). | Say which applies, and what those two signs do. |
| N11 | 193 | design | "One marked line" in `HomeScreen.tsx` is doubtful: the switch sits in an absolutely placed header and the body is a `ScrollView` at lines 146-217. Sidebar mode (`HomeScreen.tsx:51-53`) is not covered. | Restate the patch size; cover sidebar mode. |
| N12 | 97 | design | A second `useBoard()` mount opens a second live channel (`apps/mobile/src/data/useBoard.ts:36-38, 49`). | Say the Crew HQ screen receives the board as props. |
| N13 | 40, 188 | style | Over-the-air condition differs: "if no native module is needed" versus "provided the build fingerprint is unchanged". | Use the fingerprint wording in both. |
| N14 | 108 | style | "A Crew Member whose Dept. the caller cannot see": "the caller" is undefined. It is unclear on desktop whether one floor scrolls alone. | "whose Dept. is not in the input"; state desktop scrolling (see B2). |
| N15 | 104, 197 | style | With no Chief, where the members of the Dept. named "Crew HQ" sit is unstated. | One sentence: Executive Suite still, or an ordinary room. |
| N16 | 197 | style | The rename list omits the menu item (`docs/crew-cubed/two-views.md:54`: "Crew Campus", Cmd-Shift-B). | Add it. |
| N17 | 11, 26, 33, 35, 110, 123 | style | "Coworkers" and "colleague" for Crew Members (`docs/crew-cubed/patch-surface.md:30`); "cast" and "rig" as extra words for characters; Crew Members are "its" (26) and "their" (35). | One term and one pronoun. |
| N18 | 5, 51, 54, 56, 95, 119, 168, 182, 227 | style | Undefined or coined terms: "EGM", "import pass", "the first stack", "dock", "mood", "good reads", "set picker", "ambient scenes". | Define each at first use. |
| N19 | 13, 17, 95, 246 | style | "It also does not say much" is subjective. "The 3D town and three.js are deleted" is present tense for unbuilt work. "Accepted and written down, not hidden" is padded. "Cost nothing between scenes" is an unmeasured absolute. | "It also shows no activity"; "will be deleted in step 4"; "Accepted."; "leave no running animation between scenes (tested, line 205)". |
| N20 | 239 | style | "Drawing a 3D scene" uses "scene" in a third sense. | "drawing in 3D". |

## Checked and Found Sound

- **Sections.** Problem, Overview, Goals, Non-Goals, architecture, Alternatives (12 options) and Risks are all present, in a sensible order, with a clean heading hierarchy.
- **Internal references.** "See Alternatives" (Doc 127) and "step 2" and "step 3" (231, 233) resolve.
- **Sibling docs.** Doc 241 matches `two-views.md:237-255`; Doc 188's "like the pins" matches `two-views.md:235-236` and `apps/mobile/src/components/home/usePinnedAgents.ts:8-9`; Doc 193 matches `patch-surface.md:106`.
- **Code claims that hold.**
  - `StatusLook` and `AgentStatus` both have five values (`shared/crew-blocks/types.ts:13`; `packages/contracts/src/board.ts:57`).
  - No reads while hidden on the desktop (`main/crew-blocks/schedule.ts:24-32`; `register.ts:268, 290`).
  - The hand-off tracker guards against replay and old work (`main/crew-blocks/handoffs.ts:26, 33-37, 54`).
  - The phone board reloads on live changes with no polling timer (`apps/mobile/src/data/useBoard.ts:48-67`).
  - `?theme=` (`renderer/src/crew-blocks/main.tsx:27`), `crewCampusDebug` (`CampusCanvas.tsx:232`) and `openAgent` (`ipc.ts:16`, `register.ts:374`) exist.
  - `CampusList` has one importer (`main.tsx:11, 214`).
  - The current frame loop lives only in `CampusCanvas.tsx:301-320`.
  - The phone libraries are present (`apps/mobile/package.json:33, 57, 60`).
- **Owner decisions kept faithfully.** No 3D and no switch; the names; Executive Suite; four Depts. per floor; lobby first, growing upward; elevator-only access; only Chief has a desk on top; jointed characters; "The Office" feel; phone opens the normal chat; sets later with only Corporate built.

## Not Checked

- The owner's original brief in `~/Code/biz-in-a-box` (outside the supplied context).
- Whether `data.ts` receives the workspace name it is said to drop, and whether `HomeCoworker` carries a hand-off origin.
- Whether a `WebContentsView` removed from the window reports `document.hidden`; Chromium's behaviour for transforms inside an SVG.
- The build fingerprint and over-the-air eligibility.
- The contents of `apps/desktop-app/e2e/crew-blocks.mjs` and the `crew-campus-test` files (existence only).
- Art size and all energy numbers.
- Lines 252-360 of the target (read as context, not reviewed).
