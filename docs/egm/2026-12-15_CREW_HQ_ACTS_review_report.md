# [CREW-CUBED] Crew HQ acts: review and drift report

* **Date:** 2026-12-15
* **Reviewed:** `2026-12-15_CREW_HQ_ACTS_design_draft.md`, and the third-cut text in `docs/crew-cubed/crew-hq.md`, against the code on `feat/crew-hq-acts`.
* **Reviewers:** two fresh Goldfish subagents (implementation readiness; codebase details), no prior context. The brainstorm stage had three more (zoom-out, inventive catalyst, design); their findings are in the concepts brief's Analysis.

## Findings and what was done

| # | Finding | Kind | Done |
|---|---|---|---|
| 1 | `chief-walkabout` declares a `chime`, but the director never added bystanders to a Chief's scene | Code bug | Fixed: Chief's scenes go through `withChimers` like floor and solo; director test added |
| 2 | Docs said the walkabout guest waves from its seat; it stands at its desk | Drift | Docs fixed |
| 3 | Docs said the dance-off loser laughs and the winner always holds a trophy; the loser groans and claps, the winner shows a trophy or dancer bubble, and the two dance in turns | Drift | Docs fixed |
| 4 | Docs said `stretch` now ends on sweat; it ends on sparkles or sweat | Drift | Docs fixed |
| 5 | Paper-plane's chime (near `b`, cue `landed`) not mentioned | Drift | Docs fixed |
| 6 | Heads-up: a plan with an empty cast never ends; no scene defined; trigger not the same as the pulse (`shown`); priority, cooldown state, room keys unstated | Design gap | Part 2 rewritten: `watch` field and end rule, `heads-up` scene built on `hqWithChimers`, `began` only, order and `roomAt`, tests listed |
| 7 | Stint-stretch: signal put in the stages, needs a timer, queue would block ambient scenes | Design gap | Moved into the director (`workingSince`, `stints`, `wait`), kept apart from `hires`, tests listed |
| 8 | Rarity miss stamping `sceneAt` holds every ambient scene back; the extra `rng()` shifts seeded tests; the conga line cannot be cast | Design gap | `rolledAt` instead, a hash roll, `force`/`demo` skip it; example changed to `chief-moonwalk` |
| 9 | Hour input loose; each app's sky clock already exists | Design gap | Whole hour from `clockNow(hourOverride(...))` on each app; `start === end` refused |
| 10 | Test claims broader than the tests | Drift | Draft's Checks now say exactly what is tested |
| 11 | "Chief never waits" unsupported | Drift | Removed; a waiting Chief simply has no neighbours |

## Result

Part 1 (built) matches the docs after the fixes above. Parts 2 and 3 are designed to a level an engineer can build from, and wait for Jason's look at Part 1. No open drift.

## Checks after the fixes

Contracts Crew HQ tests 107 passed; desktop web type check and Crew Campus tests pass; phone type check and Crew HQ jest pass. The four scenes were seen playing in the running desktop app before the chime fix; the fix adds bystander parts only.
