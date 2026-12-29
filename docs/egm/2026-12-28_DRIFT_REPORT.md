# Drift report, 2026-12-28: Work and Personal, Home Base

Two documents checked against the code on `feat/home-base-landing`, each by a fresh reader with no part in the
build. What was found, and what was done about it in the same change.

## crew-cubed/crew-home-plan.md

Fourteen differences, nearly all the plan still describing the mansion as a proposal.

- Decision 10 said "No kids' accounts in version 1" while Butler's rules, and the code, allow a child's account on
  a parent's invitation. **Fixed in the doc** (Jason's later ruling).
- "The top floor is never shown", the "Proposed layout (not yet approved)" table, the three questions "open for the
  design" and "art on Jason's go" were all stale: the landing, the layout, the plain walls for made-up Wings, the
  trips upstairs, the 22 Home Crew cubes and the art are built. **Fixed in the doc.**
- The doc said idle Crew Members rest in the quarters; the code puts only a switched-off one in bed. **Doc now says
  what the code does.** If idle ones should go downstairs too, that is a new ruling.
- The bottom floor, Butler's floor, stairs and elevator, per-room furniture, the tea room, no roof sign and the
  twelve home scenes were missing. **Added.**
- Build order step 5 (wording "needs Jason's yes") and the status line were stale. **Fixed.**
- A new other workspace's name is cut to 45 characters, a rename allows 60. **Added to the doc.** Two limits; not
  changed.

Could not be checked from this checkout: the prices and Stripe, the 500 credits (an environment value), the
`PERSONAL_WORKSPACES` switch in production, the start page, the Template Studio, deploy order.

## crew-cubed/crew-hq.md (Home Base parts)

Eighteen differences: seven where the doc and the code disagreed, eleven where the code did something the doc did
not say.

- **Code fault.** Office scenes that go to the lobby (`mail-run`, `coffee-cart`, `delivery`, `new-hire`,
  `handoff-courier`) could still play in a home's basement, where a courier would appear at a door that is not
  there. **Fixed in the code**: `usesTheLobby` in `crew-cubed-hq-scenes.ts` keeps them out of a home, with a test.
  A new Crew Member in a home now appears at their place with no walk-in.
- **Code fault.** The stairwell stayed bright at night beside dark rooms. **Fixed in both apps.**
- "Two scenes need the family's floor" (there are twelve, and the list lives in `crew-cubed-hq-scenes.ts`);
  Butler's "ordinary desk" (it is his own writing desk); "No two rooms work at the same thing" (made-up Wings share
  three plain walls); the lines saying a mansion is later work and that a set never changes the floors rule; what
  is carried upstairs. **Fixed in the doc**, with one stale comment and one stale check label in the code.
- Missing from the doc: how the set is chosen (`hqSetIdFor`), the Wing walls, beds and sleeping, Chief's Office
  scenes never playing in a home, the phone demo's `set=home`. **Added.**

Left as they are, for a ruling or a later change:

- Screen-reader floor headings in a home still read "Lobby" for the basement and "Executive Suite" for Butler's
  floor.
- A Wing named with "office" that is Butler's own: his room keeps the writing desk, the rest ordinary desks.
- Code comments point to `docs/crew-cubed/designs/home-base-mansion.md`, which arrives with pull request 279 and
  was written before the build: it needs the same refresh before it merges.
- The starter Home Crew (`home-crew.json`) still wears Work cubes (Holly, Belle, Penny, Shay, Flick), and one is
  named Rosie while wearing Belle, though a Home cube named Rosie now exists.
