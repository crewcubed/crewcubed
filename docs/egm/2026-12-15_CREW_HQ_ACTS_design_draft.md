# [CREW-CUBED] Crew HQ acts: design draft

* **Author:** jayzizi
* **Date:** 2026-12-15
* **Brief:** `2026-12-15_CREW_HQ_ACTS_concepts_brief.md`. **Ideas, ranked:** `2026-12-15_CREW_HQ_ACTS_brainstorm-notes.md`.
* **Parent design:** `docs/crew-cubed/crew-hq.md` (its rules on truth, the director, bubbles and the phone all hold here).

## The Problem

Jason likes Crew HQ and wants more funny scenes, and ideas that make customers keep it open. Before this, 30 scenes (ambient and event) rotated; after an hour of watching, a customer has seen them all.

## Scope of this draft

| Part | What | State |
|---|---|---|
| 1 | Four scenes: `chief-walkabout`, `dance-off`, `whoopee-cushion`, `paper-plane` | Built on both apps, pull request 1 |
| 2 | Live reactions: heads-up, the unblock thumbs up, the stretch after a stint, the working fidget | Built (second pull request) |
| 3 | Hour windows and rarity, with `lunch-pizza` and `chief-disco` | Built (second pull request) |

Jason asked for all of Parts 2 and 3 and a working fidget after seeing Part 1 (see "Jason's answers"); they are in the second pull request.

## Part 1: four scenes (built)

All four are data in `packages/contracts/src/crew-cubed-hq-acts.ts` (`HQ_ACTS_SCENES`), merged into `HQ_SCENES`, written in the existing scene language (`crew-cubed-hq-script.ts`). No new step kinds and no paid art. One director change: a Chief's scene now gets bystanders through the same `withChimers` call as floor and solo scenes (`crew-cubed-hq-director.ts`), because the walkabout's `chime` was otherwise ignored; it is the only Chief's scene with a `chime`.

* **`chief-walkabout`** (`chief` kind, exactly one guest). Chief walks from his desk to the elevator, rides down, walks to the guest's visitor spot and waves; the guest stands at its own desk with a shocked or wave bubble; a fist bump; two beats of banter; Chief walks home. The guest never leaves its desk. Up to two idle neighbours in the guest's room chime in after the cue `arrived`.
* **`dance-off`** (`floor`). Both walk to the breakroom (the water cooler and the snack table). `a` dances four beats (`dance-a`/`dance-b` swapped every 280 ms, a dancer, music or fire bubble), then `b` answers with four of its own (fire, dancer or mind blown). The plan's one outcome `dance` picks the winner, who shows a trophy or dancer bubble while the loser groans (facepalm, sweat or steam) and claps. Bystanders chime in after `b-done`.
* **`whoopee-cushion`** (`floor`). `b` goes to the water cooler; `a` puts the cushion on `b`'s desk (`desk-item`) and goes back to its own; `b` sits, jumps with the smoke bubble, carries the cushion to `a`'s desk; `a` laughs and clears its own desk. Bystanders chime in after `popped`.
* **`paper-plane`** (`floor`). An extra `plane` appears at `a`'s desk and flies a 1.3 s arc to `b`'s desk; the outcome `plane` either bonks (`b` jumps, `a` laughs) or lands (`b` looks puzzled); `b` signals `picked` and the plane vanishes. `b`'s room chimes in after `landed`.

New model data: poses `dance-a`, `dance-b`; props `whoopee-cushion`, `paper-plane`; bubbles `dancer`, `music`, `fist-bump` (50 in all); extra `plane`. Drawings: SVG symbols in the desktop `crew-blocks/hq/Props.tsx` and the phone `hq/Decor.tsx` (`PROP_ART`), the same paths on both; the plane extra in both apps' `Props.tsx` at 16 px.

Also changed: `stretch` could end on a Zzz bubble, which is the off status's sign; it now ends on sparkles or sweat. A test forbids Zzz in any ambient scene unless the character is lounging or napping when it shows.

### Checks

* `crew-cubed-hq-acts.test.ts`: the four are ambient; the walkabout uses the elevator, the guest never moves, Chief reaches the guest's visitor spot; the dance-off has exactly one winner for a low and a high pick, and the first dancer has at least four dance poses; in the prank each owner's desk is empty at the end; paper-plane's only extra is `plane`, and a bonk goes with a laugh; every new pose and bubble exists (props are checked by the type system only); the Zzz rule. `crew-cubed-hq-director.test.ts`: the walkabout gets bystanders, none of them in the cast.
* Seen in the running desktop app (built with `RERUN_DESKTOP_CHANNEL=dev`, the e2e fake hub, `crewHqDebug.play(id)`, page zoomed to 0.62 so the whole building shows): all four played to the end with no console errors; frames checked by eye, the plane also at 4 frames a second.
* Phone: type check and jest pass; not seen on a device or simulator (the simulator build is broken on this Mac).

## Part 2: live reactions (built)

All four (heads-up, the unblock cheer, the stint stretch, the fidget) are decided in the director (`hqStep`), which already keeps `statuses` and `workedAt` per member and is the one tested home for both apps. None is ambient, so none joins the rotation, and none calls `makeRoom()`. All need the window in front (`input.ambient`).

### Heads-up

When a Crew Member begins waiting on the customer, up to two idle neighbours in its room look over (sneaky eyes, then an exclamation or a question), from their seats, then go back to work.

* **Trigger.** In its own loop after the hires (`crew-cubed-hq-director.ts`), a member counts when `previous.statuses[id] !== undefined && previous.statuses[id] !== 'waiting' && status === 'waiting'` and its seat is on screen. Unlike the pulse, no reaction starts on a step with `input.shown` (Crew HQ shown again): the statuses read before it are stale, and returning to the view must not fire a wave of heads-ups. The first read is already excluded by `previous.statuses[id] !== undefined`. Chief can wait like anyone (`input.ts`), but Chief's Office has no other desks, so a waiting Chief finds no bystanders and nothing plays.
* **Scene.** `heads-up`, kind `event`, `ambient: false`, no parts of its own and a `chime: { near: 'a', bubbles: ['sneaky', 'exclaim', 'question'] }` (the watched Crew Member is cast as `a` only to find its neighbours). The plan is built by `hqWithChimers` from `hqNeighbours` (idle, on screen, not in a cast, at most `HQ_MAX_CHIMERS`), so the bystander steps already exist: a jittered wait, two bubbles, about 3 s. No bystanders, no plan.
* **Ending.** `HqPlaying` gets `watch?: { id, status }`, and its cast is empty. The end rule at the top of `hqStep` becomes: a plan with `watch` ends when `statuses[watch.id] !== watch.status` or when a chimer stops being idle; any other plan keeps `cast.every(idle)`. The bystander parts are short enough that the whole plan ends together, so no part drops out on its own (the player only cancels whole runs).
* **Order and room.** Hand-offs, then hires, then heads-ups, then ambient scenes; one plan per step as today. A heads-up starts only if the cap has room (none when walk-backs already hold more than the cap), otherwise it is dropped, never queued. It does not stamp `sceneAt` (so the 4 s ambient gap is untouched); it stamps `state.roomAt[roomKey] = now` (new state field) and a room waits 120 s between heads-ups. Room keys are `Seat.roomKey` (`floor:room.x`); `roomAt` is cleared when `planeKey` changes, like the rest of the layout-bound state.
* **Files.** `crew-cubed-hq-script.ts` (scene ids), `crew-cubed-hq-reactions.ts` (the scenes), `crew-cubed-hq-director.ts` (trigger, `watch`, `roomAt`, end rule), tests. The stages need nothing: they already play chimer parts.
* **Tests.** Begins waiting with idle neighbours → a `heads-up` plan whose chimers are in that room; the same with `shown: true` and no transition → none; a second transition in the same room within 120 s → none; the watched member back to working → the plan is cancelled; the cap full → no plan and no queue.

### Stretch after a stint

When a Crew Member stops working after a long stint, it stands, stretches, sighs and sits back down.

* **State.** `workingSince: Record<string, number>`: set when a member's status becomes `working` and is not set, deleted when it is anything else (in `record()`). `stints: Record<string, number>`: when a member goes from `working` to `idle` after at least 10 minutes, `stints[id] = now`. Both cleared on `planeKey` change and under reduced motion. A watched Crew Member counts as cast, so no other run drives it while its plan lasts.
* **Scene.** `stint-stretch`, kind `solo`, `ambient: false`: stand, `stretch`, a sweat-drop (phew) bubble, maybe a coffee bubble, sit. No sparkles, muscle or cheer: idle does not mean finished (decision 10 in `crew-hq.md`: the hub cannot tell finished from cancelled or failed).
* **When.** On a later step, a member with `now - stints[id] >= 5_000`, still idle, on screen and not in a cast starts it, after heads-ups and before ambient scenes, only if it fits under the cap; the entry is deleted either way. The director returns `wait` no later than the earliest stint's 5 s mark so the stage asks again (no timer). Kept apart from `state.hires`, so a waiting stint never blocks ambient scenes (`hires.length === 0` gates them). One per member per 15 minutes (`state.stretchAt[id]`).
* **Files.** Script, acts, director, tests, as for the heads-up.
* **Tests.** A 10-minute stint then idle → nothing at once, `stint-stretch` 5 s later; a 9-minute stint → nothing; idle then working again inside 5 s → nothing; twice inside 15 minutes → once; a pending stint does not stop an ambient scene from starting.

## Part 3: hour windows and rarity (built)

* **Hour.** `HqDirectorInput.hour?: number`, a whole local hour 0-23, from each app's sky clock: `clockNow(hourOverride(...)).getHours()` (desktop `crew-blocks/hq/clock.ts`, `?hour=`; phone `hq/clock.ts`, the dev `/crew-hq-demo` route's `hour`). The director never reads a clock.
* **Windows.** `HqScene.hours?: [start, end]`, start inclusive, end exclusive, wrapping past midnight (`[22, 2]`); a scene with a window is skipped by the rotation outside it; `start === end` is refused by a test over `HQ_AMBIENT_SCENES`. Built: `lunch-pizza` (floor, 12-14) with a pizza bubble and a pizza slice drawn in SVG.
* **Rarity.** `HqScene.rarity?: number` (0-1). When a rare scene's turn comes, it is rolled, once Chief is free for a Chief's scene, with a hash of `${sceneId}:${state.serial}:${input.seed}` (`crew-cubed-hash.ts`), not the plan's `rng`, so other seeded sequences do not shift. On a miss the director stamps `state.rolledAt[sceneId] = now` (not `sceneAt`, which would hold every ambient scene back by the 4 s gap) and `ready()` also waits out the scene's cooldown from `rolledAt`. `force` and `demo` skip the roll. Built: `chief-disco` (Chief dances in his TV room, up to two guests join), rarity 0.2. A moonwalk was dropped: the driver turns a character to face where it walks. A conga line was dropped: floor casting has only `a` and `b`.
* **Tests.** Outside the window → never picked; a window across midnight; a miss stamps `rolledAt`; `force` plays a rare scene every time.

## As built (second pull request)

* Live reactions and the stint stretch are data in `crew-cubed-hq-reactions.ts`; the director rules as designed above. A drift review found six director bugs, fixed with tests: a negative cap room let reactions start, a fidgeting Crew Member could be cast elsewhere, changes made while hidden fired reactions, the busy timer counted off-screen work, `workingSince` was not cleared, and a rare Chief's scene was rolled while Chief was busy.
* The **working fidget** (`fidget` in `crew-cubed-hq-reactions.ts`) reuses `watch`: its plan has no cast, watches its Crew Member with status `working`, and ends when that changes. Four seated poses (`sit-lean`, `sit-sip`, `sit-think`, `sit-shrug`), one picked per plan by an outcome. At most two at once (`HQ_MAX_FIDGETS`), once a minute per Crew Member, tried only after every other kind of scene and only with three movers of the cap free. The director now also asks again while only busy Crew Members are on screen.
* Both stages pass `hour` from their sky clocks (`clockNow(hourOverride(...)).getHours()`).
* Tests: `crew-cubed-hq-reactions.test.ts` (18) and `crew-cubed-hq-hours.test.ts` (5); the director's rotation test leaves rare and hour-bound scenes out of "every scene in turn".
* Seen in the running desktop app (dev build, e2e fake hub, statuses pushed through the snapshot event, the window reported as focused so ambient scenes run): heads-up, unblocked, fidget, lunch-pizza (`?hour=12`) and chief-disco all played, no console errors. The stint stretch needs ten minutes of work and was checked by tests only. Phone: type check and jest only.

## Alternatives considered

* A "done" party when work finishes. Rejected by decision 10; the thumbs up when a waiting member goes back to work is the truthful version (built).
* Reusing `stretch` for the stint. Rejected: it shares the scene cooldown, and its sparkles and muscle read as a celebration.
* A working fidget for busy members (zoom-out's "biggest gap"). Built in the second pull request as a seated scene that watches its Crew Member, so the busy pose loops did not change.

## Jason's answers, 2026-12-15 (after PR 105)

PR 105 (Part 1) merged into `dev` on his go (`9229e6fe3`). He then answered the open questions:

1. **Build all of Parts 2 and 3, and the working fidget**, on both apps.
2. **Unblock cheer: yes.** When a waiting Crew Member goes back to working, its idle neighbours give a thumbs up (a second `watch` reaction beside the heads-up, same rules).
3. **Rarity: 1 in 5** (`rarity: 0.2`).
4. **Fidget: all four moves**, played at random for a busy (working) Crew Member at its desk: lean in and type fast, sip coffee, scratch head (a light bulb or thinking bubble), stretch the neck. Busy only; never a claim about the work.
5. **Seasonal themes, no office pet.** Hats on every cube and Chief in Crew HQ for winter holidays, New Year and St Patrick's, more seasons added later. **One switch shared with Rerun's Holiday theme** (on unless switched off, kept on the device), renamed "Seasonal themes" for Crew Cubed, on desktop and phone. Rerun's holiday theme (three commits, RER-1099) is brought into the fork rather than waiting for the next full sync.
6. **Hat art: generated painted hats** to match the cube art, up to about 20 credits of image generation.

## Open for Jason

1. Whether a real "finished" signal from the hub is worth asking Rerun for (it would lift decision 10).
