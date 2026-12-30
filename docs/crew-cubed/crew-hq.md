# [CREW-CUBED] Crew HQ: the 2D living office

* **Author:** jayzizi (Jason, the owner)
* **Date:** 2026-12-14
* **Status:** Owner questions closed 2026-12-14 (see "Jason's answers"). Reviewed (EGM stages 5-9, one re-audit) 2026-12-14; Step 0 (trials) done 2026-12-14 on the desktop; the phone trial skipped (answer 14). Step 1 (baseline and model) built 2026-12-14, committed on `feat/crew-hq-2d`. Step 2 (desktop building, still) built 2026-12-14, committed. Step 3, first cut (3a, desktop life: walking, the elevator, the director and eight scenes; the weight room scene added 2026-12-15), built 2026-12-14, committed. Step 3b (the second cut: the rest of the scenes, misses, bystanders, the new hire, the terrace and hallway art) built 2026-12-15, uncommitted, waiting on Jason's second recording. Step 4 (3D removed, renamed) built 2026-12-15, uncommitted: see "As built (step 4)". EGM is the Elephant-Goldfish Model, the review process Jason requires for every build: reviewers with no prior context read the design, and after each step a drift check compares this document with the code. Steps 5-7 (the phone: building, life, Dept. actions, English strings) built 2026-12-15, uncommitted: see "As built (steps 5-7)" under "Phone stage". The third cut (four more scenes, `crew-cubed-hq-acts.ts`, see "Scenes") built 2026-12-15 on `feat/crew-hq-acts`, on both apps.
* **Predecessors:** `docs/egm/2026-12-14_CREW_HQ_2D_concepts_brief.md`, `docs/egm/2026-12-14_CREW_HQ_2D_brainstorm-notes.md` (called "the notes" below), `docs/egm/2026-12-14_CREW_HQ_2D_design_draft.md` (the first draft of this file), and the owner's brief, which lives outside this repository at `~/Code/biz-in-a-box/docs/app-briefs/2026-12-14-crew-hq-2d.md`
* **Review:** `docs/egm/2026-12-14_CREW_HQ_consolidated_review_report.md`
* **Supersedes in `docs/crew-cubed/two-views.md`:** the 3D town; D2 (the chat rising as a sheet on the phone: deferred); D9 (no list in the view: the list stays, see "The list stays"); the Phone section's WebView plan; steps 4 and 5 of its order of work (the 3D town in a phone web view, and the chat embedded in a rising sheet); D12's word "Building" (already replaced by "Dept." in `docs/crew-cubed/crew-dept-words.md`). D10 (everything on desktop is also on the phone) holds for the building, the characters, statuses, scenes and the "need you" chip, with the phone following the desktop inside the same stack of pull requests. Its exceptions in this work: the phone has no Dept. or Crew Member cards, no spoken hand-off line and no battery cap (its list arrived on 2026-12-15, see "The list stays") (the new-hire walk-in reached the phone in step 3b).

## The Problem

Crew Cubed is a white-label app built as a layer over Rerun, an open-source product for running AI coworkers; a customer's account there is a workspace. Crew Cubed shows a workspace's coworkers as a 3D town called Crew Campus. It is drawn with three.js and redraws many times a second for traffic, couriers and shadows, so it keeps the graphics chip busy for as long as it is open. The owner's verdict: too much memory, battery and disk space for what it gives.

The town shows buildings and cubes, but not a team at work: nobody talks, walks, meets or takes a break. The phone has no such view; the plan to show the 3D town there inside a web view was never built and would have carried the same cost.

## Overview

Crew HQ is one 2D office building per workspace, seen from the side with the front wall off. It replaces Crew Campus on the desktop and is a new screen on the phone. The 3D town and three.js will be deleted in this work.

The building, from the top:

- **Roof sign.** The workspace's name.
- **Chief's Office.** The whole top floor: the full width of the building and two storeys tall, the largest floor. It holds a desk room with a large desk, a conference room, mini golf, a basketball hoop, a punching bag, a gym, a TV room with couches and video games, and a large balcony over the city. The elevator is the only way up. Only Chief has a desk here.
- **Executive Suite.** The floor below, for everyone else in Chief's Dept.
- **Dept. floors.** Four Depts. to a floor, each with its sign, plus a breakroom on every floor. The building grows upward as Depts. are added.
- **Lobby.** The first floor, with the front door, the Crew Cubed sign, a mail desk and a breakroom corner.

Crew Members are drawn as characters: each is its cube with legs that walk and arms that do things. They show the truth first. A Crew Member who is working sits at its desk and works; one who needs the customer raises a hand; one with an error or switched off shows it. A Crew Member with no work is free, and that is where the life comes from: it walks to another Crew Member's desk to talk, goes to the breakroom, plays a prank, or rides the elevator up to join Chief for a meeting, a putt, a workout or a game. Chief is at his desk most of the time and roams his office the rest.

Two rules keep it cheap:

- **Only a handful of characters move at a time.** The rest hold a still pose.
- **Nothing runs while Crew HQ is hidden** (defined under "Hidden"). No timer, no animation, and no read made only for it.

The office is built as a set and characters. A set is background art plus a map of named spots: desks, doors, the elevator, the couch, the hoop. Behaviour refers only to the map, never to the art. A different set (a mansion, another office) brings its own art and map. The mansion is built: it is Home Base, the set of a workspace Butler leads (see "The Family's Floor And The Stairs"), and it did add to behaviour: stairs, a step through a door, and scenes of its own.

Tapping a Crew Member opens its chat. On the desktop the chat opens at once: beside the building when the two are side by side, otherwise in the main window, with no card in between (answer 15). On the phone it is the normal chat screen.

## Glossary

- **Crew Member**: one AI coworker of the workspace (Rerun's word is "coworker" or "agent"). **Chief**: who runs the crew. On a workspace that has Rerun's own **Chief of Staff** (a built-in assistant that is in no Dept. and not in the Crew Member list; every workspace has one unless its organization turned it off) he is Chief. Otherwise Chief is the Crew Member `chiefIdOf` finds (`packages/contracts/src/crew-cubed-chief.ts`): the first one whose name, trimmed and in lower case, is "chief", the name the install gives it. See "Who is Chief, and which Dept. is his".
- **Dept.**: a named group of Crew Members (Rerun's "Box", `spaces` in its code). **Chief's Dept.**: defined under "Who is Chief, and which Dept. is his".
- **Customer**: the person using a workspace. **Owner**: Jason.
- **Cube**: the picture a Crew Member wears: one of the cube pictures Crew Cubed ships, a picture the customer uploaded, or a cube drawn from the Crew Member's saved look.
- **Set**: `{id, art, map}`. **Art**: the drawings. **Map**: spot names with their positions and room sizes. **Spot**: a named place a character can stand, sit or act.
- **Stage**: the part of each app that holds the timers, asks the model, and draws and animates what it returns. One on the desktop, one on the phone.
- **Director**: the shared function that decides what happens next.
- **Scene**: a unit of behaviour with one to four **parts**; a part is a list of **steps** for one character; a step is a walk, a pose, a picture bubble, a wait or a prop hand-over. A **plan** is one scene with a character assigned to each part and each walk resolved to a route.
- **Ambient scene**: decoration played by idle characters. **Event scene**: a hand-off or a new hire, triggered by data.
- **Guest**: an idle Crew Member other than Chief taking part in a scene in Chief's Office.
- **Extra**: a character or moving part that is not a Crew Member (the courier, the delivery person, the elevator car). Not a button, hidden from screen readers.
- **Mover**: one character or extra with a running step. Its limbs, prop and bubble count once.
- **Effect**: a short motion that is not a mover: a badge pulse, the sky cross-fade.
- **Healthy**: the data on screen can be trusted. Desktop: `Snapshot.note` is null. Phone: the board is ready and `fresh`, and the machine is not away. **Good read**: healthy data that is also newer than the last (desktop: `fetchedAt` changed; phone: a board reload that completed). Only the new-hire rule uses "good read".
- **Hand-off**: one Crew Member starting a conversation with another to pass it work. The hub records who opened each conversation; the tracker (`HqHandoffTracker`, in the model's events file) reports a hand-off when a Crew Member's latest conversation is one it has not seen before and was opened by another agent less than 2 minutes ago. The first read only records what exists, so old work is never replayed.
- **Driver**: the small per-app object that actually moves things (Web Animations on the desktop, Reanimated on the phone). **Player**: the shared code that walks a plan's steps and tells the driver what to do. **Snap**: place a character at a spot at once, with no motion.
- **Desktop words.** **Dock**: the strip of coworker faces in the desktop app. **Mood**: the dock's live report of who is busy, sent the moment a run starts. **Local shell**: Crew Cubed's own desktop pages around the hosted app. **Core Crew**: the four starter Crew Members of an install, which the 3D town gave their own floor.
- **Phone words.** **Home**: the phone's main screen. **Board**: the Depts. and coworkers Home already loads and keeps current over a live channel. **Pinned faces**: the coworkers a person pins to the top of Home. **Wide-window sidebar layout**: Home's two-column form on tablets and wide windows.
- **Machine**: the computer that runs a workspace's coworkers. **Away**: it cannot be reached.
- **Build fingerprint**: a hash of the native side of a phone build. An over-the-air update only reaches builds with the same fingerprint, so a change that alters it must wait for a new store build. Compared with `npx eas-cli fingerprint:compare --build-id <id> --environment <env>` in `apps/mobile` (today: iOS build `1ecc9ff0-d4f5-480a-9fa9-bd563076419e` with `production`, Android build `c65609b0-17e8-468b-8305-5971417ac158` with `preview`).
- **Stack**: the pull requests of this work, piled one on another and merged from the bottom. **Follow job**: the scheduled job that merges Rerun's updates into Crew Cubed; it reads `scripts/crew-cubed-sync.mjs`. **Word rule**: the shared rule that turns Rerun's "Box" and "coworker" into "Dept." and "Crew Member" (`packages/contracts/src/crew-cubed-building.ts`).
- **Hook, marked line**: a line Crew Cubed adds to a Rerun-owned file, ending in a `[CREW-CUBED]` comment and listed in `docs/crew-cubed/patch-surface.md`, so updates from Rerun can be merged. Everything else lives in Crew Cubed's own files.
- **Hub**: the server of Rerun Cloud, the hosted Rerun service. Crew Cubed cannot change it.

## Goals

1. Replace the 3D Crew Campus with the 2D Crew HQ on the desktop, and delete three.js and the 3D code in the same body of work.
2. Add Crew HQ to the phone as a native screen (no web view), shipped over the air provided the build fingerprint is unchanged.
3. Show each Crew Member's real status at a glance: working, needs you, error, idle, off; and how many need the customer, wherever they sit.
4. Make the office feel alive in the manner of a workplace comedy: characters that walk, talk at desks, use the breakrooms, pull small pranks and visit Chief's Office. Accepted by Jason from a recording at step 3.
5. Use less energy and memory than the 3D view on the desktop, with numbers taken before the 3D code is deleted and after (pass marks under "Cost").
6. Use nothing while hidden, and cap how many characters move at once.
7. Keep behaviour and background separate, so that more sets can be added later as art plus a map.
8. Keep the building usable without sight or motion: a screen reader reads the building itself (floors, Depts., and each Crew Member as a labelled button), and with reduced motion statuses still show and nothing moves.
9. Say "Crew HQ", "Chief's Office", "Executive Suite" and "Dept." in every text a person reads; retire "Crew Campus".
10. Add less than 450 KB of new art. The owner's first brief said 300 KB; on 2026-12-15 Jason asked for art that awes, and the redrawn set is 444,933 B, so the goal follows the limit `hq-art.test.ts` enforces rather than cutting art.

## Non-Goals

- More than one set. Two sets are drawn: the Corporate Office, and the mansion where Butler leads (`hqSetIdFor`; nobody picks it). The set picker and the other two sets (four in total; the notes name a Scarface-style mansion and "a different looking office") are later work.
- The chat rising as a sheet over the building on the phone. The first phone version opens the normal chat screen.
- Changing or adding anything on the hub.
- Scenes that claim facts the data does not hold. Ambient scenes never show a specific task, message or result.
- Editing Depts. or Crew Members from the building on the phone.
- Other languages on the desktop. The desktop view's strings file is English-only today and stays so.
- The phone's 16 other languages before English has shipped: they are the last step of this stack of pull requests (step 7).
- Deferred to keep the first version small: choosing scenes by which activities a set offers (the one set offers all); moving through the building with arrow keys (the list keeps its keyboard movement and search).
- Crew HQ in the phone's wide-window sidebar layout.
- Reading Low Power Mode on the phone (it needs a native module).
- Sound.

## Decisions

Recorded in the notes unless a line says otherwise. "Gate" means Jason approved that section of this design through an approval question on 2026-12-14.

| # | Decision | Source |
| --- | --- | --- |
| 1 | 2D building replaces the 3D view on desktop and phone | Brief, decision 1 |
| 2 | 3D deleted outright, no hidden switch | Notes, "Changed by Jason" |
| 3 | A handful of characters move at a time; nothing when hidden; life only while the customer is watching or working in the view | Notes, third round |
| 4 | Jointed characters; "The Office" feel: desk chats, breakrooms, funny things, pranks | Notes, new direction and third round |
| 5 | Names: Crew HQ, Chief's Office, Executive Suite; four Depts. per floor; lobby first; builds upward; elevator the only way up; only Chief has a desk on top; others visit for conferences and, when idle, to play | Notes, new direction and third round |
| 6 | Chief is behind his desk most of the time | Notes, new direction |
| 7 | Sets: only the background changes; four in total later; Corporate Office now | Notes, third round |
| 8 | Phone first version opens the normal chat screen | Notes, answer 1 |
| 9 | Chief's Office is full width and two storeys tall. The owner's words were "as large as all the floors under him"; taken literally a 30-Dept. workspace would push the rest of the building off the screen. Told to Jason in chat before the gate | Technical Plan gate |
| 10 | No "finished task" burst: the data cannot tell finished from cancelled or failed | Technical Plan gate |
| 11 | No words in bubbles, small drawings only | Technical Plan gate |
| 12 | The cap as numbers: 6 on desktop, 4 on phone, fewer on the desktop on battery power (the gate said 2; this document said 3). Superseded by answer 5: 10, 5 on battery, 6 on the phone | Technical Plan gate |
| 13 | The list (`CampusList.tsx`) stays; one scrolling plane; ambient and event scenes split; a breakroom per floor | Review resolution 2026-12-14, this document |

## Jason's answers, 2026-12-14 (final round)

These close the "Assumed, to confirm" list. Where a section below still says otherwise, this list wins and the section is updated when its step is built.

1. **Error and off are funny poses.** Error: head down on the desk with a small smoke puff. Off: asleep at the desk with a "Zzz" (in a home, asleep in their own bed in the quarters). Both still pictures (no loop); the puff and the "Zzz" are drawn, not animated.
2. **Four sky phases** by the device's local time: dawn 05:00 to 07:59, day 08:00 to 16:59, sunset 17:00 to 19:59, night 20:00 to 04:59.
3. **Chief's own Dept. is shown as "Chief's Office"** wherever Crew Cubed controls the words (the list, cards, the phone's Home sections). The name on the hub is unchanged. Inside the building, Chief's Office is still the top floor (Chief only) and its other members sit in the Executive Suite below.
4. **Window behind another:** statuses stay live, scenes in flight finish, no new ambient scene starts.
5. **Caps: 10 moving on the desktop, 5 on battery power, 6 on the phone.** The trials (step 0) and the energy numbers (steps 1 and 3) are checked at these numbers.
6. **Chief is mostly playing:** at his desk when he is working; when idle he roams his office most of the time (about three quarters), back at his desk the rest.
7. **Visitors to Chief's Office:**
   - at most 2 guests up there at a time;
   - picked by rank: Executive Suite members first, then the most active Crew Members (most recent work, from data both apps already have), then the Crew Members the customer pinned;
   - any idle Crew Member may come up for a meeting when Chief calls one (a conference scene invites by the same rank but may pick anyone);
   - guests may join any activity: meeting, golf, hoop, gym, TV, games, balcony.
8. **The phone matches the desktop fully in its first version**, still shipped after the desktop: the list (search, Needs you, pending count), sign taps, the "N need you" chip, new-hire walk-ins, and Dept. actions. Deferred items in the Technical Plan that were phone-only deferrals are back in scope.
9. **Dept. changes from the phone go through Rerun's Chief of Staff.** The hub has no route for the phone to create, rename or delete a Dept. (`/api/v1/boxes` is read-only), but the Chief of Staff has server tools for all three (`create_boxes`, `rename_box`, `delete_box`, `apps/ui/lib/foreman/tool-defs.ts`). The phone's New Dept., Rename and Delete send him an exact instruction and show his reply; the board reloads on the change, so every device updates. Delete asks the customer to confirm first and says what happens to the Crew Members inside, as the server does. Where the workspace has the Chief of Staff switched off (every Crew Cubed workspace), New Dept., Rename and Delete go through the Crew Cubed service (`/v1/depts`, docs/crew-cubed/our-chief.md) for an admin of the workspace; anyone else reads "Only an admin of your workspace can change Depts." Only an app with no service to ask (a server the person picked) says to change Depts. in the Crew Cubed desktop app (answer 17; until 2026-12-15 it opened the web app).
10. **An empty Dept. is a room with its sign and empty desks.**
11. **English first.** The phone's 16 other languages are step 7; the desktop view stays English-only, as it is today.
12. Desktop first, then the phone, in the same stack. The phone's energy is not measured on this Mac; smoothness and warmth are judged on Jason's iPhone.
13. **Character style B.** Each cube's existing picture is the body, clipped per cube to its box (side arms and held props trimmed), with drawn shaded arms and legs in the cube's colour. No new art. Amended by answer 18: the arms and legs are now each cube's own limb pictures.
14. **The phone trial of step 0 is skipped.** The walking is judged on Jason's iPhone at step 5, which goes to his phone first.
15. **No Crew Member card on the desktop (2026-12-15):** "we don't need this square when a cube is selected because the chat opens next to it." Clicking a Crew Member, in the building or in Crew HQ's list, opens its chat at once (`openAgent`) in every layout: beside the chat it opens there and Crew HQ stays; over the chat Crew HQ gives way to it. The pick stays marked in the list. `AgentCard` is gone; Rename, Duplicate, Move to Dept. and Delete of a Crew Member are done from the main app's own Crew list (right-click). The Dept. card and its "finish in the main window" panel stay (the desktop app's own window, answer 17).
16. **No list view on the phone (2026-12-15):** "what is this 'Show the List' in the Crew HQ view on mobile? We can drop that view too." The phone's Crew HQ is the building alone: no list toggle and no `HqList`. Home's Conversation view is the list; New Dept. is on every Dept. sign's action sheet, and on Home's **+**, which asks New Crew Member or New Dept. (Jason, 2026-12-15, `crew-cubed-add-menu.ts`).
17. **One view, the apps only (2026-12-15):** "I just want our customers to have 1 view and version that we have power over and that's desktop and mobile." Nothing in the phone or the desktop app sends a customer to the web app at app.crewcubed.com to use the product. Where the app can do it, it does (the Chief of Staff, the desktop's main window); otherwise the button goes and the app says where: "in the Crew Cubed desktop app". Done: the phone's Use Template and Dept. sign without a Chief of Staff (no button, a desktop hint or note), Contact support without a Crisp chat (opens crewcubed.com), and the desktop's Dept. panel words ("main window", not "main app"). app.crewcubed.com stays the server: sign-in pages (incl. `/auth/desktop`), the API, tool connections (OAuth) and their callbacks, invite, password-reset and email-confirm pages, the hub's Stripe checkout and billing pages, and the desktop window's own hosted pages. Not replaced yet, in Rerun's shared phone chat (each needs a new marked hook in a Rerun file and new texts in 16 languages): "Open on the web" on a block the phone cannot draw (`FallbackCard.tsx`) and when a tool list fails to load (`ServiceWidget.tsx`); "Add credits" (`SpendWidget.tsx`, billing); a private published page opens in the phone's browser (`PublishedCardView.tsx`); and text-only "on the web" hints in Rerun's packs (`mobileHitl`, `mobileCoworker`, `mobileProviders`, `mobileAuth`).
18. **Matching limb art (2026-12-15).** The drawn one-colour limbs looked wrong; Jason chose "Matching limb art" and added "Make sure to do it for Chief as well." Each of the 40 cubes and Chief now has its own arm and leg pictures (copper, fur, knit, chrome…), cut from its render; see "Characters".
19. **Library copies of the cubes (2026-12-15).** Core Crew workers wear pictures of the organization's library, which keeps copies of the 40 cubes under ids of their own, so Crew HQ drew them as plain boxes with one-colour limbs again ("some of these cubes have that old body situation back"). Each is now drawn as the cube it copies, with that cube's own arms and legs. The phone asks the service for the library's names (`GET /v1/picture-names`, each entry is named after its cube). The desktop, which has no service client, compares the picture drawn 16 px on white with the 40 cubes' prints (`hq/art/cube-prints.json`, made in Chromium): a copy lies within about 2, the two most alike cubes 12 apart, and the match needs 5 or less (`hq/libraryCubes.ts`). Chief is the 41st (Jason: "you did 40 but we had 41 with Chief"): the library also holds a copy of Chief, framed larger and from a slightly different render, and it is drawn as Chief, with Chief's own picture, body and limbs, so none of them stands in a box. On the phone that is a library name holding "Chief"; on the desktop the prints are cropped to the figure first, Chief's copy lies 11 from Chief and 20 from the next, and the nearest cube counts when it lies within 12 and at least 6 closer than the next one.
    Chief's copy matches its cube least well, and a miss drew his own body on plain limbs of another colour
    (Jason, 2026-12-17). Whoever sits in Chief's Office in a library picture no cube claims is drawn as Chief
    (`hqFacesFrom` in `hq/adapt.ts`).
20. **Chief's look from the first frame (2026-12-16).** Chief, worn as the library's copy, drew with a plain body and one-colour limbs for about 3 seconds each time Crew HQ opened, until the copy was recognised (Jason: "Chief has green arms and legs when he loads and then switches to the proper look"). Both apps now keep what they learned on the device: the phone keeps the library's names per workspace (`crew-cubed-picture-names/<workspace>.json`), the desktop keeps each picture's match by address without its query, or by a short hash for a picture sent inline (`localStorage` `crew-cubed.library-cubes`). From the second visit on, every copy, Chief's included, is drawn right from the first frame; the service's answer, or a fresh match, still replaces what was kept.
21. **Seasonal hats on seated cubes (2026-12-16).** Two faults, one per app (Jason's screenshots). Phone: the hat went behind the head of a seated cube; #125's `zIndex` was not enough, because the seated lean was a real 3D turn (`rotateX`) and iOS sorted the hat by depth, behind the head. With no perspective that turn looks the same as a squash, so the lean is now drawn as `scaleY(cos tilt)` (`torsoTransform` in `hq/Character.tsx`). That was not the cause: seated poses do not lean, and Jason saw the same fault after the update. The cause was the arms and legs, also turned in 3D (`rotateX`, 10° and more for arms, 90° for seated legs): one 3D part makes iOS sort the whole rig by depth, and the head and the hat, level with each other, came out head first; a standing cube, whose limbs are all at 0°, kept the order. Limbs are now drawn flat as well (`limbTransform`: `scaleY(cos angle)`, negative past 90° like the back of a turn), so nothing in a phone rig is 3D and the hat stays in front. Desktop: the desk behind covered the hat. When a cube came back to its desk after walking or acting, the driver cleared its layer (`z-index`), and React never set it again, so the cube fell under every desk. The character now carries its resting layer (`data-rest-z`, 1 in the back row, 3 in the front) and the driver puts it back (`hq/driver.ts` `rest`).
22. **The Home Crew's cubes (2026-12-28).** Jason asked for about 20 Personal cubes, named them (Basil, Dottie, Fern, Cash, Velvet, Scout, Sage, Skye, Rex, Pip, Marlowe, Ace, Sarge, Quill, Nana, Fizz, Chip, Tux, Suds, Melody, with Butler and Rosie redrawn), ruled that Personal cubes wear no ID badge, and asked that they "move and are as clear and clean as they are in the Crew HQ". They are `HOME_CUBE_NAMES`, cubes 41 to 62 of `CUBE_NAMES`: picked only, like Chief's, and the phone's picker offers them where Butler leads. Most wear a hat wider than the body, which the box clip of style B would cut, so each has body art of its own (`HQ/art/bodies/<cube>.webp`: the body and what it wears, no arms, legs or props, 384 px, 1.5 boxes wide and tall with the character's box at its bottom centre) drawn whole, and its own limb pictures (arms 72 px and legs 54 px tall). A cube with headwear of its own wears no seasonal hat. `crew-hq-cube-bodies.mjs` reads its sides from the body art and its colour from its leg; `scripts/crew-hq-art.mjs` copies the bodies to the phone with `art/bodies.ts`; `crew-hq-cube-prints.mjs` makes the desktop's prints in Chrome (the script the earlier prints never had; `--check` redraws the old ones within 2). Checked on the desktop against the fake hub (`e2e/crew-home-cubes.mjs`).

## Desktop today

The desktop app shows Rerun's hosted page (the chat and its list of coworkers) and, above it, a bar with a two-button switch: Conversation view and Crew Campus view. In Crew Campus view the window is split: the chat on the left, the town on the right, with a draggable divider. The town is a separate page (`crew-blocks`) drawn by Crew Cubed; it stays loaded behind the chat when Conversation view is selected. The town can also fill the window without the chat beside it; then it shows its own list panel (search, New Dept., who needs the customer) behind a show/hide toggle, and clicking a Crew Member opens its chat (until 2026-12-15 it opened a small card with an "Open chat" button; answer 15 removed it). Cards for a Dept. list actions and explain where to finish them in the main app, since the town cannot change the hub.

**New Dept. screen (desktop, Jason 2026-12-15):** Rerun's New Box screen draws an empty iso floor with its orb. In the desktop app, the hosted page script (`new-dept-script.ts`) hides that floor and shows an empty Crew HQ Dept. room instead (`resources/crew-cubed/hq/dept-room.webp`, a copy of the town's first Dept. wall) with the Chief standing in it. The room's sign reads "New Dept." and then the name as it is typed, in Crew HQ's sign grey and then its ink (`#4a35ec`); the Create button takes that ink too. Rerun's Box icon (a parcel) becomes a building wherever it shows: the sidebar's New Dept. button, the name chips and the room fact. The script learns the icon from the New Dept. button the first time it sees it, then swaps every copy. A browser gets Rerun's page unchanged.

The main process (`apps/desktop-app/src/main/crew-blocks`) reads the hub and pushes a `Snapshot` (Depts., Crew Members with statuses, Chief, the pending count) to that page, together with hand-offs and a `WindowStatus` whose `state` (type `WindowState`) is `front`, `behind` or `hidden`.

## Phone today

The phone's Home lists the workspace's coworkers in sections (pinned faces, recent or by Dept.) from the board, with Rerun's Chief of Staff as its own row where the workspace has one. Tapping a coworker opens its chat screen. There is no town view on the phone.

## Technical Plan

### Shape

Three parts. The first is written once and used by both apps. The other two hold the timers, ask the model, and draw and animate what it returns.

```
 desktop data (main/crew-blocks)        phone data (the Home's board, passed in)
        |  adapter                              |  adapter
        v                                       v
   +----------------------------------------------------------------+
   |  HQ model: packages/contracts/src/crew-cubed-hq-*.ts (pure)    |
   |  input     ->  the neutral roster; status and Chief rules      |
   |  floors    ->  floors, rooms, desks, in building coordinates   |
   |  set       ->  the map half of a set: spots, room sizes        |
   |  poses     ->  limb positions; the pose for each status        |
   |  sky       ->  the phase for a given time                      |
   |  director  ->  step(state, input) -> state, plan, effects, wait|
   |  scenes    ->  the scene library, as data                      |
   |  events    ->  new-hire detection; the hand-off tracker        |
   |  player    ->  plays, cancels and snaps a plan through a driver|
   |  hash      ->  the seeded choice                               |
   +----------------------------------------------------------------+
        |                                       |
        v                                       v
   desktop stage: React DOM,              phone stage: React Native views,
   Web Animations driver                  Reanimated driver
```

The model holds no timers, reads no clock and draws nothing. It is a set of pure functions over values the stage holds and passes back; the one exception is the player, which keeps the position within a plan and acts only through the driver it is given. That makes it testable and keeps the two apps behaving the same.

### What the model takes in

One neutral input, built by a small adapter in each app:

| Input | Desktop source | Phone source |
| --- | --- | --- |
| Workspace name (may be missing: the roof sign then reads "Crew HQ") | The `/api/v1/workspaces` read in `apps/desktop-app/src/main/crew-blocks/register.ts`, which today keeps only the id; `Snapshot` gains `workspaceName` | `me.workspace.name` |
| Depts.: id, name, creation date | `Snapshot.boxes` | The board's `boxes` |
| Crew Members: id, name, Dept., status word, switched off, picture or look, order | `Snapshot.agents` (`createdOrder`, `disabled`, `pictureUrl` at 256 px, `look`) | The board's `coworkers` (list order, `paused`, `look`) |
| Has a Chief of Staff, and whether he is working | `Snapshot.chief` when its id is the Chief of Staff's (`CHIEF_ID`), with its status | `useChiefOfStaff()` and `useForemanLast().running` |
| Healthy | `Snapshot.note` is null | The board is ready and `fresh`, and `useMachineAway()` is false |
| Good read (new hires only) | Healthy and `fetchedAt` changed | Healthy, and the board's list of coworkers changed (`useRead` in `HqScreen.tsx`) |
| Hand-offs | The existing tracker's output, pushed on the existing hand-off channel | The same tracker fed by each coworker's `latest` conversation (the board already carries who opened it), in `apps/mobile/src/components/hq/handoffFeed.ts` |
| Set id | `corporate` | `corporate` |

The count of requests waiting on the customer (`Snapshot.pending`) is not a model input: only the desktop list reads it, as today.

These differences between the apps are accepted. The desktop knows a live mood from its dock, so a Crew Member can show as working sooner there; the phone has the list status only. The phone sees only each Crew Member's latest conversation, so it can miss a hand-off the desktop shows. The phone's list has no spoken hand-off line, and the phone has no battery cap.

**Status.** The model keeps the five values the desktop already uses: `working`, `waiting`, `error`, `idle`, `offline`. The words a person reads are working, needs you, error, idle, off.

| Model | Desktop `StatusLook` | Phone `AgentStatus` | Shown as |
| --- | --- | --- | --- |
| `working` | `working` | `working` | working |
| `waiting` | `waiting` | `waiting_human` | needs you |
| `error` | `error` | `error` | error |
| `idle` | `idle` | `idle` | idle |
| `offline` | `offline` (asleep), or `disabled` | `offline`, or `paused` | off |

A status word the rule does not know is treated as plain `idle`, as `lookOf` does today. A machine that is away does not turn anyone "off": the data is then not healthy, so the last statuses stay (see "Truth first").

The rule that produces these (`lookOf`, today in `apps/desktop-app/src/shared/crew-blocks/looks.ts`) moves into the model with its tests; both adapters call it.

**Who is Chief, and which Dept. is his.** One function in the model, used by both adapters:

- If the input says the workspace has a Chief of Staff, he is Chief, on both apps, even when a Crew Member named Chief also exists (that Crew Member then sits in its Dept. like anyone else). This is what the desktop does today.
- Otherwise Chief is the Crew Member `chiefIdOf` finds: the first whose description is the install's (`CHIEF_DESCRIPTION`), else the first whose name is "chief". If two match, the first stands. So a workspace may rename Chief and change his picture (Jason, 2026-12-16); he wears the gold star either way (see `chief-star.md`).
- Chief's Dept. is the Dept. Chief belongs to. If Chief is the Chief of Staff (who is in no Dept.) or has none, it is the Dept. named "Crew HQ" (today's private `isCrewHqBox`, which moves into the model); if two Depts. carry that name, the oldest.
- With no Chief there is no Chief's Office and no Executive Suite: a Dept. named "Crew HQ" is then an ordinary room.
- The Chief of Staff is drawn in Chief's Office with the bundled picture (`chief.png` on the desktop, Home's existing Chief of Staff picture on the phone). His status is only ever working or idle: the desktop takes it from `Snapshot.chief.status`, the phone from whether his last run is still going. Tapping him opens what it opens today: on the desktop the same click path as any character with his id (`openAgent`), on the phone the Chief of Staff's chat (Home's existing `openForeman`).
- Moving Chief to another Dept. makes that Dept. the Executive Suite.

Neither app makes a new kind of request. The desktop keeps its reads: hand-offs and the pending count about every 20 seconds, the roster about every 60 seconds (several requests, with extra reads on coming to the front and a back-off after failures), and the dock's mood live, which is pushed at once and is where "working" usually arrives first; none while hidden. The phone's Crew HQ screen is handed the board Home already holds, so no second live channel is opened.

### The building

`floors` turns the input into one plane in building coordinates, top to bottom:

1. **Roof sign**: the workspace name.
2. **Chief's Office**: full width, two storeys. Present only when there is a Chief.
3. **Executive Suite**: the other members of Chief's Dept. Left out when there are none.
4. **Dept. floors**: the other Depts. in creation order, four to a floor, oldest lowest, plus one breakroom per floor. A Dept. is a room with its sign, its desks in two rows filled in creation order, and a door to the corridor.
5. **Lobby**: always there.

Every floor is the same width: the width of the widest floor, the others padded with corridor. The whole building scrolls as one plane, up and down and sideways. One elevator shaft runs the full height at a fixed place. Floors do not scroll on their own, on either app.

A room is as wide as its desks need, at least three desk columns. The data layer allows 500 Crew Members (`apps/desktop-app/src/main/crew-blocks/data.ts`); that is the stated limit, and the model is tested at 0 Depts. (lobby and, with a Chief, his office), 1 Crew Member, 200, 500, 30 Depts., an empty Dept., no Chief, a "Crew HQ" Dept. with no Chief, and a Crew Member whose Dept. is not in the input. Such a Crew Member is not drawn at a desk but still counts in the "need you" number; on the desktop it appears in the list under "No Dept.", and on the phone it appears in the Crew HQ list under "No Dept.".

**Empty and failed states.** Signed out, no workspace, or before the first read: the lobby alone, with the existing note under it. Hub unreachable: the last good building stays, frozen, with the existing note. Phone loading and error: Home's existing skeleton and error views.

### The set: art and map, kept apart from behaviour

A set is `{id, art, map}`.

- **Art** (redrawn 2026-12-15): rendered WebP pictures in `apps/desktop-app/src/renderer/src/crew-blocks/hq/art/corporate/`, at twice their size on screen. Room backgrounds are flat back walls with a thin floor strip, never furniture a scene uses: eight Dept. walls (each Dept. gets one by its order in the building, `walls.ts`), the Executive Suite, a breakroom cafe, a marble lobby, a hallway lounge wall (`hallway.webp`, tiled with no seam) for the corridor that pads a Dept. floor, and one penthouse wall that runs across all of Chief's Office, whose rooms show no borders between them. Chief's Office and the lobby run on to the building's right edge; past the balcony's own picture runs one wide sunset terrace panorama (`terrace.webp`, its edges blended so it tiles with no seam), so no tower repeats. Everything a scene uses is a cut-out drawn on the floor line at its spot (`ROOM_FURNITURE` in `art.ts`): the desks, Chief's grand desk with his leather chair behind him, the conference chairs behind and the waist-high table in front of the seated attendees, the putting green, hoop, bag stand with its bag as its own picture (`bag.webp`, `hangs` in `ROOM_FURNITURE`, so a scene swings it from its top), weight set, TV and couch, lounge chairs and glass railing, the breakroom's espresso counter, fridge, snack bar and sofa, the lobby's revolving door, reception desk and coffee cart. The sky, the city, the stars, the door and the status layers (lamp on, screen lit) stay SVG. The art test keeps the corporate folder under 450 KB; the limb pictures of answer 18 (`art/limbs/`, 158,980 B) are characters, not the set, and are counted apart. The phone has a byte-for-byte copy as `@2x` files (`scripts/crew-hq-art.mjs`; see "Phone stage").
- **Map** (in the model): room sizes, and a function that gives the spots for a room kind and a desk count, since a room's width depends on its desks. A test (`hq-art.test.ts`) checks that every piece of furniture in `ROOM_FURNITURE` stands on a spot the map names and fits its floor, and that `door.svg`'s anchor matches the map's room-door spot. The WebP art has no anchors.

Spots come in two kinds. **Core spots** every set must supply: desk seat, visitor spot beside a desk, room door, elevator stop per floor, lobby door, mail desk. **Activity spots** are optional: coffee machine, water cooler, snack table, couch, conference chairs, putting green, hoop, punching bag, weight bench, TV couch, balcony rail. A set declares which activities it offers. The one set built now offers all of them, so the director does not filter scenes by activity yet; that filter comes with the second set.

What a later set supplies: its art, its room sizes and spot positions, and its list of activities. What does not change with a set, the mansion's own floors apart (no Chief's Office floor, the family's floor on top, a stairwell): the floors rule (four Depts. per floor, lobby, Chief's Office on top, one elevator), the poses, the props, the scenes and the director. Behaviour never reads a colour, a drawing, a file name or a pixel position from the art. Things a scene moves (a sticky note, a rubber duck, a paper ball, a doughnut, a delivery box) are props drawn by the stage, never part of the art. The model's tests include a second, test-only set with different sizes and positions, to prove that floors and routes follow the map.

Movement is simple: a character walks left or right along its floor's walkway and changes floors only by the elevator. A route is "walk to the elevator, ride, walk to the spot"; no path-finding. The elevator carries one party at a time: while it is in use, a scene or event that needs it is not started (an event waits its turn until it is stale). Chief's Office is two storeys tall as a drawing only: it has one walkway along its floor, and all its rooms open onto it.

### Characters

A character is a small rig (style B, answer 13): the Crew Member's picture as the body (drawn as an image, never as injected markup, clipped per cube to its box so the picture's own side arms and held props are trimmed), with two legs and two arms, each limb its own element so it can be turned by a plain transform on both apps. Since answer 18 every shipped cube and Chief wears its own limb pictures: `HQ/art/limbs/<cube>/arm-l.webp`, `arm-r`, `leg-l`, `leg-r` (72 px tall each). Since 2026-12-29 all of them (63 cubes) are one drawing, the arms and legs of a custom cube, in each cube's own colour and finish. `cubeLimbBox` (`packages/contracts/src/crew-cubed-custom-cube.ts`) hangs them from the body's sides, the left arm in front of the body and the right one behind it. Since the same day every one of the 63 also has body art of its own (`HQ/art/bodies/<cube>.webp`), drawn whole with no painted leg, arm or prop left in it, so all of them show the same length of leg. `t` in `cube-bodies.json` is where the seasonal hat sits, 0 for a cube with headwear of its own. Only a library picture that is no cube of ours is still clipped to the fallback box. The desktop finds them by cube name (`hqLimbArt` in `HQ/adapt.ts`, a Vite glob, so small files are inlined in the bundle); the phone has a byte-for-byte copy in `apps/mobile/src/components/hq/art/limbs/` with the require map `art/limbs.ts`, both written by `scripts/crew-hq-art.mjs` (`--check` fails on a stale copy). An uploaded photo, a plain box, a library picture that is not a shipped cube, and the extras (courier, delivery person) keep the shaded rounded shapes in the cube's colour. The greyed (offline) look fades limb pictures like the body. An uploaded photo is shown in a rounded frame with the same limbs. Only a picture uploaded for that Crew Member (its look's `upload` is the `image` it wears) is a framed photo; every library picture is a cube. On the phone (`apps/mobile/src/components/hq/adapt.ts`, `hqFaceOf`, tested in `adapt.test.ts`) a library picture whose address names one of the 40 cubes (`…/grace.webp` on an organization's bucket, `/coworker-images/cube-grace.png`), or a picked cube, is drawn from the bundled body art; any other library picture is drawn from its address with the fallback body; no picture at all wears the cube hashed from its id. Poses are fixed limb positions, defined once in the model. The first cut built what its eight scenes and the statuses use: poses sit-typing, sit-idle, sit-talk (seated at the conference table), hand-up, head-down, asleep, stand, walk (two leg positions swapped), talk, carry, sip, putt, celebrate, groan, lift (a dumbbell curl); props mug, folder, sticky note, golf club, ball, cigar, can, dumbbell. The second cut adds poses wave, laugh, stretch, throw, shoot, punch, lounge, game (seated, controller held out), phone (to the ear), show (holding a phone out), jump and nap, and props phone, game controller, rubber duck, paper ball, doughnut, delivery box, stapler, fake spider and envelope. The third cut adds poses dance-a and dance-b (arms up on alternate sides, swapped on the beat) and props whoopee cushion and paper plane; the live reactions add the seated fidget poses sit-lean, sit-sip, sit-think and sit-shrug, and the lunch scene the pizza slice.

**Bubbles.** A bubble is one emoji over a character's head, drawn with the system emoji font in a small white bubble, never words. The set (52: laughing, heart, fire, thumbs up, clap, party popper, coffee, idea, question, exclamation, sweat, eye roll, shocked, 100, trophy, money bag, golf flag, basketball, muscle, boxing glove, TV, game controller, smoke, can, Zzz, steam, sparkles, wave, high five, handshake, note, prank grin, sneaky eyes, mind blown, check, chart up, and since the second cut duck, doughnut, spider, phone, box, envelope, facepalm, grimace, skull, popcorn, innocent, since the third cut dancer, music, fist bump, and since the live reactions pizza, thinking) and the choice per beat are data in the model (`HQ_BUBBLE_GLYPHS`, the scenes): a beat names one bubble or a few, and the plan's seeded pick chooses, so a plan is the same for the same seed. A conversation is a back-and-forth of a few beats where each side waits less than the other's bubble lasts, both jittered by the seed, so bubbles overlap and alternate instead of one action and one reaction. A bubble pops in, holds and fades in one finite animation, and is gone when its beat ends. A hand-off's receiver never shows a cheer (party, trophy, 100, fire, clap, high five), since the scene does not know its status.

A character moves only while it has a step. A walk is one position change over a set time with the legs swapping for that long; a gesture is a pose held or swung a fixed number of times. When the step ends, its final position is committed and the animation is cancelled, so the character is a still picture again and nothing is left running.

On the phone, characters far outside the visible area are not mounted. On the desktop every character is drawn, still, until a scene moves it. Characters are redrawn only when their id, status or picture changes, and the building layout is recomputed only when Depts. or membership change, because the desktop resends the whole roster on every mood change.

### Truth first

`poseFor(status)` in the model owns the status poses:

- **working**: at the desk, typing pose, lamp on, screen lit.
- **needs you**: at the desk, hand up, with a badge carrying a hand icon.
- **error**: at the desk, head down on it, a red warning badge with a "!" icon and a drawn smoke puff. Still.
- **off**: asleep at the desk, greyed, lamp off, a "zzz" icon and a drawn "Zzz". Still.
- **idle**: at the desk, sitting; free for ambient scenes.

Every status has an icon as well as a colour. Only idle characters are ever picked for an ambient scene.

On every new roster the stage asks the director, which compares each character in a scene with its new status:

| What changed | Crew Member in an ambient scene | Guest in Chief's Office | Chief |
| --- | --- | --- | --- |
| Becomes working, needs you, error or off | Its steps are cancelled; it walks to its desk and takes the status pose, and is placed there outright after 4 seconds or under reduced motion. The scene ends for the others, who walk back too | The same | His scene ends; every guest walks back down |
| Deleted, or its Dept. removed | Removed at once; the scene ends | The same | Chief's Office goes with him |
| Moved to another Dept. | Placed at its new desk; the scene ends | The same | The Executive Suite follows him |

Any change to the building's structure (a Dept. or member added, removed, moved or renamed, or the workspace name: the director's `planeKey`) ends every scene in flight with no walk-back; everyone is placed at their desk at once. So the deleted and moved rows above end all scenes, not only the affected one.

Walk-backs are never refused. They may take the number of movers above the cap for the few seconds they last; no new scene starts until it is back under.

While the data is not healthy (a failed read, the phone's cached board before its first fresh read, the machine away), no scene starts, scenes in flight are cancelled, and the last known statuses stay on screen with the existing note or banner. A push that only repeats healthy data (a mood change, a pending change, pictures arriving) cancels nothing. On the desktop the dock's mood usually reports "working" within a second; when only the roster read carries it, a Crew Member can remain in a scene for up to one read interval (about a minute) plus its walk home.

### The director

`step(state, input)` returns a new state, at most one plan, the effects to start, and how long to wait before asking again.

- **State**, held by the stage and passed back: what is playing, when each scene and character was last used (the cool-downs), the keys of events already played, and when Chief last roamed. Reset on a workspace change.
- **Input**: the roster, the events waiting, which rooms are on screen, the time, a seed, the cap, and whether motion is allowed.
- **Events are detected outside the director**, by the stage: its `HqHandoffTracker` instance (on the desktop the one instance in the main process, whose output reaches the stage on the hand-offs channel) and, on both apps, `hqNewHires(previous, ids, now)`, both in the model's events file. Their output is the `handoffs` and `hires` fields of the input. The director decides only whether and when each is played.
- The stage calls it when its timer fires, when a step ends, on every new roster, and when hand-offs arrive. The wait is 4 to 8 seconds, drawn from the seed, and walk and gesture lengths are in the plan, so both apps pace alike. The timer is armed only while motion is allowed and an idle character, or a working Crew Member that may fidget, is on screen, or a stint is settling (then no later than its 5 seconds).
- The seeded choice uses the hash already in `packages/contracts/src/crew-cubed-cube-props.ts`, moved to a shared helper.

Rules:

- **The cap counts movers.** 10 on the desktop, 5 when the laptop is on battery power (the signal the desktop already has; it is not a battery-saver reading), 6 on the phone always (answer 5). Ambient scenes, event scenes, guests, extras and the elevator's party all count.
- **Effects are separate, and the director owns them.** It returns the badge pulses to start: three pulses when a Crew Member begins to need the customer and when the view is shown again, only for rooms on screen, at most 6 running at once (the rest simply show the still badge), none under reduced motion. The stage plays what it is given. The sky cross-fade is the stage's own single effect.
- **Events come first.** A hand-off or a new hire that needs room ends the newest ambient scene (its cast walks back). An event is never queued behind ambient scenes; it is dropped only if it is stale (more than 2 minutes old, the tracker's existing limit) by the time there is room.
- **Only where the customer is looking.** An ambient scene starts only if the room where it begins is on screen. Each leg of a route plays only while the room or corridor stretch it crosses is on screen; a leg that is off screen is skipped and the character is placed at its end. If the customer scrolls away mid-scene the same rule applies, so nothing animates unseen.
- **Variety.** A scene waits 3 minutes before it is picked again (Chief's own scenes 60 seconds, so he can be mostly playing), a character 60 seconds (Chief exempt). Two ambient scenes never start less than 4 seconds apart, however often the director is asked. Ambient scenes are picked least recently played first, ties shuffled by the seed; Chief's scenes go ahead of floor and solo scenes.
- **Chief.** He follows the status rules. When idle he roams (answer 6): after each roam he stays at his desk for a third of the time he was away, so he roams about three quarters of his idle time and is at his desk all of his working time. His scenes are preferred whenever he is idle, on screen and past that desk time.
- **Guests.** Guests go up only in a scene that includes Chief, so only while Chief is idle, at most 2 at a time, ranked Executive Suite first, then the most recent work, then the Crew Members pinned on the phone's Home (`pinned` of `HqDirectorInput`), then desk order. The desktop's pins live in the hosted page, out of the stage's reach, so there the third rank is desk order. Any Chief's Office activity may have guests: conference, golf, hoop, punching bag, gym, TV, video games, balcony.
- **Extras are one each.** The courier, the delivery person, the elevator car, the golf ball, the basketball, the paper ball, the paper plane and the bin are one element each, so a scene whose extras another playing plan uses is not started (`HqPlan.extras`).
- **Bystanders chime in.** A scene may name a role whose room reacts (`chime`). Up to two idle, on-screen Crew Members at desks in that room, not cast in anything, answer from their seats with their own bubbles, twice each, jittered, after the scene's cue when it names one. They never move, they count as movers within the cap, and only the room's free cap is used; they are not in the cast, so a bystander's status change does not end the scene.
- **Outcomes.** A putt, a shot at the hoop, a paper-ball toss and a video game pick their outcome once per plan from the seed, and every part reads the same pick: a putt sinks about half the time, lips out or stops short otherwise; a shot swishes about two times in three or comes off the rim; the ball misses the bin about one time in three and is picked up; one of the two gamers wins; one of the two dancers wins the dance-off (a trophy or dancer bubble, while the other groans and claps); a paper plane bonks its target about half the time (it jumps, the thrower laughs) and otherwise lands on the desk. Each outcome has its own bubbles (a facepalm, a grimace, a laugh from the watcher).
- **Live reactions** (`crew-cubed-hq-reactions.ts`, since 2026-12-15). Played on a real status change seen between two reads, never on the first read and never because Crew HQ was shown again; not in the ambient rotation; they never make room and are dropped, not queued, when the cap is full. They need the window in front (`ambient`), and none starts on the step Crew HQ is shown again (`shown`): what changed while it was hidden is old news. A Crew Member who **begins waiting** turns up to two idle, on-screen neighbours in its room toward it (`heads-up`: sneaky eyes, an exclamation or a question, from their seats); one that goes **from waiting back to working** (the customer unblocked it) gets a thumbs up, a wave or a check mark the same way (`unblocked`). Each plan has no cast of its own: it watches that Crew Member (`HqPlaying.watch`) and ends when its status moves on or a neighbour stops being idle. A room reacts at most once in two minutes (`roomAt`, keyed by floor and room; cleared with the layout). After a stint of **at least 10 minutes of work** then 5 seconds idle, a Crew Member stands, stretches, sighs and sits (`stint-stretch`, never a cheer: idle does not mean finished), at most once in 15 minutes; the director asks again in time for the 5 seconds instead of keeping a timer, and a stint waiting to settle never holds an ambient scene back. A **busy** Crew Member on screen fidgets at its desk now and then (`fidget`: one of leaning in and typing fast, a coffee sip, a hand to the head with a light bulb or thinking bubble, a shrug of the neck), at most two at once, each Crew Member once a minute, after every other kind of scene and only while three movers of the cap stay free; it watches its Crew Member and ends the moment it stops working, so the working status stays true. A watched Crew Member counts as cast: no other scene takes it while its plan lasts, walk-back included.
- **Hours and rarity.** A scene may carry `hours` ([start, end) local hours, wrapping past midnight) and plays only then, by the hour of the clock the sky follows (`?hour=` on the desktop, the dev demo route's `hour` on the phone), passed in as `HqDirectorInput.hour`; `lunch-pizza` plays from 12 to 14; with no hour given, a scene with a window never plays. A scene may carry a `rarity`: when its turn comes it is rolled, once Chief is free for a Chief's scene, from a hash of the scene, the step and the seed (not the plan's pick), and a miss stamps `rolledAt`, which puts it back on its cooldown without stamping `sceneAt`, so other scenes are not held back. `chief-disco` plays one time in five (Jason, 2026-12-15). A scene asked for by name (`force`) or in a demo skips both.
- **Reduced motion.** The director returns no plan and no effect.

### Hidden

Owned by the stage. Crew HQ is hidden when any of these holds.

- **Desktop**: `WindowStatus.state` is `hidden` (the existing push the page subscribes to; the main process reports it when the view is not shown, the window is minimised or the window is hidden); or the page's own visibility is not `visible`; or the view state the page already receives says Conversation view. The last check is kept because it has not been verified that the window-state push fires on every switch to Conversation view.
- **Phone**: the app is not active (background or locked screen); another screen is over Home (Home's existing `covered` value); or the Conversation segment is selected, in which case the Crew HQ screen is not mounted at all.

On becoming hidden the stage clears its director timer and its sky timer, cancels every running animation, and places every character at its truthful place. While hidden it holds no timer and no animation and does not call the director, and the desktop makes none of its Crew HQ reads (its existing rule in `apps/desktop-app/src/main/crew-blocks/schedule.ts`).

A desktop window that is visible but not focused (state `behind`) is not hidden: statuses stay current and scenes in flight finish, but no new ambient scene starts. The desktop has no screen-lock signal today; a locked Mac hides or sleeps the display, which the page-visibility check covers.

### Scenes

No scene shows words, a task or a message. Bubbles carry small drawings only (a coffee cup, a laugh, a question mark, a light bulb).

The library is built in two cuts. **First cut, for the first recording to Jason** (step 3, `crew-cubed-hq-scenes.ts`): seven ambient scenes plus the hand-off, eight in all: a desk chat; bringing a coffee over; the sticky note on a back; Chief putting (since 3b not every putt sinks); Chief lifting dumbbells in his weight room; Chief on the balcony with a cigar or a can; a conference in Chief's Office with two guests. **Second cut** (step 3b, `crew-cubed-hq-life.ts`): the scenes below and the new-hire walk-in, 20 ambient scenes, with the poses, props, spots and extras they need. The scene language (the steps, the targets, the builders) is `crew-cubed-hq-script.ts`. A scene is cast as `floor` (two idle Crew Members on one floor), `solo` (one), `chief` (Chief and his guests) or `event`. Step 3b does not block steps 4 to 6; the phone draws whichever cut exists.

**Desk life**: showing something funny on a phone and both laughing (`phone-laugh`); stretching (`stretch`); pacing on a phone call (`phone-call`); a high-five over a win (`high-five`); a doughnut brought over from the snack bar (`doughnut-run`). Spinning in the chair was dropped: a side view cannot show it. **Breakroom**: queueing at the coffee machine (`coffee-queue`); water-cooler gossip (`water-cooler`); taking the last doughnut and being caught (`snack-raid`); a nap on the couch that ends with a start (`couch-nap`). **Pranks**: the stapler taken while its owner is at the water cooler, looked for and found (`stapler`); a paper ball thrown at the bin beside the desk, in or missed and picked up (`paper-ball`); a rubber duck left on a desk (`rubber-duck`); a fake spider on a desk that makes its owner jump (`spider`); the sticky note of the first cut. **Chief's Office**: shooting the hoop, the ball arcing to the rim and through or off it (`chief-hoop`); hitting the bag, which swings (`chief-bag`); TV on the couch (`chief-tv`); a video game on the couch, controllers out, trash talk, one winner (`chief-games`, at least one guest). Each with up to two guests where the room has space (one at the bag). **Lobby**: the mail run to the reception desk (`mail-run`); two at the coffee cart (`coffee-cart`); a delivery person (an extra) carries a box up from the lobby door to a desk (`delivery`). **Third cut** (`crew-cubed-hq-acts.ts`, 2026-12-15, ranked in `docs/egm/2026-12-15_CREW_HQ_ACTS_brainstorm-notes.md`): Chief rides the elevator down to one idle Crew Member's desk for a wave, a fist bump and a bit of banter, then goes back up (`chief-walkabout`; the Crew Member stands at its own desk and never walks away, and its room chimes in: since the third cut a Chief's scene with a `chime` gets bystanders like any other); a dance-off by the breakroom water cooler, each dancer taking a turn of four beats, and one winner (`dance-off`); a whoopee cushion left on a desk while its owner is at the water cooler, sat on, carried back to the prankster's desk (`whoopee-cushion`); a paper plane folded at one desk and flown to another, the target's room chiming in when it lands (`paper-plane`). The second cut's `stretch` now ends on sparkles or a sweat drop, never a Zzz, because Zzz is the off status's sign. Since the same day: a slice of pizza brought over and shared, at lunch only (`lunch-pizza`, 12 to 14), and Chief's disco in his TV room, rare, with up to two guests dancing too (`chief-disco`); and the live reactions and the fidget under "The director". A scene's things that are not carried are still props on a desk (`desk-item`: the duck, the spider, the stapler, the box), shown by the stage until that desk's Crew Member is at rest again.

Event scenes:

- **Hand-off.** A folder is carried to the receiver's desk. The sender carries it only if it is idle; otherwise a courier (an extra) carries it from the lobby's mail desk. The receiver never leaves its desk. Under reduced motion, or when the desk is off screen, a still folder shows on the receiver's desk for 10 seconds instead. The tracker that finds hand-offs (`HqHandoffTracker`, in `crew-cubed-hq-events.ts`; the desktop's `handoffs.ts` re-exports it as `HandoffTracker`) moved into the model unchanged; each app's stage owns one instance and it alone remembers which hand-offs it has reported.
- **New hire** (both apps, step 3b). A confirmed hire whose desk is off screen, or who is not idle, is dropped and simply sits; a pending hire expires after 2 minutes (`HQ_HANDOFF_MAX_AGE_MS`). On the phone a read is a healthy board reload; on the desktop the roster is read about every 60 seconds (`townClock` in `apps/desktop-app/src/main/crew-blocks/schedule.ts`), so the rule is written in reads:
  1. A good read sets the baseline when it is the first after the view opens, after the view is shown again, after a read that was not healthy, or after a workspace switch. Nobody walks in on a baseline.
  2. An id absent from the previous good read and present in this one becomes a candidate.
  3. If the candidate is still present in the next good read (about a minute later), it walks in from the lobby door to its desk.
  4. A candidate with no confirming good read within 3 minutes is forgotten and simply sits at its desk.
  5. If more than three new ids appear in one read, nobody walks in (that is a Dept. being shared, not hiring).

  Under reduced motion the new hire is simply at its desk. This detection is new code (`hqNewHires`); the existing `hires.ts` is an unrelated, empty rule of the 3D layout.

### Seasonal hats

Since 2026-12-15 (Jason: "Just like ReRun does on their desktop. Allow customers to turn seasonal themes on and off, on both desktop or mobile"; "Share Rerun's switch"; painted hats). The desktop reads the date again at midnight and whenever Crew HQ is shown. On the days of a season every cube and Chief in Crew HQ wears that season's hat, on both apps:

- **Seasons** (`packages/contracts/src/crew-cubed-hq-seasons.ts`, `HQ_SEASONS`, by the date where the customer is, both ends included): winter holidays, December 1 to 30 (a Santa hat); New Year, December 31 to January 6, when Rerun's holiday season ends (a gold and black party hat); St Patrick's, March 10 to 17 (a green top hat with a shamrock). More are added as their dates come near.
- **The switch** is Rerun's holiday theme switch, shared and renamed **Seasonal themes**. It is on unless switched off, stored as `rerun.holiday-theme` = `off`, and the same switch also turns Rerun's own snow and Santa dress on or off. Phone: Preferences, a switch (`apps/mobile/src/components/settings/PreferencesSheet.tsx`, shown during Rerun's holiday season or any Crew HQ season; renamed in `src/config/crew-cubed-messages.ts`, every language). Desktop: the web app's Display settings, renamed by the hosted page script (`building-text.ts`, English, in Title Case as the desktop's labels are: Seasonal Themes; its hint reads "Hats and snow on the days of each season"). The main process reads the web app's stored choice, only while the main window is on the web app's own pages, each time it sends Crew HQ the window status (`main/crew-blocks/register.ts`, `WindowStatus.seasonalThemes`) and sends it again when it changed; until a first read it is null and no hat is worn, so a customer who switched it off never sees one. A switch flipped while Crew HQ stays on screen beside the chat shows at the next window change (focus, show, a view change).
- **The art**: three painted hats (Higgsfield, 6 credits with background removal, Jason's go up to about 20), 160 px webp files in `HQ/art/seasons/` (desktop) and `apps/mobile/src/components/hq/art/seasons/` (phone, the same files). `hqHatBox` places a hat on the body's box from `cube-bodies.json`, with a width, a sink, a tilt and the art's aspect per hat (`HQ_SEASON_HATS`); a hat moves with the torso, so it bobs, tilts and walks with the character. An uploaded photo wears it on its frame; extras (courier, delivery person) do not wear one.
- **Captures**: desktop `?season=winter` (or `new-year`, `st-patricks`, `none`), as `?hour=` in any build (Crew HQ's address is not one a customer types); phone the dev `/crew-hq-demo` route's `season`, development builds only, reset when the demo closes.
- **Limit**: on the desktop, Rerun's web app shows the switch only in its own holiday season (December 1 to January 6). Outside it, a choice made earlier still holds, but the desktop switch cannot be changed until Rerun's web shows it or Crew Cubed adds its own (open for Jason before March 10).

### Sky and time

`sky` gives one of the four phases for a given time and the time of the next change. The stage sets one timer for the next change and clears it when hidden. The change is a short cross-fade. At night, rooms where someone is working are drawn bright and the others dim. The time can be overridden for tests and captures: a `?hour=` parameter on the desktop page, beside the existing `?theme=`; a development-only value on the phone.

### The list stays

This is the desktop's list panel. The phone has none (answer 16): Home's Conversation view is its list. The grouping rules stay shared in `packages/contracts/src/crew-cubed-hq-list.ts` (`hqNeedsYou`, `hqFilterList`), and the phone still uses its Dept. words (`apps/mobile/src/components/hq/list.ts`). `CampusList.tsx` is not 3D and is kept, with every feature it has today: search, the New Dept. button, the "Needs you" section, the pending count, Dept. actions, the spoken hand-off line, keyboard movement, and the show/hide toggle when the view is not beside the chat.

What changes is its grouping, because today's groups come from the 3D seat layout that step 4 deletes. The groups are computed by the model (`hqListGroups`, in the floors file): Chief's Office, Executive Suite, then one group per Dept. in building order, then "No Dept." for Crew Members whose Dept. is not in the input. There are no floor sub-headings. A Crew Member's Dept. word (in its row, its card and its character's label) is its Dept.'s name, which for Chief's own Dept. is "Chief's Office" (answer 3), Executive Suite members included. The types the list reads (`ListAgent`, `ListBuilding`) move to `HQ/list.ts`; `ListFloor` goes.

The building adds a **"N need you" chip**, fixed at the top of the view on both apps. N is the number of Crew Members in the input whose status is `waiting`, drawn or not, computed by the model. Tapping it scrolls to the next raised hand in the building; when the next one is a Crew Member who is not drawn, the tap opens its chat instead.

On the phone, a Crew Member who is not drawn or is far off screen is found in the Crew HQ list or in Home's Conversation view.

### Accessibility

- **Desktop.** Each floor and each Dept. is a labelled group with a heading and counts ("Sales Dept., 4 Crew Members, 1 needs you"). Each character is a button labelled "name, Dept., status", in its Dept.'s group in creation order; the label and its place in that order do not change during a scene, so focus stays put when a character walks away. Screen-reader users move by group and heading; keyboard users who want to reach one Crew Member quickly use the list, which keeps its search and arrow-key movement (arrow-key movement inside the building is deferred). Bubbles, props and extras are hidden from screen readers. Hand-offs are spoken by the list's existing polite line. Statuses carry an icon and a word, not colour alone.
- **Phone.** Characters carry an accessibility label and the button role, with targets of at least 44 points; Dept. signs are headers; the chip is a button. Hand-offs are not spoken on the phone. The list's rows are buttons with the same label as the characters, its headings are headers.
- **Reduced motion.** No animation runs: no scenes, no badge pulse, no cross-fade, no walk-in. Hand-offs show the still folder.

### Desktop stage

The existing Crew Campus view, its window handling and its data flow stay (`apps/desktop-app/src/main/crew-blocks/*`). The renderer's 3D parts (`CampusCanvas.tsx`, `campus/`, the vendored three.js) are replaced by a component tree under `apps/desktop-app/src/renderer/src/crew-blocks/hq/`.

- The building is ordinary DOM: room backgrounds from the set's SVG files, and one overlay layer holding every character in building coordinates, so a walk or an elevator ride never changes a character's parent.
- The driver plays steps with the Web Animations API on `transform` and `opacity` only. No `requestAnimationFrame` loop; no CSS animation that repeats forever.
- Clicking a character opens its chat, beside the chat or, over it, in the main window (no card since answer 15). Clicking a Dept. sign opens today's Dept. card. The Chief's Office and Executive Suite signs open the card of Chief's Dept.
- A debug object `window.crewHqDebug` (`movers`, `effects`, `skipped`, `paused`, `timer`, `reducedMotion`, `animations`, `playing`, and `play(sceneId)`, which starts one scene now for captures) replaces `crewCampusDebug`. `?hqdemo=full` holds the cap full and `?hqdemo=off` keeps everyone at their desk, both for the measure script.

### Phone stage

A new screen under `apps/mobile/src/components/hq/`, chosen by a two-segment switch at the top of Home (Conversation, Crew HQ; the existing `SegmentedControl`), remembered per device and workspace in `Paths.document/home-view/<workspaceId>.json`, the pattern the pinned faces use. A new install starts in Conversation. In the wide-window sidebar layout there is no switch.

It is built from React Native views, `expo-image` for pictures (room art is WebP, see below), `react-native-svg` for the sky and decor, `react-native-worklets` with Reanimated, and Reanimated for steps; limbs are plain animated views. All are already in the app, so no native module is added and the build fingerprint should not change; the compare is run before every over-the-air update.

- One scroll area that moves in both directions over the same plane as the desktop, with the same overlay for characters.
- Motion is allowed only when the app is active, Home is not covered, the Crew HQ segment is selected, and reduced motion is off.
- Tapping a character opens the existing chat route. One route file is added, on purpose: `src/app/crew-hq-demo.tsx`, development builds only (a release build redirects it to Home), so the screen can be seen on fixture data without signing in.
- Rerun files touched: `HomeScreen.tsx`, already hooked, gains a few marked lines (an import, the remembered choice, the switch, and the choice of body). Texts go in `apps/mobile/src/config/crew-cubed-messages.ts`, whose type requires all 17 languages: the English text is used for the other 16 until step 7. They never go in `apps/mobile/crew-cubed/locales/`, which holds the native permission prompts and would change the fingerprint.

**As built (steps 5-7), 2026-12-15.** Where this differs from the step tables below, this wins.

- Art: no generated SVG module. `scripts/crew-hq-art.mjs` copies the desktop's 37 WebP pictures (about 430 KB) and `cube-bodies.json` into `apps/mobile/src/components/hq/art/`, each picture as `<name>@2x.webp`; `--check` fails on a stale copy (replaces `art.test.ts`: the phone's Jest has no Node types). Code requires `<name>.webp`; Metro picks the `@2x` file, and one marked fallback in `apps/mobile/jest.resolver.js` does the same in Jest. The art sits under `src/`, not `assets/`, which the sync script counts as native.
- Room walls tile as the desktop's `background-size: auto 100%` with `repeat-x`: stretched copies side by side, not `resizeMode="repeat"`, which tiles at the picture's own height.
- The stage (`Stage.ts`) is the desktop's engine with the phone driver (`driver.ts`, Reanimated, every animation finite), `HQ_CAP.phone` (6), and the handoff tracker fed from the board's latest conversations (`handoffFeed.ts`). New hires walk in as on the desktop (answer 8 brought them into the phone's first version).
- Dept. actions (`deptActions.ts`): an action sheet on a Dept. sign; New and Rename ask for a name, Delete confirms; each puts an exact instruction for the Chief of Staff in his chat (`setPendingAsk`, his last conversation) so his `create_boxes`, `rename_box` or `delete_box` makes the change. Without a Chief of Staff the same actions call the Crew Cubed service (`useDeptService.ts`, admins only; a refusal shows the service's words, a change reloads the board); only without the service a sign tap shows one note instead of the sheet: change Depts. in the Crew Cubed desktop app (answer 17). Chief's own Dept. reads "Chief's Office" in its sign, its action sheet and Home's by-Dept. sections (`hqDeptWords`, `withChiefsOffice` in `list.ts`); the instruction to the Chief of Staff keeps the hub's name and id.
- Strings: `mobileHq` in `crew-cubed-messages.ts`, one English object used by all 17 locales (step 7: English first).
- Not built: the fingerprint compare (needs EAS); the phone's own photo-check against the desktop at every scroll position (only the first screen was captured in a simulator).

### Words

"Crew Campus" becomes "Crew HQ" in every text a person reads: the view switch, the menu item, the page title, the strings and the docs. Code names, folder names (`crew-blocks`, `crew-campus-test`), test configs, CSS class names, log tags, CI labels and script flags keep their old names. Step 4 ends with a search for "Crew Campus" that may return only an explicit allow-list of such names.

### Cost: what is promised and how it is checked

| Promise | Check |
| --- | --- |
| Nothing runs when hidden | Desktop e2e, one case each: Conversation view selected, window minimised (in Electron a minimised window is also the page not visible); expect `crewHqDebug.paused`, no running animation and no stage timer. Phone: tests of the motion rule for background, covered, segment and reduced motion. |
| A handful move at a time | Model tests of the cap (10, 5 on battery, 6 on the phone), pre-emption and walk-backs. Desktop e2e with 200 Crew Members, 100 idle: `crewHqDebug.movers` never above the cap except during a walk-back. |
| Still when nothing is playing | Desktop e2e: between scenes no animation is running. |
| Only `transform` and `opacity` | Desktop e2e reads the properties of every running animation. Phone: `driver.test.tsx` plays 90 seconds of a 60-member building and records every animated style's keys: only `transform` and `opacity` (the hand-held prop moved by `top` until 2026-12-15). |
| Reduced motion | Desktop e2e with reduced motion emulated: zero animations. Phone: `driver.test.tsx` with reduced motion on: the director runs, the driver never moves, poses or places anyone. |
| Play, cancel, snap | Tests of the shared player with a fake driver. |
| New art under 450 KB (Goal 10) | `hq-art.test.ts` sums the desktop art folder (444,933 B on 2026-12-15). `node scripts/crew-hq-art.mjs --check` fails when the phone's copy is stale. |
| Less energy and memory than 3D | A script samples Electron's per-process CPU and memory for five minutes on a fixed 30-member fixture: 3D (in step 1, before anything is deleted), Crew HQ idle, Crew HQ held at full cap by a debug parameter. Pass: idle renderer CPU under 1% averaged over 60 seconds, and full-cap CPU and memory both below the 3D numbers. If not, work stops before step 4 and the numbers go to Jason. Activity Monitor's Energy Impact is read alongside. |
| Smaller on disk | The packaged renderer's size before and after (three.js out, art in), in the same numbers file. |
| Phone | Not measured unless a device build is possible on this Mac; the pull request says so. Smoothness is judged by Jason on his phone. |

### Order of work (stacked pull requests)

0. **Trials** (throwaway, not merged).
1. **Baseline and model.**
2. **Desktop building, still.** Day and night captures go to Jason.
3. **Desktop life**, first-cut scenes. A recording goes to Jason. **3b. Remaining scenes**, with their poses, props and the new-hire walk-in; it follows Jason's reaction and does not block steps 4 to 6.
4. **3D removed**, "Crew Campus" renamed.
5. **Phone building, still**, and the Home switch. Captures to Jason.
6. **Phone life.**
7. **Phone languages and docs.**

Steps 2 to 4 are released together: no desktop release is cut between them. Every step, 0 and 7 included, ends with its "Done when" and an EGM drift check of this document against the code.

## Risks & Mitigations

- **Taste.** "Funny" is judged by eye. The library comes in two cuts, so the first recording costs eight scenes and the statuses with their fifteen poses and eight props, not the whole library.
- **Art workload.** One set and 27 poses is the largest piece of new drawing in the project so far. Poses are limb positions, not new pictures per cube.
- **Uploaded pictures as bodies** may look odd with limbs; checked in step 2.
- **Status lag.** Usually under a second on the desktop (the dock's mood); up to about a minute when only the roster read carries the change, and on the phone as long as the board takes to reload.
- **Wide planes.** A Dept. of 100 makes a very wide floor. Accepted: on the desktop the chip and the list find anyone, on the phone the chip, the Crew HQ list and Home's Conversation view; the limit is 500 Crew Members.
- **Hand-offs on the phone are lossy** (latest conversation only).
- **Fingerprint.** If the phone screen changes the build fingerprint, it waits for the next store build.
- **A sharing change can look like hiring.** Limited by the three-ids rule; a wrong walk-in is harmless.
- **Security.** No new request and no new surface. Pictures are drawn as images; SVG art is Crew Cubed's own files, never customer content.
- **The name "Crew HQ" appears twice** (the view, and Chief's Dept. in lists) until the owner confirms the proposed "Executive Suite" wording.

## Alternatives Considered

- **Keep the 3D town and tune it.** Rejected: the cost is in drawing in 3D at all (brief, "Why").
- **Keep 3D behind a hidden switch.** In the brief; withdrawn by the owner (notes, "Changed by Jason"). It would keep three.js in every install and a second view to maintain.
- **The 3D town on the phone in a web view.** Rejected: the same cost on a smaller battery (brief, "Why").
- **Status only, no characters.** The first form of this idea. Cheaper, but it does not show a team at work, which is half of the problem; the owner asked for life (notes, third round).
- **Everyone moving all the time.** Rejected: a view that never rests; the owner agreed to a handful at a time (notes, third round).
- **Sprite sheets.** Megabytes of pictures against a 450 KB limit, and uploaded pictures would have no frames.
- **A Lottie or Rive player.** Needs a native module on the phone, so no over-the-air shipping, and each cube's face would need swapping into every animation.
- **A canvas drawn every frame.** Rejected by the brief. DOM elements moved by the browser's animation engine need no script between scenes.
- **Separate logic in each app.** Rejected: the two would drift.
- **Each floor scrolling sideways on its own.** In the first draft. Rejected in review: there would be no single elevator shaft, and a character could not walk between rows.
- **Deleting the list.** In the first draft. Rejected in review: it holds search, New Dept. and the Needs-you section.
- **Free walking with path-finding.** Needless in a side view with floors and an elevator.
- **A "finished task" burst**, and **text in bubbles.** The data cannot support either.

## Detailed Implementation

Paths are from the repository root; `D/` stands for `apps/desktop-app/` and `HQ/` for `apps/desktop-app/src/renderer/src/crew-blocks/hq/`. Each row is marked Create, Modify, Move or Delete. Contracts must be built (`pnpm --filter @rerun/contracts build`, reading its exit code) before any app check, since both apps read its built output. The phone checks are `pnpm --filter rerun-mobile ts-check` and `pnpm --filter rerun-mobile test` (jest). "The fingerprint compare" means the two commands in the glossary, run in `apps/mobile`, each reporting no difference.

### 0. Trials (throwaway branch, not merged)

| File | Change | Why |
| --- | --- | --- |
| A scratch page in `D/` | Create. 200 rigs in one overlay, 6 walking, one riding the elevator between floors. Pass: renderer CPU under 1% at rest over 60 s; walking looks smooth to Jason. | Proves the rig and the overlay before the model fixes them. |
| A scratch screen in `apps/mobile/` | Create. The same, with room art from `react-native-svg`, sent as an over-the-air update Jason's phone can receive (which update channel that is, is settled at the start of this step; see "Not decided here"). Pass: scrolling in both directions and walking judged smooth by Jason on his phone; motion stops in the background. | Proves the phone approach and over-the-air shipping. |

Done when: the desktop scratch page's CPU number is written down and under 1% at rest; the fingerprint compare reports no difference for both platforms with the scratch screen in; Jason has said the walking looks right on the desktop and on his phone; the scratch update is rolled back. Nothing is merged.

**Done 2026-12-14 (desktop).** The desktop trial is measured: 0.02% renderer CPU at rest, 1.6% with 10 moving (`docs/crew-cubed/crew-hq-numbers.md`, "Step 0"); Jason chose style B (answer 13). The phone scratch screen was not built and no update was sent (answer 14), so the fingerprint compare moves to step 5.

### 1. Baseline and model

| File | Change | Why |
| --- | --- | --- |
| `D/e2e/crew-hub-fixture.mjs` | Create. The fake hub now private to `D/e2e/crew-blocks.mjs`, as a module (`startFakeHub`, `LOADS`, `overviewRow`): the e2e's loads A (45), B (500) and the organization workspace, plus `crew30`, `crew200` and `crew500`. The workspaces route names the workspace "Acme". | One fixture for the e2e and the measurement. |
| `D/e2e/crew-blocks.mjs` | Modify. Imports the fixture. | Same. |
| `D/scripts/crew-hq-measure.mjs` | Create. Launches the built app through Playwright on the 30-member fixture, samples `app.getAppMetrics()` every 5 s for 5 min, prints average and peak CPU and memory per process and the packaged renderer size. Argument `--view 3d` in this step only: step 2 unmounts the 3D canvas, so the mode is removed there. `hq-idle` and `hq-full` come in step 3. The window is 1280 px with the view beside the chat, kept in front (the 3D town draws less behind another window); the script prints how many samples were in front and on battery. | Goal 5: 3D numbers before deletion. |
| `docs/crew-cubed/crew-hq-numbers.md` | Create. The numbers with date, machine and method. | The owner asked for them. |
| `packages/contracts/src/crew-cubed-hq-input.ts` | Create. `HqInput` (the flag is `chiefOfStaff: { status } \| null`), `HqStatus`, `HQ_STATUSES`, `HQ_CHIEF_OF_STAFF_ID` (`'chief-of-staff'`), the status rule (moved `lookOf` as `hqStatusOf`, `chiefLookOf` as `hqChiefOfStaffStatusOf`), `hqChief` (the one rule for who Chief is, from the flag and `chiefIdOf`), `hqChiefDept`, and the moved `isCrewHqBox` and `boxOrder` as `hqIsCrewHqDept` and `hqDeptOrder`. | One shape; shared rules. |
| `packages/contracts/src/crew-cubed-hq-floors.ts` | Create. `hqFloors(input, map?)`: the plane of floors, rooms and desks (spots in plane coordinates, the elevator stop per floor, the undrawn Crew Members); `hqNeedYou`; `hqListGroups` for the desktop list (Depts. in creation order, empty ones included). | The building. Named "floors" because `crew-cubed-building.ts` already holds the word rule. |
| `packages/contracts/src/crew-cubed-hq-set.ts` | Create. The map type, room kinds, core and activity spots, `hqRoomWidth`, the `corporate` map and `hqSetMap(id)`. The test-only second map lives in its test, not in shipped code. | Art and map apart. |
| `packages/contracts/src/crew-cubed-hq-poses.ts` | Create. The first-cut pose names and limb positions, with head-down and asleep for error and off (answer 1); the first-cut prop names; `hqPoseFor(status)` (pose, badge icon, still drawing, lamp, screen, greyed). | One rig definition. |
| `packages/contracts/src/crew-cubed-hq-sky.ts` | Create. Phase and next change. | Sky. |
| `packages/contracts/src/crew-cubed-hash.ts`, `crew-cubed-hash.test.ts` | Create: `hashText`, the FNV-1a hash of `crew-cubed-cube-props.ts`. `cubesForNames` and `toolsSaying` keep their inline copies, because the desktop page scripts carry their source (`template-cards-script.ts` uses `.toString()`); the test pins the two together. | The seeded choice for the director, without breaking the page scripts. |
| `packages/contracts/src/crew-cubed-hq.ts` | Create. Re-exports the files above except the hash; every exported name starts with `Hq`, `hq` or `HQ_`. | One export line; no clash with `AgentStatus` or `input.js`. |
| `packages/contracts/src/crew-cubed-hq-*.test.ts` | Create. One per file: the building cases listed under "The building"; Chief with and without a Chief of Staff, and Chief's Dept. cases; the status table, an unknown word included; the list groups; the need-you count; the second set; sky boundaries. | The rules live here. |
| `packages/contracts/src/index.ts` (Rerun file, already hooked) | Modify. One marked line exporting `./crew-cubed-hq.js`, its comment ending "Crew HQ". | The apps import through the package. |
| `D/src/shared/crew-blocks/looks.ts` | Modify. Re-exports the moved rule under its old names; `D/crew-campus-test/looks.test.ts` is unchanged and now tests the re-export. | Moved, unchanged. |
| `D/src/shared/crew-blocks/types.ts` | Modify. `Snapshot` gains `workspaceName: string \| null`; `StatusLook`, `STATUS_LOOKS` and `CHIEF_ID` come from the model. | The roof sign; no copy. |
| `D/src/main/crew-blocks/register.ts`, `data.ts` | Modify. `workspaceNameOf(workspaces, id)` keeps the name from the workspaces read; `snapshotFrom` takes it as its second argument; empty snapshots carry null. | Same. |
| `D/crew-campus-test/data.test.ts`, `campus-scene.test.ts`, `campus-view.test.ts` | Modify. Fixtures gain the new field; `data.test.ts` gains a `workspaceNameOf` case. | Typecheck. |
| `D/src/shared/crew-blocks/campus.ts` | Modify. Imports `isCrewHqBox` and `boxOrder` from contracts (as `hqIsCrewHqDept`, `hqDeptOrder`) until step 4. | No copy. |
| `.github/workflows/crew-cubed-campus-canary.yml` | Modify. One line running the model and hash tests after the contracts build. | No CI job runs contracts tests today. |
| `scripts/crew-cubed-sync.mjs` | Modify. `D/scripts/crew-hq-measure.mjs` and `D/e2e/crew-hub-fixture.mjs` join the desktop-view paths. The contracts files are not added: the phone depends on them. | The follow job reads these paths to tell desktop-only files from shared ones. |
| `docs/crew-cubed/crew-hq.md` | Modify. First committed here. | Drift checks run against it. |
| `docs/crew-cubed/two-views.md` | Modify. A status line at the top listing what this document supersedes. | One owner per topic. |
| `docs/crew-cubed/patch-surface.md` | Modify. The new export line; the file count is unchanged. | The record of hooks. |

Done when: `pnpm --filter @rerun/contracts build`; `cd packages/contracts && ../../apps/desktop-app/node_modules/.bin/vitest run src/crew-cubed-hq src/crew-cubed-hash`; `pnpm --filter rerun-desktop ts-check`; `pnpm --filter rerun-desktop test`; `pnpm --filter rerun-desktop exec tsc --noEmit -p tsconfig.crew-campus-test.json`; `pnpm --filter rerun-desktop exec vitest run -c vitest.crew-campus.config.ts`; `node scripts/crew-cubed-sync.mjs --check`; the 3D numbers are in the numbers file.

### 2. Desktop building, still

| File | Change | Why |
| --- | --- | --- |
| `HQ/art/corporate/*.svg`, `HQ/art.ts` | Superseded: the art shipped as WebP (see the phone as-built notes); kept as planned. Create. One file per room kind (dept and executive as one desk-column wall tile, breakroom, lobby, and the eight Chief's Office rooms), `desk.svg`, `door.svg`, `elevator.svg`, `sky.svg`, `stars.svg`, `city.svg`; the status layers are their own files drawn over a desk (`lamp-on.svg`, `screen-lit.svg`). Each spot is an anchor `id="spot-<kind>-<index>"`. `art.ts` maps room kinds and layers to the URLs the bundler gives. | The set's art, single source. |
| `HQ/Building.tsx`, `Floor.tsx`, `Room.tsx`, `Sky.tsx`, `Overlay.tsx`, `NeedYouChip.tsx` | Create. Draw the plane, the overlay of characters and the chip. A Dept. sign in `Room.tsx` is a button that opens `BuildingCard`. | The building. |
| `HQ/Character.tsx`, `HQ/rig.css` | Create. The rig, status marks and icons; a button with the label "{name}, {dept}, {status}" using the existing `look` words; click calls `openAgent` (no `AgentCard` since answer 15). | Characters, taps, accessibility. |
| `HQ/adapt.ts` | Create. `Snapshot` to `HqInput`: healthy from `note`, the `chiefOfStaff: { status } | null` field from `Snapshot.chief` when its id is `CHIEF_ID`, drawn as the cube Chief. Also each character's face: a shipped cube drawn whole from its body art, an upload in a rounded frame, or a plain box in the look colour when there is no picture. | The adapter. |
| `D/scripts/crew-hq-cube-bodies.mjs`, `HQ/cube-bodies.json` | Create. The script measures every shipped cube picture and `chief.png` (sharp): the body box as insets and the cube's colour, read from the legs first. It writes the JSON; `--check` fails when the JSON is stale. Joins the desktop-view paths of `scripts/crew-cubed-sync.mjs`. | Per-cube boxes and colours are data from a script, never typed by hand. |
| `D/src/shared/crew-blocks/types.ts`, `D/src/main/crew-blocks/register.ts`, `data.ts`, `D/src/main/crew-cubed/cubes.ts` | Modify. `SnapshotAgent.cube`: the index in `CUBE_NAMES` of the cube picture it wears (`cubeIndexFor` for the fallback cube, `pickedCubeIndex` for a picked one), else null. | The renderer cannot tell which cube a picture is. |
| `packages/contracts/src/crew-cubed-hq-set.ts` | Modify. The corporate back row sits 44 units up instead of 34, so a back-row character shows above the front-row one. | Seen in the step 2 captures. |
| `HQ/list.ts` | Create by Move: `ListAgent`, `ListBuilding` and `needsYou` from `campus/model.ts`. `ListBuilding` loses its floors and holds its Crew Members directly; `ListFloor` goes. `hqListFrom(snapshot, strings)` builds them from the model's `hqListGroups`. | The list and the cards keep their types; the grouping no longer comes from the 3D layout. |
| `D/src/renderer/src/crew-blocks/campus/model.ts`, `D/crew-campus-test/campus-view.test.ts` | Modify. Imports the three names from `HQ/list.ts` and drops its own list building, until step 4 deletes it; the test keeps its 3D cases and loses its list cases, which move to `hq-list.test.ts`. | It must typecheck while the 3D code still exists. |
| `HQ/clock.ts` | Create. `?hour=`, else the real time. | Repeatable captures. |
| `HQ/hq.css` | Create. Layout, scrolling, light and dark. | Styling. |
| `D/src/renderer/src/crew-blocks/main.tsx` | Modify. Mounts `Building` in place of `CampusCanvas`; the cards and the list read `HQ/list.ts` instead of `campusView`; the 3D hint paragraph, the no-3D state and `crewCampusDebug` go; `CampusList.tsx` renders groups without floor sub-headings. Reuses its existing reduced-motion and dark hooks. | The swap. |
| `D/src/renderer/src/crew-blocks/AgentCard.tsx`, `CampusList.tsx` | Modify. Types from `HQ/list.ts`. | Same. |
| `D/src/shared/crew-blocks/strings.ts` | Modify. Adds `chiefsOffice`, `executiveSuite`, `noDept`, `needYouChip` (and its singular `needYouChipOne`), `characterLabel`, and the counts and floor names of the groups (`crewCount`, `crewCountOne`, `hqFloor`, `lobby`). The "Crew Campus" strings and the keys only the 3D code reads stay until step 4. English only, as the file is today. | Words through the strings file. |
| `D/tsconfig.crew-campus-test.json` | Modify. Adds `src/renderer/src/crew-blocks/hq/**/*`. | The new tests typecheck. |
| `D/crew-campus-test/hq-art.test.ts`, `hq-adapt.test.ts`, `hq-list.test.ts` | Create. Art size and anchor ids; adapter cases; the list groups, "No Dept." included. | The promises. |
| `D/scripts/crew-hq-measure.mjs` | Modify. The `3d` mode goes; `hq-still` measures the still building (everyone at their desk), whose numbers go in the numbers file. | The canvas is no longer mounted. |
| `D/e2e/crew-blocks.mjs` | Modify. The canvas, GPU-memory and no-GPU checks go; new checks find the building, a character button and its label, the chip, a Dept. sign opening its card; day and night captures. The list checks stay. | The e2e fails from this step otherwise. |

Done when: the step 1 commands, plus `pnpm --filter rerun-desktop build` then `node apps/desktop-app/e2e/crew-blocks.mjs` and `node apps/desktop-app/e2e/crew-cubed-local-shell.mjs`; Jason has the captures.

### 3. Desktop life

| File | Change | Why |
| --- | --- | --- |
| `packages/contracts/src/crew-cubed-hq-scenes.ts` | Create. The seven first-cut scenes as data. | Scenes change here only. |
| `packages/contracts/src/crew-cubed-hq-director.ts` | Create. `hqStep(state, input)` returning state, plan, effects and wait. | The behaviour. |
| `packages/contracts/src/crew-cubed-hq-events.ts` | Create. `HandoffTracker` and the `Handoff` type moved here unchanged, as `HqHandoffTracker` and `HqHandoff`. | Same hand-off rule on both apps. |
| `packages/contracts/src/crew-cubed-hq-player.ts` | Create. Plays, cancels and snaps a plan through an injected driver. | Tested once for both apps. |
| `packages/contracts/src/crew-cubed-hq-*.test.ts` | Create, for the four files above: cap 10, 5 and 6; events first; walk-backs; the elevator busy; Chief's desk time; guests; on-screen legs; the pulse limit of 6; reduced motion returns no plan and no effect; not healthy cancels, a repeated healthy push does not; same seed gives the same plan; player with a fake driver. | The rules live here. |
| `packages/contracts/src/crew-cubed-hq.ts` | Modify. Re-exports the four files. | One export line. |
| `D/src/main/crew-blocks/handoffs.ts`, `D/src/shared/crew-blocks/types.ts`, `D/crew-campus-test/handoffs.test.ts` | Modify. `handoffs.ts` keeps `readOverview` and re-exports `HandoffTracker`; `types.ts` re-exports `Handoff`; the tracker cases stay as a desktop test of the re-export. `register.ts` keeps importing from `handoffs.ts` and keeps the one desktop tracker instance in the main process, whose output the stage receives. | Moved, unchanged. |
| `HQ/Stage.tsx` | Create, mounted by `Building.tsx` inside the overlay. Holds director state; receives hand-offs on the existing channel and passes them as the `handoffs` input; calls `hqStep` on its timer, on step end, on each roster and when hand-offs arrive; plays the returned plan and effects; applies "Hidden" from the `WindowStatus` push, the view state and page visibility. | The only place with the director's timer (the sky keeps its own, the driver times each step). |
| `HQ/driver.ts` | Create. The Web Animations driver for the shared player: `transform` and `opacity` only, commit then cancel at the end of each step. | The only place that animates. |
| `HQ/visible.ts` | Create. The part of the plane on screen, read from the scroll position; the stage asks the director again on `scrollend`. | The on-screen rule. |
| `HQ/Props.tsx` | Create. Hand props, bubbles, extras, the still folder. | Scenes need them. |
| `HQ/debug.ts` | Create. `window.crewHqDebug`, `?hqdemo=full`, which holds the cap full for the measurement, and `?hqdemo=off`, the still building. | The e2e and the script read it. |
| `D/src/renderer/src/crew-blocks/main.tsx`, `D/src/preload/crew-blocks.ts`, `D/src/main/crew-blocks/ipc.ts` | Modify. Passes hand-offs, the window state (behind, battery) and hidden to `Building`, which mounts `Stage`; the page asks the window state once when it loads (`windowStatus()`), since it was only pushed on a change and a reloaded page on battery power would have used the desktop cap. | Wiring. |
| `D/e2e/crew-blocks.mjs` | Modify. The checks of the table "Cost: what is promised and how it is checked". | The promises are tests. |
| `D/scripts/crew-hq-measure.mjs`, `docs/crew-cubed/crew-hq-numbers.md` | Modify. `hq-idle` and `hq-full` modes; their numbers. | Before and after. |
| 3b: `packages/contracts/src/crew-cubed-hq-script.ts` (new: the scene language), `crew-cubed-hq-life.ts` (new: the second cut), `crew-cubed-hq-scenes.ts` (planner: outcomes, flights, desk items, jolts, bystanders), `crew-cubed-hq-director.ts` (solo scenes, extras one each, bystanders, new hires), `crew-cubed-hq-player.ts`, `crew-cubed-hq-poses.ts`, `crew-cubed-hq-emoji.ts`, `crew-cubed-hq-events.ts` (`hqNewHires`), their tests; `HQ/Props.tsx`, `HQ/Stage.tsx`, `HQ/driver.ts`, `HQ/Overlay.tsx`, `HQ/art.ts`, `HQ/adapt.ts` (the 128 px tile), `HQ/Building.tsx`, the art | The second-cut scenes with their poses, props, extras and desk items; `hqNewHires(previous, ids, now)` with its five rules and tests, called by the stage on each good read. | The rest of the library. |

Done when: the step 2 commands; the numbers pass or have gone to Jason; Jason has the recording. 3b is done when the same commands pass and Jason has a second recording; it may merge after step 4, 5 or 6.

### 4. 3D removed, renamed

| File | Change | Why |
| --- | --- | --- |
| `D/src/renderer/src/crew-blocks/CampusCanvas.tsx`, `campus/build.ts`, `campus/life.ts`, `campus/lifeView.ts`, `campus/atlas.ts`, `campus/model.ts` | Delete. | The 3D view. |
| `D/src/renderer/src/crew-blocks/vendor/LICENSE-three`, `OrbitControls.d.ts`, `OrbitControls.js`, `three.module.min.d.ts`, `three.module.min.js` | Delete. | three.js. |
| `D/src/renderer/src/crew-blocks/main.tsx` | Modify. Any import of the files above that is left goes. | It must typecheck after the deletion. |
| `D/src/renderer/src/crew-blocks/campus.css` | Modify. 3D rules go; card, list and button rules stay. | The cards and list still use it. |
| `D/src/shared/crew-blocks/scene.ts`, `routes.ts`, `themes.ts`, `campus.ts`, `hires.ts` | Delete. | 3D layout, routes, colours and the unused Core Crew floor rule. |
| `D/src/shared/crew-blocks/motion.ts` | Delete, after the `WindowState` type (the type of `WindowStatus.state`) moves to `types.ts`. | The 3D frame-rate logic. |
| `D/src/shared/crew-blocks/types.ts`, `D/src/main/crew-blocks/register.ts`, `data.ts` | Modify. Drop `pictureTile`. `pictures.ts` is unchanged: its `tile128` still serves the local shell's pages. | Only the 3D atlas read it. |
| `D/crew-campus-test/vendor.test.ts`, `campus-scene.test.ts`, `campus-view.test.ts`, `campus.test.ts`, `scene.test.ts`, `routes.test.ts`, `life.test.ts`, `motion.test.ts`, `themes.test.ts` | Delete. | Tests of deleted code. |
| `D/tsconfig.crew-campus-test.json` | Modify. Drop the `campus/**/*` and vendor typings lines. | Follows the deletion. |
| `D/src/shared/crew-blocks/strings.ts` | Modify. The texts that say "Crew Campus" or "town" say "Crew HQ". Deleted, because only the 3D code or the old list grouping read them: `noWebgl`, `hint`, `topFloor`, `floor`, `coreCrew`, `notSeated`, `more`, `waitingMore`. `coreCrewEyebrow` and every other key stay only if a search finds a reader. | The name; nothing left without a reader. |
| `D/src/renderer/crew-blocks.html` | Modify. The page title. | The name. |
| The menu item and switch label (their strings, as found by the search) | Modify. "Crew HQ". | The name. |
| `D/e2e/crew-cubed-local-shell.mjs` | Modify. The switch label and its assertion. | It fails on the rename otherwise. |
| Comments naming "Crew Campus" across `D/src`, `D/crew-campus-test`, `D/test` | Modify. Reworded, or on the allow-list. | No stale name to mislead. |
| `scripts/crew-cubed-sync.mjs`, `.github/workflows/crew-cubed-campus-canary.yml`, `crew-cubed-follow-rerun.yml`, `docs/crew-cubed/sync.md` | Modify. Wording a person reads; flags, labels, the issue title used as a search key and paths keep their names. | The follow job and its open issue must keep working. |
| `docs/crew-cubed/desktop-app.md`, `two-views.md`, `local-shell-pages.md`, `face-menu.md`, `cube-portraits.md`, `crew-dept-words.md`, `building-languages.md`, `building-rename.md`, `patch-surface.md` | Modify. The view's name; the WebView phone plan struck from `two-views.md`. | Docs follow the code. |

Done when: the step 3 commands; `rg -n "Crew Campus" apps packages scripts .github docs/crew-cubed/sync.md docs/crew-cubed` returns only the allow-list; `pnpm hygiene:diff`.

**As built (step 4), 2026-12-15.** Where this differs from the table above, this wins.

- Deleted: 26 files, 876,378 bytes of source (the 3D view, `campus/`, `vendor/` with three.js and its
  licence, `shared/crew-blocks/{scene,routes,themes,campus,hires,motion}.ts` and their nine tests). There
  was no three.js package dependency to drop: it was vendored. `WindowState` moved to `types.ts`;
  `HQ_KEY` went (no reader left).
- **Kept, unlike the table:** `pictureTile` stays, because `hq/adapt.ts` reads it for the faces (the
  128 px tile, added in 3b). `coreCrew` stays: `template-cards-script.ts` reads it. The test config names
  (`vitest.crew-campus.config.ts`, `tsconfig.crew-campus-test.json`) keep their names, as code names.
  `packages/contracts` loses nothing: `hqDeptOrder` and `hqIsCrewHqDept`, once read by the deleted
  `shared/crew-blocks/campus.ts`, are still used by the floors.
- The allow-list of "Crew Campus" left after the search: the canary's workflow name, git user and issue
  title, the follow job's commit message and issue title, the `crew-campus` label's description, the
  sync script's commit suffix (all used as names or search keys), their quotes in `docs/crew-cubed/sync.md`,
  and lines that say what the view used to be called (`strings.ts`, `two-views.md`, `desktop-app.md`,
  `patch-surface.md`, this file and `crew-hq-numbers.md`).
- `chief-tv` never started in Jason's 3b recording. Cause: `crewHqDebug.play` kept a forced scene for
  3 s only, and the director had no way to free Chief from an ambient scene, so a forced Chief's scene
  was dropped whenever he was roaming (about three quarters of his idle time); the ambient pick was a
  plain shuffle, so a scene could also miss a whole recording. Fix: a forced Chief's scene ends the
  ambient scene Chief is in (walk back) and starts when he is free; the stage keeps a forced scene 30 s
  (and drops it when the view pauses); the ambient pick plays the least recently played scene first,
  ties shuffled by the seed, so every Chief's scene comes round in turn. Tests in
  `crew-cubed-hq-director.test.ts` (each fails on the old director); checked in the app with the fake
  hub: `chief-tv` forced during `chief-balcony`, `chief-hoop` and `chief-bag` started each time.

### 5. Phone building, still

| File | Change | Why |
| --- | --- | --- |
| `scripts/crew-hq-art.mjs` | Create. Generates the phone's art module from the SVG source. | One art source. |
| `apps/mobile/src/components/hq/art/corporate.ts` | Create (generated, committed). | The phone cannot read the desktop's files at run time. |
| `apps/mobile/src/components/hq/art.test.ts` | Create. Fails when the generated file is stale. | Same. |
| `apps/mobile/src/components/hq/HqScreen.tsx`, `Plane.tsx`, `Room.tsx`, `Character.tsx`, `Sky.tsx`, `NeedYouChip.tsx` | Create. The plane, overlay, characters with labels and roles, the chip. Receives the board as props. | The phone stage. |
| `apps/mobile/src/components/hq/adapt.ts` | Create. Board, `fresh`, machine-away and `me.workspace.name` to `HqInput`; the `chiefOfStaff: { running } | null` field from `useChiefOfStaff()` and his working state from `useForemanLast().running`, both passed in by `HomeScreen.tsx`, which already reads them. Machine away makes the data not healthy; it turns nobody off. | The adapter. |
| `apps/mobile/src/components/hq/clock.ts` | Create. A development-only hour override. | Captures. |
| `apps/mobile/src/components/home/useHomeView.ts` | Create. The remembered choice. | The switch. |
| `apps/mobile/src/components/home/HomeScreen.tsx` (Rerun file, already hooked) | Modify. A few marked lines: import, the choice, the `SegmentedControl`, the body. Not in sidebar mode. | The only Rerun source edit on the phone. |
| `apps/mobile/src/config/crew-cubed-messages.ts`, `crew-cubed-messages.test.ts` | Modify. Keys for Crew HQ, Conversation, Chief's Office, Executive Suite, the chip and the five status words, English in all 17 entries. | Strings through Crew Cubed's own phone strings file. |
| `apps/mobile/src/components/hq/*.test.tsx` | Create. The building from fixtures; a character's label; a tap opens the chat route, and the Chief of Staff's tap opens his chat as Home's row does; the chip opens the chat of an undrawn Crew Member; no file added under `apps/mobile/src/app/`. | Phone tests. |
| `docs/crew-cubed/mobile-app.md`, `patch-surface.md` | Modify. The new screen; the added lines. | Docs follow the code. |

Done when: `pnpm --filter @rerun/contracts build`, `pnpm --filter rerun-mobile ts-check` and `pnpm --filter rerun-mobile test` pass (one jest file, `chat-pages.test.tsx`, already fails on `dev` and is not counted); the fingerprint compare reports no difference for both platforms; Jason has captures from his phone after an over-the-air update to the channels his builds use (iOS `production`, Android `preview`), sent on his go.

### 6. Phone life

| File | Change | Why |
| --- | --- | --- |
| `apps/mobile/src/components/hq/Stage.tsx` | Create. As the desktop's, with its own tracker instance, a cap of 4 always, and no new-hire detection. | The phone's timers. |
| `apps/mobile/src/components/hq/handoffFeed.ts` | Create. Turns each board coworker's `latest` conversation into the rows the tracker reads. | The phone's hand-offs. |
| `apps/mobile/src/components/hq/driver.ts` | Create. The Reanimated driver. | The phone's animator. |
| `apps/mobile/src/components/hq/useMotionAllowed.ts` | Create. App state, Home's `covered` value, the selected segment, Reanimated's reduced-motion value. | "Hidden" on the phone. |
| `apps/mobile/src/components/hq/visible.ts` | Create. Which rooms are on screen, from the scroll position. | The on-screen rule. |
| `apps/mobile/src/components/hq/Props.tsx` | Create. Props, bubbles, extras. | Scenes. |
| `apps/mobile/src/components/hq/useMotionAllowed.test.ts`, `Stage.test.tsx`, `driver.test.ts` | Create. Background, covered, segment, reduced motion; the cap of 4; cancel on hide; only transform and opacity. | The promises. |

Done when: the step 5 commands; the fingerprint compare again; Jason has judged the motion on his phone.

### 7. Phone languages and docs

| File | Change | Why |
| --- | --- | --- |
| `apps/mobile/src/config/crew-cubed-messages.ts` | Modify. The Crew HQ keys in the 16 other languages, translated by hand by the agent doing the step (the translation script costs money and needs the owner's go). The desktop strings file is not touched: it is English-only. | Parity with English on the phone. |
| `docs/crew-cubed/crew-hq.md`, `patch-surface.md` | Modify. Status line and counts as built. | The record. |

Done when: `crew-cubed-messages.test.ts` passes and no Crew HQ key in a non-English entry still equals its English text, except words kept on purpose ("Crew HQ"); `pnpm --filter rerun-mobile ts-check` and `pnpm --filter rerun-mobile test`; the fingerprint compare reports no difference; the update is sent on Jason's go.

### Not decided here

- The exact drawings. Step 2's captures are where the look is approved.
- How step 0's scratch screen reaches Jason's phone. `apps/mobile/eas.json` has the channels `development`, `preview` and `production`; his iOS build listens to `production` and his Android build to `preview`, so a trial sent there reaches every installed build. Settled with Jason at the start of step 0.
- The items under "Assumed, to confirm".

## The Family's Floor And The Stairs (Home Base)

In a home (the mansion set) the top floor belongs to the family, and nobody ever sees them (Jason,
2026-12-28: no family is drawn, and nobody leaves the house). `hqFloors` puts one `family` floor on top, a
full storey as wide as the house, under a roof that carries no name sign (`roofSign` is null in a home): a landing of closed double doors with light behind the
glass. The wall is one picture repeated every `MANSION_DOORS_TILE` (281) px, and each of its four doors is a
`family-door` spot. A scene step `inside(ms)` takes a character through a door: it is out of sight for that
long, then back where it stood.

The home's own scenes (`crew-cubed-hq-home.ts`, `home: true`, never planned in a set without a family
floor): `upstairs-delivery` (in at a door with a message, a package, food, a drink or a folder) and
`butler-upstairs` (the same with a message, a drink, a folder or a phone),
`wrong-door`, `landing-gossip` (two listen at a door), `landing-race` (a slide down the marble), `tv-night`
and `remote-fight` (the living room), `tea-thief` (the tea room), `pillow-fight` (the quarters),
`white-glove` and `butler-tea` (Butler), `duster-duel` (at a desk).

The bottom floor is the basement: where the office set has its lobby, a home has the crew's living room (a
television on the wall, a sofa at the `mail-desk` spot, a popcorn cart), beside the quarters. It has no door
out and no brand sign, so the office scenes that go to the lobby (`mail-run`, `coffee-cart`, `delivery`,
`new-hire`, `handoff-courier`) are never planned in a home (`usesTheLobby` in `crew-cubed-hq-scenes.ts`). The
quarters hold a bed for each Crew Member drawn, Butler too, and a Crew Member switched off is drawn asleep in
their bed, not at their desk (`hqBeds`).

A home has no Chief's Office floor. Butler sits alone in a small office (`chiefs-desk`, 168 px, a writing
desk of his own, not Chief's grand one) at the start of the floor below, beside the rest of his Wing and the breakroom.

A home also has a stairwell beside the elevator (`plane.stairs`, `stairsWidth` 72): every floor under the
family's draws one flight, from its left up to the right of the floor above (`hqStairsPaths`: walnut steps with a
panel under them, a red carpet runner, white balusters, a handrail and a newel post). `hqRoute`
climbs it for a trip one floor up or down and rides the elevator for anything further. The family's floor
has no flight: its landing wall runs on behind the stairwell, in step with the room's own tiles and under the
same tint, so the floor reads as one hall from the elevator. The office set has no stairs.

All twelve of the home's scenes play in no other set (`HQ_HOME_ONLY_SCENES` in `crew-cubed-hq-scenes.ts`, every
scene of `HQ_HOME_SCENES`): in the corporate set their plan is null, so the director skips them. Chief's Office
scenes (the putt, the hoop, the conference and the rest) have no floor in a home and are skipped the same way.

The set is chosen by the lead: `hqSetIdFor` answers `mansion` where Butler leads, `corporate` otherwise. The
phone's development demo shows it with `/crew-hq-demo?set=home`.

## Furniture Of The Mansion (Home Base)

Each named Wing of a home works at its own thing. `hqWingWalls` gives a Wing its wall by its name (fifteen named
walls, `art/mansion/wing-<name>.webp`); a Wing with a made-up name gets one of three plain walls in turn
(parlour, workroom, conservatory), so made-up Wings can share a look. `hqWingStations` gives every room its furniture, drawn in the
slot of a desk (68 x 44 px, `art/mansion/station-<name>.webp`): a Wing has the piece that matches its wall
(a cooking island in the Kitchen, a workbench in Upkeep, a shop counter in Shopping), Travel and Money have
desks of their own kind (a steamer trunk, a banker's desk), Butler a writing desk, and the rest of his Wing
the parlour's sideboard. A Wing whose name has the word "office" keeps the ordinary desks, with their lamp
and screen. At a piece of furniture, a warm glow shows that its Crew Member is working. The living quarters
have a wardrobe before the first bed.

The breakroom of a home is the crew's tea room (`MANSION_ROOM_FURNITURE`: a tea urn, an icebox, a tea table
and a settee at the breakroom's spots, on its own wall), and the walkway past the rooms is a mansion
corridor (`art/mansion/corridor.webp`).
