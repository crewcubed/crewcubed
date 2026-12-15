# [CREW-CUBED] Crew HQ acts: brainstorm notes

* **Author:** jayzizi (Jason, the owner); notes by Claude Code/MBP
* **Date:** 2026-12-15
* **Brief (Jason, 2026-12-15):** "Loving the CrewHQ. Let's add more funny scenes and acts that happen here. Any other ideas to give our customers a wow factor while watching and make them want to have it open more?"
* **Builds on:** `docs/crew-cubed/crew-hq.md` (the design; its scene language, director and locked decisions hold).

## How this brainstorm ran

The EGM brainstorm asks the owner clarifying questions before the Goldfish review. Jason was away until the next day, so the clarifying round was answered from his brief and from the locked decisions in `crew-hq.md`; every point that needs his own word is listed under "Open for Jason" instead of being guessed. The Goldfish review ran on the concepts brief (`2026-12-15_CREW_HQ_ACTS_concepts_brief.md`).

## Constraints carried over (not up for change here)

- **Truth first.** Only idle Crew Members play scenes; a status change ends the scene. Error is head down with a puff, off is asleep with a "Zzz": no scene may borrow those two pictures (a "desk nap" scene was dropped for that reason).
- **Decision 10: no "finished task" burst.** The data cannot tell finished from cancelled or failed. A reaction to work stopping must stay neutral (a stretch, a coffee), never a cheer.
- **No words, no task, no message** in any scene. Bubbles are single emoji.
- **The cap** (10 desktop, 5 on battery, 6 phone) counts every mover, bystanders included. Nothing runs hidden; reduced motion plays nothing.
- **Both apps.** Whatever the desktop gets, the phone gets (Jason's rule). Scenes are data in `packages/contracts`, so a scene costs both apps nothing; a new prop, pose or extra costs one drawing per app.
- **No paid art without Jason's go.** New things are drawn as SVG (desktop symbol, phone `PropIcon`) until then.

## Ideas, ranked by wow per effort

Wow and effort are 1 (low) to 5 (high). "Data" means only the shared scene files change; "SVG" means a small drawing per app; "director" means a rule in the shared director.

| Rank | Idea | Kind | Wow | Effort | What it needs |
| --- | --- | --- | --- | --- | --- |
| 1 | **Heads up**: when a Crew Member starts needing you, idle neighbours in its room look over at it (👀, ❗, ❓) | Live reaction to real work | 4 | 1 | Director: a bystander-only plan on the idle-to-waiting change |
| 2 | **Chief's walkabout**: Chief rides the elevator down to a Crew Member's desk, fist bump or high-five, rides back up | Scene | 5 | 1 | Data |
| 3 | **Dance-off** in the breakroom: two Crew Members trade moves, the room claps | Scene | 5 | 1 | Data, two new poses |
| 4 | **Stretch after a stint**: a Crew Member whose work just stopped stands, stretches, sighs (😮‍💨), maybe gets a coffee. Neutral, never a cheer (decision 10) | Live reaction to real work | 4 | 2 | Director: an event on the working-to-idle change, with a cool-down |
| 5 | **Whoopee cushion**: one slips a cushion on another's chair while it is at the water cooler; it sits, jumps; the room laughs | Scene | 4 | 1 | Data, one SVG prop |
| 6 | **Time of day**: some scenes only at their hour: pizza at lunch (11:00-13:59), a toast on the balcony at sunset (17:00-19:59) | Keep-it-open hook | 4 | 2 | Director: the hour as input, an hour window on a scene; one SVG prop |
| 7 | **Rare surprises**: a scene with a rarity plays only about one time in N when its turn comes (a conga line through Chief's Office) | Keep-it-open hook | 4 | 2 | Director: a rarity on a scene |
| 8 | **Paper airplane** thrown across the room, lands on a desk (or bonks its owner) | Scene | 4 | 2 | Data, one new extra per app |
| 9 | **Selfie**: two pose together, a flash (📸) | Scene | 3 | 1 | Data, one new bubble |
| 10 | **Seasonal**: snow on the roof and balcony in December, hats on Chief | Keep-it-open hook | 4 | 3 | Art per cube head; snow overlay |
| 11 | **An office pet** (cat or dog) that wanders the floors and naps on the couch | Keep-it-open hook | 5 | 4 | New walking rig and art; candidate for paid art (Jason's go) |
| 12 | **Toys you can click**: click the hoop and an idle Chief shoots | Keep-it-open hook | 3 | 3 | New click targets, accessibility work |
| 13 | **Karaoke** in the breakroom (🎤) | Scene | 4 | 2 | Data, one SVG prop |
| 14 | **Printer jam**: one fights the printer, it spits paper | Scene | 3 | 3 | Printer art, fixture jolt |
| 15 | **Welcome back**: the first time Crew HQ is opened each day, Chief waves from his desk | Keep-it-open hook | 3 | 2 | Stage: a per-day flag |

Dropped while ranking:

- **Desk nap** (head down at the desk at night): looks the same as error and off. Breaks truth first.
- **Fire drill** (everyone to the lobby): far over the cap, and on the phone most of it would be off screen.
- **A "done" party when a Crew Member finishes**: decision 10.
- **A daily recap of work done**: shows facts about work, which scenes must not.

## Open for Jason

1. Decision 10 still stands: when work stops the Crew Member stretches, it does not cheer. A real "finished" celebration needs the hub to say a run succeeded; does he want that looked into?
2. The office pet and the seasonal hats are the biggest wow left, and both want new art. Paid image generation waits for his go.
3. Rare surprises: how rare is fun and not lost? Built as "about one time in five when its turn comes".
