# [CREW-CUBED] Crew HQ: the 2D living office

* **Author:** jayzizi
* **Date:** 2026-12-14
* **Status:** Draft (EGM draft, all sections written, not yet reviewed)
* **Predecessors:** `2026-12-14_CREW_HQ_2D_concepts_brief.md`, `2026-12-14_CREW_HQ_2D_brainstorm-notes.md`, the owner's brief `~/Code/biz-in-a-box/docs/app-briefs/2026-12-14-crew-hq-2d.md`
* **Supersedes:** the Crew Campus parts of `docs/crew-cubed/two-views.md` (the 3D town, the phone WebView plan)

## The Problem

Crew Cubed shows a workspace's coworkers as a 3D town called Crew Campus. It is drawn with three.js and redraws many times a second for traffic, couriers and shadows, so it keeps the graphics chip busy for as long as it is open. The owner's verdict: too much memory, battery and disk space for what it gives.

It also does not say much. A customer sees buildings and cubes, but not a team at work: nobody talks, walks, meets or takes a break. And the phone has no such view at all; the plan to show the 3D town there inside a web view was never built and would have carried the same cost.

## Overview

Crew HQ is one 2D office building per workspace, seen from the side with the front wall off. It replaces Crew Campus on the desktop and is a new screen on the phone. The 3D town and three.js are deleted.

The building, from the top:

- **Chief's Office.** The whole top floor, as large as the floors under it: his office with a large desk, a conference room, mini golf, a basketball hoop, a punching bag, a gym, a TV room with couches and video games, and a large balcony over the city. The elevator is the only way up. Only Chief has a desk here.
- **Executive Suite.** The floor below, for everyone else in Chief's Dept.
- **Dept. floors.** Four Depts. to a floor, each with its sign. The building grows upward as Depts. are added.
- **Lobby.** The first floor, with the Crew Cubed sign and the front door.

Crew Members are characters, not pictures: each is its cube with legs that walk and arms that do things. They show the truth first. A Crew Member who is working sits at its desk and works; one who needs the customer raises a hand; one with an error or switched off shows it. A Crew Member with no work is free, and that is where the life comes from: it walks to a colleague's desk to talk, goes to the breakroom, plays a prank, or rides the elevator up to join Chief for a meeting, a putt or a game. Chief is at his desk most of the time and roams his suite the rest.

Two rules keep it cheap:

- **Only a handful of characters move at a time.** The rest hold a still pose.
- **Nothing runs when Crew HQ is not showing.** No timers, no animation, no reads made only for it. It comes to life when the customer looks at it.

The office is built as a stage and a cast. The stage (the "set") is the background art plus a map of where things are: desks, doors, the elevator, the couch, the hoop. The cast and what they do never refer to the art, only to the map. A different set (a mansion, another office) can then be dropped in later without touching behaviour.

Tapping a Crew Member opens their chat: the chat beside the building on the desktop, the normal chat screen on the phone.

## Goals

1. Replace the 3D Crew Campus with the 2D Crew HQ on the desktop, and delete three.js and the 3D code in the same body of work.
2. Add Crew HQ to the phone as a native screen (no web view), shipped over the air if no native module is needed.
3. Show each Crew Member's real status at a glance: working, needs you, idle, error, off.
4. Make the office feel alive in the manner of a workplace comedy: characters that walk, talk at desks, use the breakroom, pull small pranks and visit Chief's Office.
5. Use measurably less energy and memory than the 3D view on the desktop, with numbers taken before the 3D code is deleted and after the 2D view ships.
6. Use nothing while hidden, and cap how many characters move at once.
7. Keep behaviour and background separate, so that more sets can be added later as art plus a map.
8. Respect reduced motion: statuses and the building still show; nobody walks.
9. Say "Crew HQ", "Chief's Office", "Executive Suite" and "Dept." everywhere Crew Cubed controls the words; retire "Crew Campus".

## Non-Goals

- More than one set. Only the default Corporate Office is drawn now; the set picker and the other three scenes are later work.
- The chat rising as a sheet over the building on the phone. The first phone version opens the normal chat screen.
- Changing or adding anything on the hub (Rerun Cloud). Crew HQ uses the data the apps already read.
- Scenes that claim facts the data does not hold. Ambient scenes are decoration for Crew Members with no work; they never show a specific task, message or result.
- Editing Depts. or Crew Members from the building on the phone.
- The 16 other languages in the first stack (English first, as with the earlier renames).
- Sound.

## Technical Plan

### Shape

Three parts. The first is written once and used by both apps; the other two only draw.

```
 desktop data (main/crew-blocks)        phone data (useBoard, already live)
        |  adapter                              |  adapter
        v                                       v
   +---------------------------------------------------------+
   |  HQ model: packages/contracts/src/crew-cubed-hq/ (pure) |
   |  building  ->  floors, rooms, desks                     |
   |  set       ->  the map: named spots and walkways        |
   |  director  ->  who plays which scene, and when          |
   |  scenes    ->  the scene library, as data               |
   |  sky       ->  the phase for a given time               |
   +---------------------------------------------------------+
        |  a plan: "character X: walk to spot S, then gesture G"
        v                                       v
   desktop stage (React DOM + SVG,        phone stage (React Native views,
   Web Animations API)                    react-native-svg, Reanimated)
```

The model holds no timers, reads no clock of its own and draws nothing. Each app hands it the current roster and the time, and plays the plan it gets back. That is what makes it testable, and what keeps the two apps behaving the same.

### What the model takes in

One neutral input, built by a small adapter in each app:

- the workspace name (the roof sign);
- the Depts.: id, name, creation date, and which one is Chief's;
- the Crew Members: id, name, Dept., status, whether switched off, picture or cube look, creation order;
- who Chief is (may be nobody);
- recent hand-offs: from whom (may be unknown), to whom, when.

Status is one of five: working, needs you, error, idle, off. The desktop's `StatusLook` (`shared/crew-blocks/types.ts`) and the phone's `AgentStatus` (`packages/contracts/src/board.ts`) both map onto it. The desktop also knows a live "mood" from its dock that the phone does not, so a Crew Member can show as working a little sooner on the desktop. This is accepted and written down, not hidden.

The desktop `Snapshot` gains the workspace name, which `main/crew-blocks/data.ts` already fetches and drops. The phone reads `me.workspace.name`. Neither app makes a new kind of request: the desktop keeps its two existing reads (every 20 s and 60 s, none while hidden), the phone reuses the Home's board, which already reloads on live changes.

### The building

`building` turns the input into floors, top to bottom:

1. **Chief's Office**: one floor, the full width of the building and two storeys tall. ("As large as all the floors under him" is read as "the biggest floor by far", not as a height that grows with every Dept.; a 30-Dept. workspace would otherwise push the rest of the building off the screen.) Present only when the workspace has a Chief.
2. **Executive Suite**: the other members of Chief's Dept. Left out when there are none.
3. **Dept. floors**: the other Depts. in creation order, four to a floor, oldest lowest. A Dept. is a room with its sign, its desks (two rows), and a door to the corridor.
4. **Lobby**: always there, with the front door, the Crew Cubed sign, and a breakroom corner.

A room is as wide as its desks need (at least three desk columns), so a floor with large Depts. is wider than the window and scrolls sideways; the building scrolls up and down. Edge cases are part of the model's tests: no Depts. (lobby and, if there is a Chief, his office), one Crew Member, 200 Crew Members, 30 Depts., a Crew Member whose Dept. the caller cannot see (left out), an empty Dept. (a room with empty desks).

### The set: stage and cast kept apart

A set is two things:

- **art**: layered SVG files for the rooms, furniture, the sky and the city;
- **a map**: for every room kind, where its named spots are (desk seat, visitor spot beside a desk, door, coffee machine, couch, elevator stop, putting green, hoop, punching bag, treadmill, TV couch, balcony rail, conference chairs), in grid units, plus each floor's walkway.

Movement is deliberately simple: a character walks left or right along its floor's walkway and changes floors only by the elevator. So a route is always "walk to the elevator, ride, walk to the spot", and no path-finding is needed.

The director and the scenes refer only to spot names. A later set (a mansion, another office) supplies new art and its own positions for the same spot names. The first stack ships one set, `corporate`, and the set id is already a field so that adding a second needs no change to behaviour.

### Characters

A character is a small rig: the Crew Member's cube picture (the ones we ship, an uploaded picture, or the cube look) as the body, with two legs and two arms drawn as simple rounded shapes in the cube's colour, and a few hand props (mug, folder, phone, golf club, ball, cigar, can). Poses are fixed positions of the limbs: sit-typing, sit-idle, hand-up, stand, walk (two leg positions swapped), talk, wave, carry, sip, putt, shoot, punch, lift, lounge, laugh.

A character moves only while it has a step to play. A walk is one position change over a set time with the legs swapping for exactly that long; a gesture is a pose held or swung a fixed number of times. When the step ends, the character is a still picture again.

Sprite sheets and a Lottie or Rive player were weighed and set aside; see Alternatives.

### Truth first

The director never lets fun hide the facts:

- **working**: at the desk, typing pose, lamp on, screen lit. Never picked for a scene.
- **needs you**: at the desk, hand up, with a badge. Never picked for a scene. The badge pulses three times when the state begins and when the view is shown again, then holds still.
- **error**: at the desk, a red warning badge. Still.
- **off**: at the desk, greyed, lamp off. Still.
- **idle**: free. May be picked for a scene; otherwise sits idle.

If a Crew Member in a scene gets work, or starts needing the customer, the scene ends for it at once: it walks back to its desk by the shortest route (or is simply shown there when motion is reduced). Chief follows the same rule: working means behind his desk; idle means he may roam his suite.

### The director

The director is asked "what next?" by the stage at spaced moments (a few seconds apart, with variation) and whenever a step finishes. It is given the roster, what is on screen, what is already playing, the time, and a random seed; it answers with at most one new scene.

Rules:

- **A handful at a time.** At most 6 characters in motion on the desktop and 4 on the phone, counting walkers and gesturers alike. On battery saver (the desktop already reports `onBattery`) the cap is 2. A scene that would exceed the cap is not started and not queued.
- **Only where the customer is looking.** A scene is started only if its room is on screen. Characters off screen stay as still pictures.
- **Nothing when hidden.** When the window is hidden or minimised, the app is in the background, the phone screen is another screen, or the device is locked, the stage stops asking, cancels what is playing, and puts every character at its truthful place. No timer survives.
- **Variety.** A scene just played, and a character just used, wait a while before being picked again.
- **Reduced motion.** The director returns nothing. Statuses, the building and the sky still show.

### Scenes

A scene is data: who can take part (one to four idle characters, sometimes with conditions such as "same Dept." or "Chief plus guests"), and a short list of steps per part (walk to a spot, take a pose, show a small picture bubble, wait, hand over a prop). No scene shows words, a task or a message, because the apps do not hold that information; bubbles carry small drawings only (a coffee cup, a laugh, a question mark, a light bulb).

The first library, about twenty scenes:

- **Desk life**: lean on a colleague's desk and chat; bring a coffee over; show something on a phone and both laugh; stretch; spin in the chair.
- **Breakroom**: queue at the coffee machine; water-cooler talk; someone takes the last doughnut and is caught.
- **Pranks**: a sticky note stuck on a back; a desk item moved and looked for; a paper ball thrown and returned; a chair lowered; a rubber duck left on a desk.
- **Chief's Office**: Chief putts and celebrates or groans; shoots the hoop; hits the bag; lifts; plays a video game on the couch; stands on the balcony with a cigar or a can and looks at the city; holds a conference with two or three idle guests who ride up and back; a guest joins him for a putt or a game.
- **Lobby**: a delivery arrives and is carried up.

Two things come from real data rather than chance:

- **Hand-off.** When one Crew Member hands work to another, the sender (or a messenger from the lobby when the sender is unknown) carries a folder to the receiver's desk, by the elevator if needed. The existing tracker (`main/crew-blocks/handoffs.ts`) already guards against old work replaying; its logic moves into the model unchanged so the phone gets the same.
- **New hire.** A Crew Member seen for the first time in two good reads in a row walks in from the lobby door to its desk. Never on the first read after opening, after a failed read, or after a workspace switch, so a network blip cannot make everyone "arrive".

A "finished task" burst is left out: the data cannot tell a finished task from a cancelled or failed one.

### Sky and time

`sky` gives one of four phases (dawn, day, sunset, night) for a given time. The stage sets one timer for the next change and clears it when hidden. At night, rooms with someone working have lit windows. The time can be overridden for tests and captures (a `?hour=` parameter on the desktop page, beside the existing `?theme=`; a development-only parameter on the phone), which is how the day and night captures are made repeatable.

### Desktop stage

The existing Crew Campus window and its data flow stay: `main/crew-blocks/*` (reads, schedule, hand-offs, pictures, window state, the chat beside the view) is reused. Only the renderer changes: `CampusCanvas.tsx`, `campus/` and the vendored three.js are replaced by a React component tree under `renderer/src/crew-blocks/hq/`.

- The building is ordinary DOM: one element per floor and room with the set's SVG as its background, one element per character.
- Steps are played with the Web Animations API on `transform` and `opacity` only. There is no `requestAnimationFrame` loop and no CSS animation that repeats forever. At rest, `document.getAnimations()` is empty; that is a test.
- Every character is a real button with a spoken label ("Nova, Sales Dept., working"), so the building itself is what a screen reader reads. Scene decoration is hidden from it. The separate list view (`CampusList.tsx`) is no longer needed for that purpose and is removed with the 3D code unless the import pass finds another user.
- Clicking a character opens its chat as today (`openAgent`). Clicking a Dept. sign opens today's Dept. card with its "finish in the main app" steps.
- A small debug object replaces `crewCampusDebug`: characters in motion, scenes skipped by the cap, paused or not, reduced motion or not.

### Phone stage

A new screen, `apps/mobile/src/components/hq/`, reached by a two-segment switch at the top of Home (Conversation, Crew HQ), remembered per device and workspace like the pins. It is built from React Native views, `expo-image` for cube pictures, `react-native-svg` for the set and limbs, and Reanimated for steps. All four are already in the app, so no native module is added and the screen can ship over the air, provided the build fingerprint is unchanged (checked before sending, as with every update).

- Floors are rows in a vertical list, each a sideways scroller, so only what is on screen is mounted.
- Motion is allowed only when the app is active, this screen is focused, and reduced motion is off: one hook answers that for the whole screen.
- Tapping a character opens the normal chat screen. Dept. signs are not tappable in the first version.
- Rerun files touched: `HomeScreen.tsx` (already hooked) gains one marked line for the switch. Everything else is our own files.

### Words

"Crew Campus" becomes "Crew HQ" in the view switch, the window title, the strings file and the docs. The top floor is "Chief's Office", the floor under it "Executive Suite". The Dept. that the install names "Crew HQ" (Chief's own) is no longer shown under that name: it is those two floors. English first; the 16 other languages are a later step, as with the Dept. rename.

### Cost: what is promised and how it is checked

| Promise | Check |
| --- | --- |
| Nothing runs when hidden | Desktop e2e: minimise, expect no animations and no pending stage timer. Phone: unit test of the motion hook for background, blur and lock. |
| A handful move at a time | Model unit test of the cap (6, 4, 2). Desktop e2e: with 200 Crew Members, 100 idle, running animations never exceed the cap's worth. |
| Still when nothing is playing | Desktop e2e: `document.getAnimations()` is empty between scenes. |
| Only `transform` and `opacity` | Desktop e2e reads the properties of every running animation. |
| Reduced motion | Desktop e2e with reduced motion emulated: zero animations. Phone: hook test. |
| New art under 300 KB | A unit test sums the set's files. The limb shapes are drawn in code, not shipped as files. |
| Less energy and memory than 3D | A script samples Electron's own per-process CPU and memory for five minutes on a fixed 30-member fixture: once with the 3D view (in the first pull request, before anything is deleted), once with Crew HQ idle, once with Crew HQ at full cap. Activity Monitor's Energy Impact is read alongside and reported. |
| Phone | Not measured unless a device build is possible on this Mac (the local simulator build is currently blocked); the pull request says so plainly. |

### Two short trials before the build

- **Desktop**: a throwaway page with 200 rigs, 6 of them walking. Pass: near-zero CPU at rest, smooth walking, transforms on the limb shapes behave in Electron's browser. If it fails, limbs become separate elements instead of shapes inside one SVG.
- **Phone**: the same with Reanimated in a development build or over-the-air channel for testing. Pass: smooth scrolling in both directions, motion stops on background and blur, the fingerprint is unchanged.

### Order of work (stacked pull requests)

1. **Baseline and model.** The measuring script and the 3D numbers; the HQ model with its tests; the workspace name in the desktop `Snapshot`.
2. **Desktop building, still.** The set art, rigs in their truthful poses, statuses, taps, sky, clock override. Day and night captures go to Jason here.
3. **Desktop life.** The stage, the director wired in, the scene library, hand-offs and hires, hidden and reduced-motion behaviour, the cost tests, the after-numbers.
4. **3D removed.** three.js, the 3D renderer, its tests and strings; "Crew Campus" renamed.
5. **Phone building, still**, and the Home switch. Captures to Jason.
6. **Phone life.**
7. **Languages and docs.**

Each step ends with its tests, the brand check (`scripts/crew-cubed-sync.mjs --check`), and an EGM drift check of this document against the code.

### Risks

- **Taste.** "Funny" is judged by eye. The scene library is data, so scenes can be added, tuned or cut without touching the stage; Jason reviews a recording at step 3.
- **Art workload.** One set, about twenty scenes and fifteen poses is the largest piece of new drawing in the project so far. The rig keeps it bounded: poses are limb positions, not new pictures per cube.
- **Uploaded pictures as bodies.** A photo is not a cube. It is shown in a rounded frame with the same limbs; this may look odd and is checked in step 2.
- **Status lag.** Reads are 20 to 60 seconds apart on the desktop, so a Crew Member may be mid-prank for some seconds after it was given work. The "truth first" walk-back limits how long.
- **Fingerprint.** If the phone screen changes the build fingerprint, it waits for the next store build instead of going over the air.

## Alternatives Considered

- **Keep the 3D town and tune it** (lower frame rate, fewer effects). Rejected by the owner: the cost is in drawing a 3D scene at all, and it still would not show a team at work.
- **Keep the 3D view behind a hidden switch until the 2D one is approved.** In the owner's first brief; withdrawn by the owner on 2026-12-14 ("do away with the 3D model completely"). It would have kept three.js in every install and a second view to maintain.
- **The 3D town on the phone inside a web view** (the earlier plan in `two-views.md`). Rejected: the same cost on a smaller battery, plus a web view.
- **Status only, no characters** (desks with lamps and badges, motion only for hub events). The first form of this idea. Rejected by the owner: "I want there to be life in the place."
- **Everyone moving all the time.** Rejected: it brings back a view that never rests. The owner agreed to "a handful moving at a time, zero when hidden".
- **Sprite sheets** (each action drawn frame by frame for each cube). Richest look, but 40 cubes times about fifteen actions is megabytes of pictures against a 300 KB limit, and uploaded pictures and customer-made looks would have no frames at all.
- **A Lottie or Rive animation player.** One animation file for both apps, made in a design tool. It needs a native module on the phone, so it could not ship over the air, adds a dependency to both apps, and still needs each cube's face swapped into every animation.
- **A canvas drawn every frame.** Rejected by the owner's brief: no canvas loop. DOM elements moved by the browser's own animation engine cost nothing between scenes.
- **Separate logic in each app.** Rejected: the two would drift, and every scene would be written twice. The model in `packages/contracts` is the single source.
- **Free walking in two dimensions with path-finding.** Rejected as needless: a side view has floors and an elevator, so a walkway per floor is enough.
- **A "finished task" burst.** Rejected for now: the data cannot tell finished from cancelled or failed, and a wrong celebration is worse than none.
- **Text in speech bubbles.** Rejected: the apps do not know what the work is about, and invented text would mislead.

## Detailed Implementation

Paths are from the repository root. "New" files are Crew Cubed's own. A Rerun file gets one marked `[CREW-CUBED]` line per hook and a row in `docs/crew-cubed/patch-surface.md`.

### 1. Baseline and model

| File | Change | Why |
| --- | --- | --- |
| `apps/desktop-app/scripts/crew-hq-measure.mjs` (new) | Starts the app on a fixed 30-member fixture, samples `app.getAppMetrics()` every 5 s for 5 min, prints average and peak CPU and memory per process. | The 3D numbers must be taken before the 3D code is deleted. |
| `docs/crew-cubed/crew-hq-numbers.md` (new) | The measured numbers, with the date, machine and method. | The owner asked for numbers before the pull request. |
| `packages/contracts/src/crew-cubed-hq/input.ts` (new) | The neutral input types and the five statuses. | Both apps adapt to one shape. |
| `packages/contracts/src/crew-cubed-hq/building.ts` (new) | Input to floors, rooms and desks. | The building. |
| `packages/contracts/src/crew-cubed-hq/set.ts` (new) | The set type (spot names, room kinds, walkways) and the `corporate` map. | Stage and cast kept apart. |
| `packages/contracts/src/crew-cubed-hq/poses.ts` (new) | The pose names and each pose's limb positions. | One rig definition for both stages. |
| `packages/contracts/src/crew-cubed-hq/scenes.ts` (new) | The scene library as data. | Scenes are added or tuned here only. |
| `packages/contracts/src/crew-cubed-hq/director.ts` (new) | Picks the next scene: truth-first rules, the cap, on-screen rule, variety, seeded choice, routes by walkway and elevator. | The behaviour. |
| `packages/contracts/src/crew-cubed-hq/events.ts` (new) | Hand-off and new-hire detection with their guards; the hand-off tracker's logic moved here from the desktop. | Same events on both apps; no false arrivals. |
| `packages/contracts/src/crew-cubed-hq/sky.ts` (new) | The phase for a time, and the time of the next change. | Sky by the clock. |
| `packages/contracts/src/crew-cubed-hq/index.ts` (new) | Exports the above. | One import path. |
| `packages/contracts/src/crew-cubed-hq/*.test.ts` (new) | Building edge cases (0 Depts., 1 member, 200 members, 30 Depts., hidden Dept., no Chief); director cap 6/4/2, truth-first, on-screen rule, same seed gives same plan; events guards; sky boundaries. | The model is where the rules live. |
| `packages/contracts/src/index.ts` (Rerun file, already hooked) | One more marked export line. | The apps import through the package. |
| `apps/desktop-app/src/main/crew-blocks/handoffs.ts` | Keeps reading the overview; calls the moved tracker. | Behaviour unchanged, logic shared. |
| `apps/desktop-app/crew-campus-test/handoffs.test.ts` | Follows the move. | Proves "moved, unchanged". |
| `apps/desktop-app/src/shared/crew-blocks/types.ts` | `Snapshot` gains `workspaceName`. | The roof sign. |
| `apps/desktop-app/src/main/crew-blocks/data.ts`, `crew-campus-test/data.test.ts` | Keep the workspace name the read already returns. | Same. |
| `docs/crew-cubed/crew-hq.md` (new) | This design, as the living document. | Drift checks run against it. |
| `docs/crew-cubed/two-views.md` | A status line at the top: which parts Crew HQ supersedes. | No two documents claiming the same ground. |

### 2. Desktop building, still

| File | Change | Why |
| --- | --- | --- |
| `apps/desktop-app/src/renderer/src/crew-blocks/hq/art/corporate/*.svg` (new) | Rooms, furniture, suite toys, lobby, sky and city layers. | The one set. Summed size under 300 KB. |
| `.../hq/Building.tsx`, `Floor.tsx`, `Room.tsx`, `Sky.tsx` (new) | Draw the model's floors and rooms with the set's art. | The building. |
| `.../hq/Character.tsx`, `rig.css` (new) | The rig: body picture, limb shapes, pose classes, status marks (lamp, badge, grey). A real button with a spoken label. | Characters and accessibility. |
| `.../hq/adapt.ts` (new) | Desktop `Snapshot` to the model's input. | The adapter. |
| `.../hq/clock.ts` (new) | Reads `?hour=`; otherwise the real time. | Repeatable day and night captures. |
| `.../crew-blocks/main.tsx` | Mounts `Building` in place of `CampusCanvas`. | The swap. |
| `.../crew-blocks/hq.css` (new) | Layout, scrolling, themes. | Styling. |
| `apps/desktop-app/src/shared/crew-blocks/strings.ts` | New strings: Crew HQ, Chief's Office, Executive Suite, status labels for speech. | Words through the strings file. |
| `apps/desktop-app/crew-campus-test/hq-art.test.ts` (new) | Sums the art folder. | The 300 KB promise. |
| `apps/desktop-app/crew-campus-test/hq-adapt.test.ts` (new) | Adapter cases, including status mapping. | The adapter. |
| `apps/desktop-app/e2e/crew-blocks.mjs` | Finds the building, a character button and its label; day and night captures. | Seen working in the running app. |

### 3. Desktop life

| File | Change | Why |
| --- | --- | --- |
| `.../hq/Stage.tsx` (new) | Asks the director, plays steps with the Web Animations API, cancels on hide, honours reduced motion and battery saver. | The only place that animates. |
| `.../hq/visible.ts` (new) | Which rooms are on screen (one IntersectionObserver). | The on-screen rule. |
| `.../hq/Props.tsx` (new) | Hand props and picture bubbles. | Scenes need them. |
| `.../hq/debug.ts` (new) | The debug object. | The e2e reads it. |
| `apps/desktop-app/e2e/crew-blocks.mjs` | The cost checks of the table above. | The promises are tests. |
| `docs/crew-cubed/crew-hq-numbers.md` | The 2D numbers, idle and at full cap. | Before and after. |

### 4. 3D removed

| File | Change | Why |
| --- | --- | --- |
| `.../crew-blocks/CampusCanvas.tsx`, `campus/build.ts`, `campus/life.ts`, `campus/lifeView.ts`, `campus/atlas.ts`, `campus/model.ts`, `vendor/*` (five files, three.js and its licence) | Deleted. | The 3D view. |
| `.../crew-blocks/CampusList.tsx` | Deleted if nothing else uses it after the swap (today only `main.tsx`). | The building is the accessible view. |
| `.../crew-blocks/AgentCard.tsx`, `BuildingCard.tsx` | Take their types from the model instead of `campus/model`. | They stay; their source of types goes. |
| `apps/desktop-app/src/shared/crew-blocks/scene.ts`, `routes.ts`, `themes.ts`, `campus.ts`, `hires.ts` | Deleted. `isCrewHqBox` (the rule that finds Chief's Dept.) moves to the desktop adapter first. | 3D layout, routes and colours. |
| `apps/desktop-app/src/shared/crew-blocks/motion.ts` | Deleted after the `WindowState` type moves to `types.ts`. | Frame-rate logic of the 3D loop. |
| `apps/desktop-app/src/shared/crew-blocks/types.ts`, `main/crew-blocks/register.ts`, `pictures.ts` | Drop `pictureTile`. | Only the 3D atlas used it. |
| `apps/desktop-app/crew-campus-test/vendor.test.ts`, `campus-scene.test.ts`, `campus-view.test.ts`, `campus.test.ts`, `scene.test.ts`, `routes.test.ts`, `life.test.ts`, `motion.test.ts`, `themes.test.ts` | Deleted. | Tests of deleted code. |
| `apps/desktop-app/tsconfig.crew-campus-test.json` | Drop the vendor typings line. | Follows the deletion. |
| `apps/desktop-app/e2e/crew-blocks.mjs` | Drop the canvas and no-GPU checks. | Follows the deletion. |
| `apps/desktop-app/src/shared/crew-blocks/strings.ts`, `shared/crew-shell/strings.ts`, `renderer/src/crew-bar/main.tsx`, `main/crew-blocks/window.ts`, `bar.ts` | "Crew Campus" becomes "Crew HQ"; the 3D-only strings (`notSeated`, `noWebgl`, `hint`) go. | The name. |
| Comments naming "Crew Campus" in `main/crew-blocks/*`, `main/crew-cubed/*`, `shared/crew-blocks/*` | Reworded. | No stale name left to mislead. |
| `scripts/crew-cubed-sync.mjs`, `.github/workflows/crew-cubed-campus-canary.yml`, `crew-cubed-follow-rerun.yml`, `CREW_CUBED_SYNC.md` | Paths and wording checked; the canary keeps running the same test config. | The brand check and the follow job must still pass. |
| `docs/crew-cubed/desktop-app.md`, `two-views.md`, `local-shell-pages.md`, `face-menu.md`, `cube-portraits.md`, `crew-dept-words.md`, `building-languages.md`, `patch-surface.md` | Name and description updated; the WebView phone plan struck. | Docs follow the code. |

### 5. Phone building, still

| File | Change | Why |
| --- | --- | --- |
| `apps/mobile/src/components/hq/HqScreen.tsx`, `Floor.tsx`, `Room.tsx`, `Character.tsx`, `Sky.tsx` (new) | The building in React Native views, `react-native-svg` and `expo-image`. | The phone stage. |
| `apps/mobile/src/components/hq/art/corporate.ts` (new) | The set's art as SVG markup the phone can draw. | No web view; same set. |
| `apps/mobile/src/components/hq/adapt.ts` (new) | The Home's board to the model's input. | The adapter. |
| `apps/mobile/src/components/home/useHomeView.ts` (new) | Remembers Conversation or Crew HQ per device and workspace. | The switch. |
| `apps/mobile/src/components/home/HomeViewSwitch.tsx` (new) | The two segments. | The switch. |
| `apps/mobile/src/components/home/HomeScreen.tsx` (Rerun file, already hooked) | One marked line: the switch and the screen it chooses. | The only Rerun edit on the phone. |
| `apps/mobile/crew-cubed/locales/*` or the English pack hook in `src/i18n` | The new words, English. | Strings through the pack. |
| `apps/mobile/src/components/hq/*.test.tsx` (new) | Renders the building from fixtures; a character's spoken label; tap opens the chat route. | Phone tests. |
| `docs/crew-cubed/mobile-app.md` | The new screen. | Docs follow the code. |

### 6. Phone life

| File | Change | Why |
| --- | --- | --- |
| `apps/mobile/src/components/hq/Stage.tsx` (new) | Asks the director, plays steps with Reanimated. | The phone's animator. |
| `apps/mobile/src/components/hq/useMotionAllowed.ts` (new) | App active, screen focused, reduced motion off. | Nothing when hidden. |
| `apps/mobile/src/components/hq/Props.tsx` (new) | Props and bubbles. | Scenes. |
| Tests beside each | The hook's three conditions; the cap of 4. | The promises. |

### 7. Languages and docs

| File | Change | Why |
| --- | --- | --- |
| `apps/desktop-app/src/shared/crew-blocks/strings.ts`, the phone's 16 locale files | The new words in the 16 other languages, hand-translated (the translation script costs money and needs the owner's go). | Parity with English. |
| `docs/crew-cubed/crew-hq.md`, `patch-surface.md` | Final state. | The record. |

### Not decided here

- The exact drawings. Step 2's captures are where the look is approved.
- Whether `CampusList.tsx` has a second user; settled by the import pass in step 4.
- Whether a new phone screen inside Home needs no route file (believed so, since it is a component chosen by the switch, not a route).
