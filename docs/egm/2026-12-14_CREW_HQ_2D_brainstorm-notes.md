# [CREW-CUBED] Crew HQ 2D: brainstorm notes (EGM Step 1, in progress)

Brief: `~/Code/biz-in-a-box/docs/app-briefs/2026-12-14-crew-hq-2d.md` (Jason, 2026-12-14). Branch `feat/crew-hq-2d`.

## Taken from the brief (locked)
- 2D side-view building replaces the 3D Crew Campus on desktop and phone; 3D stays behind a hidden switch until Jason approves, then is deleted.
- Floors = Depts., Chief on the top floor, lobby at street level, workspace name on the roof sign.
- Motion only from real events (hand-off rides the elevator, finished task burst, new hire walks in); sky follows the clock.
- No WebGL/canvas/three.js; DOM/SVG + CSS on desktop, RN views + Reanimated on the phone (no WebView); 0 fps idle; transform/opacity only; at most ~6 motions; pause when hidden; reduced motion; under 300 KB new art; measure energy and memory.

## Found in the code (2026-12-14)
- Desktop data already exists: `Snapshot` (boxes, agents with status working/waiting/error/idle/offline, chief, pending), `Handoff` events, hires (`shared/crew-blocks/hires.ts`), window state + on-battery (`motion.ts`). The 2D view can reuse `main/crew-blocks/*` unchanged and replace only the renderer (`CampusCanvas.tsx`, `campus/`, vendored three.js).
- The phone has no Campus at all yet: two-views.md steps 4 and 5 (WebView Campus, view switch, rising chat sheet, `CoworkerChat` embedded mode) were never built.
- No "task finished" event in the data; it can be derived from a status change working -> idle.

## Open questions for Jason (asked one at a time)
1. Phone scope for the first cut (asked 2026-12-14).
2. Looks for `error` and `offline` (brief names working, needs you, idle only).
3. Where the hidden 3D switch lives.
4. Empty Dept. floors; very large crews.
5. How the phone's battery cost is measured.

## Answers
1. Phone first cut (Jason, 2026-12-14): "it's ok to open the normal chat screen if that makes the build easier". Tap a Crew Member = the normal chat screen; the bottom sheet is a later step.

## Defaults proposed at the readiness gate (Jason may correct)
2. `error`: a small red warning badge on the cube, no motion. `offline` / disabled: the cube greyed, lamp off.
3. Hidden 3D switch: desktop only, ⌥-click on the view switch's Crew HQ button (no menu entry); remembered per device.
4. An empty Dept. is a floor with its sign and empty desks; a floor shows its Crew Members in creation order and scrolls sideways past what fits.
5. Phone battery: no WebView and no frame loop is the design guarantee; measured with Xcode's energy gauge only if a simulator/device build is possible, else reported as not measured.

## Changed by Jason, 2026-12-14 (after the readiness gate)
- "Let's do away with the 3D model completely." No hidden switch: the 3D Crew Campus (three.js, `CampusCanvas.tsx`, `campus/`, the vendored library) is deleted in the same work that ships the 2D building. This overrides brief decision 1 and default 3 above.

## New direction from Jason, 2026-12-14 (after the Goldfish review)
- The whole building is "Crew HQ"; "Crew Campus" is retired as a name.
- Top floor = "Chief's Office": an over-the-top executive suite, as large as all the floors under it, for Chief only, reached only by the elevator. Rooms: office with a large desk, conference room, mini golf, basketball, punching bag, gym, TV room (couches, video games), a large balcony over the city (cigars, canned drinks). Chief roams and plays, but is behind his desk handling business most of the time.
- Floor below = "Executive Suite": anyone else in Chief's Dept. (assistant, other Crew Members).
- Below that: Dept. floors, 4 Depts. per floor, an office sign in each Dept.; first floor is the lobby; the building grows upward as Depts. are added.
- All cubes move around the building as real characters: legs walking, arms doing things.
- OPEN: the message had two unfinished sentences ("I want." and "The"); asked Jason. Conflicts to settle: characters always moving vs the brief's battery budget (0 fps idle, at most ~6 motions); "only Chief on this floor" vs "conference room he can meet other cubes in".

## Answers from Jason, 2026-12-14 (third round)
- Motion rule: "a few/handful characters moving at a time, zero when hidden". When Crew HQ is not showing, nothing happens at all; it only comes to life while the customer is watching it or working in that view.
- Chief's Office: nobody else has a desk there; other Crew Members visit for conferences, and when they have no work some work out, watch TV, play golf and so on with him.
- Feel: like "The Office". Crew Members talk at each other's desks, breakrooms, random funny things and pranks. "I want there to be life in the place."
- Future (not in this work, but build for it): the customer picks one of 4 scenes (Corporate Office as default, a Scarface-style mansion, a different-looking office, ...). Only the background changes; behaviour stays the same.
- Not answered, taken as assumed: desktop first then phone; English first; four sky phases; the two unfinished sentences had nothing more.

## Approvals and review, 2026-12-14
- Jason approved the design section by section through approval gates on 2026-12-14: Overview & Goals ("Approve, next section"), Technical Plan ("Approve, next section"), Alternatives + Detailed Implementation ("Approve, run the review").
- Told to Jason in chat before the Technical Plan gate and approved with it: Chief's Office is full width and two storeys (not literally as tall as every floor under it); no "finished task" burst; no words in bubbles; the cap as numbers.
- The EGM review ran in consolidated (uninterrupted) mode: stages 5 (zoom-out), 6 (comprehension), 7 (critic) and 9 (implementation readiness). Stage 8 has not run. Result and resolutions: `2026-12-14_CREW_HQ_consolidated_review_report.md`.
- Changed in the revision after the review: the list (`CampusList.tsx`) stays; the building is one scrolling plane; scenes split into ambient and event; a breakroom on every Dept. floor; steps 2 to 4 are released together.

## Final answers from Jason, 2026-12-14 (asked with options)
- Error / off: funny poses (head down with smoke puff; asleep with Zzz).
- Sky: four phases by local clock.
- Chief's own Dept. shown as "Chief's Office" (not "Executive Suite").
- Window behind another: statuses only, no new scenes.
- Caps: 10 desktop / 5 on battery / 6 phone ("Busier").
- Chief: mostly playing when idle.
- Guests: anyone idle, any activity, but only 1-2 at a time, leaders / most active first (Executive Suite, then most active, then pinned); anyone can come up for a meeting if called.
- Phone: match desktop fully in the first version.
- Phone Dept. changes: "Anyway we can sync it like we do the crew member logos and names?" -> through the Chief of Staff's server tools; Jason chose New, Rename and Delete.
- Empty Dept.: empty desks. Languages: English first.

## Overnight go from Jason, 2026-12-15
- "Work through all the way until you finish the Crew HQ building. Finish the push to the desktop and mobile as well."
- Memory a little above 3D: ship anyway ("Yes").
- Phone: if a native build is needed, build and submit to TestFlight / Android test track overnight.
- Higgsfield: up to 120 more credits overnight (223 left at the time).
- When every check passes: merge the stack into dev and release to everyone (desktop release + phone OTA).
