# [CREW-CUBED] Drift report: Crew HQ live reactions (2026-12-15)

A fresh reviewer compared `docs/crew-cubed/crew-hq.md` ("The director", bubbles, poses) and
`docs/egm/2026-12-15_CREW_HQ_ACTS_design_draft.md` (Parts 2 and 3, "As built") with the code on
`feat/crew-hq-reactions`.

## Code bugs found and fixed (each with a test that fails without the fix)

| # | Finding | Fix |
|---|---|---|
| 1 | A reaction could start with the cap already full: walk-backs can push movers above the cap, and `slice(0, negative)` kept neighbours. | `if (room <= 0) break` in the reactions loop. Test: `cap: -1`. |
| 2 | A fidgeting Crew Member (empty cast) could be cast in another scene while its fidget walked back. | A watched Crew Member counts as cast (`inCast`). Test: fidget, then stop working, then demo steps never cast it. |
| 3 | Changes made while Crew HQ was hidden fired reactions on the first step after it was shown. | No reaction on a `shown` step. Test. |
| 4 | The busy timer ran when the only working Crew Members were off screen or Chief. | `busyOnScreen` counts on-screen working Crew Members only. |
| 5 | `workingSince` was never cleared on a layout change or under reduced motion; under reduced motion `record()` could add a stint back. | Cleared in both places, after `record()`. |
| 6 | A rare Chief's scene was rolled (and its cooldown spent) while Chief was busy. | The Chief-free check comes before the roll. |

## Doc drift fixed

- `crew-hq.md`: pizza and thinking came with the live reactions, not the third cut; reactions need the
  window in front; the unblock bubble is a thumbs up, a wave or a check; the rarity hash includes the
  seed; no hour means an hour-bound scene never plays; the director timer sentence covers fidgets and
  settling stints.
- Design draft: four reactions, not two; the heads-up has its own loop; `near: 'a'` in
  `crew-cubed-hq-reactions.ts`; `watch` is `{ id, status }` with a generic end rule; the windows test runs
  over `HQ_AMBIENT_SCENES`; the miss test checks only `rolledAt`; the Alternatives no longer call built
  items deferred.

## Result

Contracts Crew HQ tests 130 passed, type check clean. Re-checked: no remaining drift in the listed passages.
