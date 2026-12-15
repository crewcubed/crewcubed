# Crew HQ comprehension report (Stage 6, re-run on the revised document)

Target: `docs/crew-cubed/crew-hq.md`. Feature range: lines 1-390. Detailed range: lines 392-537. Read with no other context.

## What this proposes

Crew Cubed is a white-label layer over Rerun, a product for running AI coworkers. Crew HQ replaces its 3D town of coworkers ("Crew Campus", drawn with three.js) with a 2D side-on office building, one per workspace.

- **Building, top to bottom:** roof sign with the workspace name, a two-storey Chief's Office, an Executive Suite for the rest of Chief's Dept., Dept. floors (four Depts. and a breakroom per floor), and a lobby.
- **Characters:** each Crew Member is its cube picture with arms and legs. Real status comes first (working, needs you, error, off). Only idle characters play small wordless scenes: desk chats, breakroom visits, pranks, and visits to Chief's Office.
- **Cost rules:** at most 6 characters move on the desktop (3 on battery) and 4 on the phone. Nothing runs while the view is hidden. Reduced motion means no animation at all.
- **Scope:** the desktop loses three.js and the 3D code. The phone gains a new native screen behind a Conversation / Crew HQ switch on Home. Tapping a character opens its chat. One set (Corporate Office) is drawn now, with art and behaviour kept apart so more sets can follow.

## How the existing system works and how the feature will be built, per this document

**Today.** The desktop has a main process (`main/crew-blocks`) that reads the hub and pushes a `Snapshot` to a separate page. Hand-offs and the pending count are read about every 20 seconds, the roster about every 60, and never while hidden. The page draws the 3D town plus a list (`CampusList.tsx`) and cards. The phone has a Home screen holding a "board" of Depts. and coworkers, and no town view.

**The build.** A pure shared model goes in `packages/contracts/src/crew-cubed-hq-*.ts`. It covers the input shape, status and Chief rules, floor layout, the set's map, the director `step(state, input)`, scenes as data, hand-off and new-hire events, a player, and the sky. It holds no timers and reads no clock.

Each app adds an adapter and a "stage" that owns the timers, calls the director, and animates plans on `transform` and `opacity` only. The desktop uses DOM and the Web Animations API; the phone uses React Native views and Reanimated.

The work is a stack of pull requests:

| Step | Content |
| --- | --- |
| 0 | Throwaway trials |
| 1 | 3D baseline numbers and the model |
| 2 | Still desktop building |
| 3 | Desktop life (first-cut scenes, then the rest) |
| 4 | 3D deleted, "Crew Campus" renamed |
| 5 | Still phone building and the Home switch |
| 6 | Phone life |
| 7 | 16 other languages and docs |

Steps 2 to 4 are released together. Energy and memory are measured before and after, with a stop before step 4 if the pass marks fail.

## Findings

### Blockers

None.

### Majors

**M1. The desktop's layout is never described (lines 37, 271, 301, 317).**
- Line 37 says a tap opens the chat "beside the building".
- Line 317 says that happens only "when the view is beside the chat, and otherwise its card".
- Line 301 mentions a "show/hide toggle when the view is not beside the chat".
- Line 271 says Crew HQ is hidden when "the Conversation view is selected (the page stays alive behind it)".

A new reader cannot tell what the desktop modes are, what "the page" is, or how the view can be both beside the chat and hidden by the Conversation view.

Fix: add a short "Desktop today" paragraph before the Technical Plan. It should name the view switch and its options, the side-by-side and full-view modes, the separate crew-blocks page, and the card. Correct line 37 to match line 317.

**M2. The phone's "Home", "the board" and "the machine" are undefined (lines 124, 153-159, 184; also 156, 171, 245).**
The phone column of the input table relies on "the Home's board", its `fresh` flag, `coworkers`, `latest`, `pending` and `useMachineAway()`. None is explained, and there is no description of the phone as it is today.

Fix: add glossary entries.
- Home: the phone's main screen.
- Board: the Depts.-and-coworkers data Home already loads over a live channel.
- Machine: the computer that runs the workspace's coworkers; "away" means unreachable.

**M3. Contradiction on machine away (lines 171 against 156 and 245).**
- Line 171 maps "the machine is away" to status `offline`, shown as off.
- Line 156 lists `useMachineAway()` as an input to "fresh and healthy".
- Line 245 says that while data is not fresh and healthy, "the last known statuses stay on screen".

The reader cannot tell whether a machine-away phone shows everyone as off or keeps the last statuses.

Fix: pick one and remove machine-away from the other place.

**M4. Who is Chief differs between the apps and is not fully specified (lines 41, 155, 176-181).**
- Line 176 says "one function in the model, used by both adapters" and line 178 says Chief is whoever `chiefIdOf` finds.
- Line 155 says the desktop instead reads `Snapshot.chief`, which may be Rerun's Chief of Staff, while the phone uses only `chiefIdOf`.
- The `chiefIdOf` rule is never stated. Line 178 only hints that it goes by name.
- "On some desktop workspaces" (line 41) is never specified.

By the document's own rules, a workspace whose Chief is the Chief of Staff has a Chief's Office on the desktop and none on the phone. This is not among the two accepted differences at line 161.

Fix: state the `chiefIdOf` rule in one sentence, say when the Chief of Staff is Chief, and either give the phone the same case or list it as a third accepted difference.

**M5. "Hand-off" is never defined (lines 49, 157, 292).**
It is one of two event types and has a tracker, a sender, a receiver, "keys" and a two-minute limit. The document never says what a hand-off is in the product or how the tracker recognises one.

Fix: add a glossary entry, for example "Hand-off: one Crew Member passing work to another, detected when ...", with one sentence on the tracker's rule.

**M6. The new-hire rule is ambiguous and its timing may not work (line 293; also 54, 184).**
- "Absent from one good read and present in the next two" could mean the read where it first appears plus one more, or two further reads.
- With the roster read about every 60 seconds (line 184), the second reading needs about 120 seconds. That exceeds the 90-second limit, so no hire would ever be confirmed.
- The sentence "The first good read after the view opens, is shown again, a failed read or a workspace switch only sets the baseline" is garbled.
- On the phone, the board arrives over a live channel, so what counts as a "read" is undefined.

Fix: write the rule as numbered reads with times, rewrite the baseline sentence as a list of four cases, and define a good read for the phone.

**M7. Nobody owns the effects (lines 249, 259, 265).**
- Line 249 says the director returns a state, at most one plan and a wait.
- Line 265 says that under reduced motion it "returns no plan and no effect".
- The badge-pulse rules at line 259 (three pulses, at most 6 at once, on show) sit under the director's rules.

No part is said to start effects or enforce the limit of 6.

Fix: either add effects to the return value of `step`, or state that the stage starts them and where the limit is checked.

**M8. Phone parity is claimed and contradicted (lines 8, 77, 112, 299-303, 369).**
- Line 8 says D10 ("everything on desktop is also on the phone") holds.
- Lines 77 and 112 remove Dept. editing and sign taps from the phone.
- "The list stays" never says whether the phone has a list. `CampusList.tsx` is identified as a desktop file only in the detailed range.
- Line 369 relies on "the chip and the list find anyone".

On the phone, a Crew Member who is not drawn (line 198) may be unreachable from Crew HQ.

Fix: say "desktop only" at line 301, say how the phone reaches such members, and restate D10 with its exceptions.

**M9. "Build fingerprint" and its check are undefined (lines 61, 329, 371, 401, 513).**
Goal 2 and two "Done when" lines depend on "the fingerprint compare". The document never says what the fingerprint is, why it decides over-the-air shipping, or which command compares it.

Fix: add a glossary entry (a hash of the native side of the phone build; over-the-air updates only reach builds with the same hash) and the exact compare command.

**M10. Steps without a "Done when" (line 361 against 396-401 and 528-535).**
Line 361 says each step ends with its "Done when" commands. Step 7 has none, so there is no check that 16 languages are complete in either app. Step 0 has only pass marks inside table cells.

Fix: add "Done when" lines to steps 0 and 7, for example the messages test and a string-parity check.

### Nits

| # | Lines | Gap | Fix |
| --- | --- | --- | --- |
| N1 | 56 | "Rerun Cloud" is not introduced | Add "the hosted Rerun service" |
| N2 | 5, 361 | "EGM" and "EGM drift check" are undefined | Expand once |
| N3 | 8, 78 | "The stack" is used before line 350 explains it | Say "stack of pull requests" at first use |
| N4 | 8 | "Steps 4 and 5 of its order of work" in `two-views.md` are not summarised | Name them in a few words |
| N5 | 163, 172 | The model has five values, yet an unknown word maps to "`idle`, never picked for a scene", which needs a sixth state or a flag | Name the flag |
| N6 | 135, 344 | "Snap" and "driver" are not defined | Add to the glossary |
| N7 | 252, 261 | The director is given "which rooms are on screen", but the leg rule tests whether a "floor" is on screen | Use one unit |
| N8 | 213 | "The elevator carries one party at a time": what a second party does is not said | State wait or skip |
| N9 | 23, 191, 213 | Chief's Office is two storeys with many rooms, but movement is "along its floor's walkway" | Say whether it has one walkway or two levels |
| N10 | 303 | The chip scrolls to "the next raised hand" but also counts members who are not drawn | Say what a tap does for them |
| N11 | 73, 95 | "The other three sets" against "four later" | Say four in total |
| N12 | 100, 258 | "Fewer on battery power" reads as applying to the phone, which is "4 always" | Say "desktop: 3 on battery" |
| N13 | 161, 245, 368 | Status lag is "about a minute on the desktop", yet the dock's mood is live | Reconcile the two |
| N14 | 282-293 | The new-hire scene and the lobby extras are in neither cut's count of "six ambient scenes plus the hand-off" | Assign the new-hire scene to a step |
| N15 | 409, 449 | The measurement script keeps `--view 3d` "until step 4", but step 2 already unmounts the 3D canvas | Say the mode is usable in step 1 only |
| N16 | 271, 462, 483 | `WindowStatus` and `WindowState` are both used | Say whether they are the same thing |
| N17 | 79, 322, 401, 412, 431, 456, 482, 484, 492, 509 | Undefined project terms: wide-window sidebar layout, pinned faces, test channel, "the word rule", follow job, local shell, Core Crew, "the pack" | A clause each |
| N18 | 157, 505, 519 | The phone's hand-off feed from each coworker's `latest` conversation has no file; `adapt.ts` does not list it | Name the file |
| N19 | 513 | "`jest` and `tsc` in `apps/mobile`" are not exact commands, unlike the desktop steps | Give the commands |
| N20 | 67 | "It is the accessible view" is unclear: the building, or the list as fallback | Reword |
| N21 | 181, 317 | The Chief of Staff's status source ("only ever working or idle") and what tapping him opens are not stated | Add both |
