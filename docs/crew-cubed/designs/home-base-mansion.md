<!-- [CREW-CUBED] Design record, 2026-12-28. Built and merged to dev in pull requests 280 to 288. -->

# Home Base: the mansion

What Jason asked for is in `docs/crew-cubed/crew-home-plan.md`, "The Home Base look". How it works in detail is in
`docs/crew-cubed/crew-hq.md`, from "The Family's Floor And The Stairs" on. This page keeps the design: what was
planned, what was built instead, and why. Personal is not released, so no customer sees it yet.

## In short

Crew HQ draws a building from a **set**: its pictures and a map of rooms and spots (`crew-hq.md`, "The set"). Home
Base is a second set, `mansion`, shown where Butler leads (`hqSetIdFor`). Phone and desktop share the model in
`packages/contracts`, so both have it.

## The house, top to bottom

| Floor | What is drawn |
|---|---|
| Family's floor | A landing of closed double doors. The family is never drawn; the crew goes in and out at the doors |
| Butler's floor | Butler's small office with a writing desk, the rest of his Wing, the tea room |
| Wing floors | Up to four Wings and a tea room to a floor, each named Wing with its own wall and furniture: Kitchen, Money, Calendar, Shopping, Entertainment, Wellness, Travel, Upkeep, Pets, Study, Career, Safety, Paperwork, Family, Occasions |
| Basement | The crew's living room (television, sofa, popcorn cart) and their quarters, with a bed each. No door out |

A stairwell and an elevator run beside the floors. The stairs serve a trip of one floor, the elevator anything
further, and the elevator alone is drawn on the family's floor. The roof carries no name.

A Wing the person makes up gets one of three plain walls (parlour, workroom, conservatory), by its order.

## What changed from the plan

Jason's rulings of 2026-12-28, made while looking at the build.

| The plan said | What was built | Why |
|---|---|---|
| The family's floor is never drawn | A landing of closed doors, with the crew coming and going | A top floor nobody sees could confuse people, and drawing a family was too much work |
| One stair, no elevator | Both | "Stairs, and Elevators" |
| Butler's pantry and a bell board | A small office of his own | Not like Chief's office |
| A back door for deliveries | No door in the basement | It is a basement, and nobody ever leaves the house |
| Bunk room, common room and staff kitchen | A living room and the quarters; the tea room is upstairs beside the Wings | "A living room for all the cubes next to their quarters" |
| The corporate desks | Furniture of its own for each named Wing | No desks in the kitchen |
| 16 job outfits on the work cubes | 22 new cubes of the Home Crew's own, without ID badges | Jason asked for more cubes, different from the ones we have |

## What changed in behaviour

1. **Off is in bed.** A Crew Member switched off is drawn asleep in their own bed (`hqBeds`), not at their desk.
2. **The trip up.** A Crew Member or Butler carries something to a door, steps inside (the scene step `inside`) and
   comes back without it.
3. **Twelve scenes of the house** (`crew-cubed-hq-home.ts`): on the landing, in the living room, the tea room and the
   quarters, and around Butler. They play in no other set. Office scenes that need the lobby or Chief's Office are
   never planned in a home.

The rest is Crew HQ's as it was: the poses, props and bubbles, the director, four Depts. a floor, the sky and the
hour, reduced motion.

## Planned and not built

- **Idle Crew Members downstairs.** An idle one stays at their furniture. The scenes take the crew downstairs for a while.
- **Butler's three poses**, frazzled downstairs and composed on the stairs. He uses the poses every cube has; the
  trip up ends with a sweat bubble and a stretch.
- **Cards at the table**, and **the bell board**.

## The art

51 pictures in `apps/desktop-app/src/renderer/src/crew-blocks/hq/art/mansion/`, copied to the phone at the same bytes by
`scripts/crew-hq-art.mjs`. A test keeps the folder under 420 KB.

| What | Pictures |
|---|---|
| Wing walls (15 named, 3 plain) | 18 |
| Furniture, one for each Wing wall and Butler's desk | 19 |
| Other walls: the landing, Butler's office, tea room, corridor, living room, quarters | 6 |
| Tea room pieces, sofa, popcorn cart, bed, wardrobe | 8 |

The 22 cubes are counted apart: a body each in `art/bodies/`, and arms and legs in `art/limbs/`.

It was made on Revana with GPT Image 2.6, from the locked cube master and the corporate walls as references. The
plan put it at about $5.30; everything, the cubes and the tries included, came to about $2.07.

## Pull requests

280 the set, Wing walls and quarters. 281 the Home Crew's cubes. 282 the family's floor and Butler's office. 283 the
stairs. 284 the furniture. 285 the tea room and corridor. 286 the grand stairs. 287 the phone check. 288 the landing,
the living room and the scenes.

## How it was checked

Tests in both apps, `apps/desktop-app/e2e/crew-home-cubes.mjs` on the built desktop app, the iPhone simulator and an
Android emulator, by day and at night. The two phones showed the demo (`/crew-hq-demo?set=home`), not a real Personal
workspace. The drift check is `docs/egm/2026-12-28_DRIFT_REPORT.md`.

## Open for Jason

- Whether idle Crew Members should rest downstairs, as the first brief said.
- Whether the starter Home Crew should wear the Home cubes. It still wears Work cubes.
- What a screen reader calls the floors of a home. The basement is still "Lobby" and Butler's floor "Executive Suite".
