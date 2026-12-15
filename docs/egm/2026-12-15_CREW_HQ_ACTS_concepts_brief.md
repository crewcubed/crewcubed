# [CREW-CUBED] Crew HQ acts: more scenes, and reasons to keep it open

* **Author:** jayzizi
* **Date:** 2026-12-15

## Overview

Crew HQ (`docs/crew-cubed/crew-hq.md`) is the 2D office where each Crew Member is a cube character acting out its live status. Idle Crew Members play short comic scenes (desk chats, pranks, Chief's games), all written as data in `packages/contracts` and played by both the desktop and the phone. Jason asked for more funny scenes and for ideas that make customers want to keep the view open.

The proposal, in three stacked parts:

1. **New scenes** (data plus a few SVG drawings): Chief's walkabout down the elevator to a Crew Member's desk; a dance-off in the breakroom; a whoopee cushion prank; a paper airplane across the room. (A selfie was cut in review: it repeats `phone-laugh`.)
2. **Live reactions to real work** (a director rule): when a Crew Member starts needing the customer, idle neighbours look over at it; when a Crew Member's work stops, it stands and stretches (neutral, never a cheer, per decision 10).
3. **Time and rarity** (a director rule): a scene can carry an hour window (pizza at lunch, a toast at sunset) and a rarity (a conga line plays only about one time in five when its turn comes).

The ranked idea list and the constraints are in `2026-12-15_CREW_HQ_ACTS_brainstorm-notes.md`.

## Analysis

Three Goldfish reviewers (zoom-out, inventive catalyst, design) read this brief on 2026-12-15 with no other context. What changed because of them:

* **Selfie cut.** It plays like the existing `phone-laugh`.
* **Chief's walkabout costs more than it looks.** The guest is picked by rank like any Chief scene, the scene competes for the on-screen rule, and on the phone the elevator leg often snaps. Kept: it is the scene customers will remember.
* **Heads-up needs its own plan shape.** A plan made only of bystanders never ends, because nothing in its cast moves. It needs a `watch` id that ends the plan when that Crew Member stops waiting, bystander parts that drop out when they stop being idle, low priority (it never makes room, it is dropped when there is no room) and a cooldown per room. It triggers on "began waiting" with the same test the pulse already uses, and not for the Crew Members on screen when Crew HQ first opens.
* **The stretch after work must not read as a cheer.** It gets its own scene (`stint-stretch`, a phew and a coffee) rather than reusing `stretch`, which shares a cooldown and has sparkles and a muscle. It needs guards against flicker: a minimum stint, a few seconds of idle before it plays, a cooldown per Crew Member, and no transitions fired from the first read.
* **Rarity and hour windows have traps.** A failed rarity roll must still stamp the scene's cooldown, or it is re-rolled every step; a window needs one clock for the sky and the director, and wraps past midnight. Deferred to its own pull request after Jason sees the first two.
* **New idea from review:** when a waiting Crew Member goes back to work (the customer unblocked it), neighbours give a thumbs up. True to the data; left for Jason (see the brainstorm's Open list).

## Goals vs. Non-Goals

* **In-Scope Goals:** the four scenes above on both apps, with tests and the design doc updated (pull request 1, built). The two live reactions and hour windows with rarity are designed in the draft and wait for Jason's look at pull request 1.
* **Out-of-Scope Non-Goals:** new paid art; the office pet; seasonal hats; click toys; sound; any scene that claims a fact about work.

## Alternatives Weighed

* A "task done" celebration. Rejected: decision 10 (the data cannot tell finished from cancelled or failed).
* A desk nap at night. Rejected: looks the same as the error and off statuses.
* Time of day as a weighting rather than a window. Rejected for now: a window is simpler to test and to explain ("pizza only at lunch").

## Key Decisions & Staging for Next Steps

* Three stacked pull requests: scenes, then live reactions, then time and rarity.
* The hour comes into the director as input (it reads no clock), from the same clock that drives the sky (`?hour=` on the desktop).
