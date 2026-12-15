# [CREW-CUBED] Crew HQ: consolidated review report

**Target:** `docs/crew-cubed/crew-hq.md`. **Date:** 2026-12-14. **Mode:** consolidated (uninterrupted).
Reviewers read the document and the code; none ran anything. The revision was written by the main agent; nothing is built or committed.

## Counts

| Stage | Report | Blockers | Majors | Nits |
| --- | --- | --- | --- | --- |
| 5 Zoom-out | `2026-12-14_CREW_HQ_zoom_out_report.md` | 0 | 9 | 15 |
| 6 Comprehension | `2026-12-14_CREW_HQ_comprehension_report.md` (counts only: the itemised findings were lost, see that file) | 0 | 14 | 14 |
| 7 Critic | `2026-12-14_CREW_HQ_critic_report.md` | 5 | 16 | 20 |
| 8 Intermediate zoom-out | not run | | | |
| 9 Implementation readiness | `2026-12-14_CREW_HQ_implementation_readiness_report.md` | 5 | 25 | 11 |

Nits were applied where they were one-line fixes (seeded choice reuses the existing hash, set id is an input, the timer is armed only when someone is eligible, the click outside split view opens the card, the disk-size row); the rest are left.

## Blockers

| Id | Finding | Resolution |
| --- | --- | --- |
| Critic B1 | Hand-off scene moves working characters | Fixed: "Scenes" (event scenes: sender only if idle, else a courier; receiver stays), "The director" (events first) |
| Critic B2 | Per-floor scrolling breaks the elevator | Fixed: "The building" (one plane, one shaft, overlay), both stages |
| Critic B3 | "Hidden" undefined | Fixed: "Hidden" section, with a test per case in "Cost". Contested in part: no screen-lock signal is added on the desktop; page visibility covers it |
| Critic B4 | Cap has no unit | Fixed: Glossary (mover, effect), "The director", "Truth first" (walk-backs may exceed) |
| Critic B5 | "Stage" and "set" overloaded | Fixed: Glossary; headings reworded |
| Readiness B1 | e2e scripts fail from step 2 and on the rename | Fixed: e2e rows in steps 2, 3 and 4 |
| Readiness B2 | `main.tsx` has no step 4 row | Fixed: rows in steps 2, 3 and 4 |
| Readiness B3 | Deleting the list is a product decision | Fixed: the list stays ("The list stays", Decision 13) |
| Readiness B4 | Phone strings in the wrong place | Fixed: "Phone stage" and step 5 (`crew-cubed-messages.ts`, 17 entries) |
| Readiness B5 | `pictureTile` sites wrong | Fixed: step 4 row; `pictures.ts` left alone |

## Majors

| Id | Finding | Resolution |
| --- | --- | --- |
| Zoom-out M1 | List features lost | Fixed: list kept, plus the "N need you" chip |
| Zoom-out M2 | Shared rules copied | Fixed: `lookOf` and `isCrewHqBox` move to the model in step 1 |
| Zoom-out M3 | Art exists twice | Fixed: one SVG source, generated phone copy, stale test |
| Zoom-out M4 | Rerun's Chief of Staff | Fixed: "Who is Chief, and which Dept. is his" |
| Zoom-out M5 | Cap vs pulse; events lose to pranks | Fixed: effects separate; events pre-empt |
| Zoom-out M6 | Cross-floor travel | Fixed: one plane; per-leg on-screen rule |
| Zoom-out M7 | Phone hire guard, machine away | Fixed: "Scenes" (new hire), status table, "Truth first" |
| Zoom-out M8 | Home hook understated | Fixed: "Phone stage", step 5 |
| Zoom-out M9 | Whole library before first recording | Fixed: two cuts, step 3 and 3b |
| Critic M1 | Director needs memory | Fixed: `step(state, input)`; state held by the stage |
| Critic M2 | Truth states missing | Fixed: "Truth first" table, "Empty and failed states", need-you count for undrawn members |
| Critic M3 | Chief and Chief's Dept. defined two ways | Fixed: one model function, cases tested |
| Critic M4 | Chief's desk time and guests | Fixed: about two thirds at his desk; guests in every activity, only with Chief |
| Critic M5 | Set abstraction leaks | Fixed: core and activity spots, status layers, props by the stage, a test-only second set. Contested in part: floor topology stays outside the set, stated as a rule |
| Critic M6 | Accessibility | Fixed: "Accessibility" section, Goal 8 |
| Critic M7 | Owner decisions changed or presented as settled | Fixed: "Decisions" and "Assumed, to confirm"; breakroom per floor; roof sign; desk order; guests widened. Owner: the list below |
| Critic M8 | Status words; battery | Fixed: status table; "on battery power" cap 3; phone always 4 |
| Critic M9 | New-hire rule | Fixed: "Scenes". Contested in part: no creation time is added to the input (the phone's board does not carry it); the 90-second and three-ids guards do the work |
| Critic M10 | Phone hand-off source | Fixed: input table (`latest`), lossiness accepted in Risks |
| Critic M11 | Snapshot push cost | Fixed: "Characters" (redraw by id, status, picture) |
| Critic M12 | Risks incomplete | Fixed: Risks is an H2 with limit, failure states, security |
| Critic M13 | Alternatives attributed without a link | Fixed: each cites the notes or the brief, with a trade-off |
| Critic M14 | Stage thinly tested | Fixed: shared player with an injected driver; limbs are plain views |
| Critic M15 | Pass criteria not judgeable | Fixed: figures in "Cost", constants in "The director", step 0 |
| Critic M16 | Reversals of two-views.md | Fixed: "Supersedes" line in the header; step 1 row |
| Readiness M1–M5 | `isCrewHqBox`, tracker move, workspace name, `BuildingCard`, new-hire detection | Fixed: step 1 rows; "Scenes" |
| Readiness M6–M9 | Events location, rename specifics, strings without readers, tsconfig | Fixed: `Stage.tsx` rows, step 4 rows, step 2 tsconfig row |
| Readiness M10–M13 | Sync script and canary, test command, flat files and `Hq` prefix, "Done when" | Fixed: step 1 rows and every step's "Done when" |
| Readiness M14–M18 | onBattery, Home hook, debug object, measuring fixture, generated art | Fixed: as above; `crew-hub-fixture.mjs`; `crew-hq-art.mjs` |
| Readiness M19–M25 | Phone rows, step 0, `campus.css`, taps, kept names, patch-surface, languages, reuse of helpers | Fixed: steps 0, 2, 4, 5, 6, 7; "Words". Step 7's translation is by hand, since the script costs money |
| Comprehension M1–M14 | Not itemised (first run lost) | Superseded by the stage 6 re-run below |

## Stage 8 (intermediate zoom-out) on the revised document

Report: `2026-12-14_CREW_HQ_intermediate_zoom_out_report.md`. 0 Blockers, 6 Majors, 13 Nits. It confirmed that all ten earlier Blockers are fixed.

| Finding | Summary | Resolution in `crew-hq.md` |
| --- | --- | --- |
| M1 | "Fresh and healthy" mixed with "good read" | Fixed: Glossary defines Healthy and Good read; input table; "Truth first" uses healthy; a repeated healthy push cancels nothing. Machine away keeps the last statuses |
| M2 | The two apps pick a different Chief | Fixed: one model function from a `hasChiefOfStaff` flag plus `chiefIdOf`; both adapters pass the flag (step 2 and step 5 rows) |
| M3 | List groups came from the 3D seat layout | Fixed: "The list stays" (groups from `hqListGroups`, no floor sub-headings, "No Dept."); step 2 rows for `HQ/list.ts` and `campus/model.ts`; step 4 names the deleted keys |
| M4 | Event memory had three owners | Fixed: events detected by the stage and passed in; director state holds only what is playing, cool-downs, event keys played, Chief's last roam |
| M5 | Second cut was not "data only" | Fixed: first cut ships only what its seven scenes use; 3b adds poses, props, spots, the extra and the new-hire walk-in, and does not block steps 4 to 6 |
| M6 | Step 7 had no mechanism on the desktop | Fixed: desktop stays English-only (Non-Goals); step 7 is phone keys only, with a "Done when" |
| N1 | Unknown status row | Fixed: plain idle, row deleted |
| N2 | Director not called when hand-offs arrive | Fixed |
| N3 | Desktop hidden conditions | Fixed: `WindowStatus.state` first; the view check is kept and the reason stated |
| N4 | `pending` input unused | Fixed: removed from the input; chip formula stated |
| N5 | Chip tap for an undrawn member | Fixed: opens its chat |
| N6 | Items missing from "Assumed, to confirm" | Fixed: items 10 to 14 |
| N7 | Diagram and "pure" | Fixed |
| N8 | Step 1 oversized | Fixed: director, scenes, events, player and the tracker move are in step 3 |
| N9 | Commands, channel, Jason's check | Fixed: commands named; step 6 has Jason's check. The trial channel for step 0 is under "Not decided here" |
| N10 | Three trims | Fixed: all three deferred (Non-Goals) |
| N11 | `--view 3d` | Fixed: step 1 only; removed in step 2 |
| N12 | Off-screen characters | Fixed: "at their current spot" |
| N13 | "Two differences" | Fixed: the list of differences |

## Stage 6 (comprehension) re-run on the revised document

Report: `2026-12-14_CREW_HQ_comprehension_report.md`. 0 Blockers, 10 Majors, 21 Nits.

| Finding | Summary | Resolution in `crew-hq.md` |
| --- | --- | --- |
| M1 | Desktop layout never described | Fixed: "Desktop today"; Overview tap sentence |
| M2 | Home, board, machine undefined | Fixed: Glossary; "Phone today" |
| M3 | Machine-away contradiction | Fixed: removed from the "off" mapping |
| M4 | Chief differs per app; `chiefIdOf` unstated | Fixed: see zoom-out M2; the rule is stated in the Glossary |
| M5 | "Hand-off" undefined | Fixed: Glossary, with the tracker's rule |
| M6 | New-hire rule and timing | Fixed: five numbered rules in reads; 3-minute limit; desktop only |
| M7 | Nobody owned effects | Fixed: the director returns effects and checks the limit; the stage plays them |
| M8 | Phone parity contradicted | Fixed: D10 restated with its exceptions; the list is desktop only; phone reach through Home |
| M9 | Fingerprint undefined | Fixed: Glossary with the command and both build ids |
| M10 | Steps 0 and 7 without "Done when" | Fixed |
| N1 to N4 | Rerun Cloud, EGM, "the stack", two-views steps | Fixed |
| N5 | Sixth status state | Fixed (plain idle) |
| N6 | Snap, driver | Fixed: Glossary |
| N7 | Room versus floor | Fixed: room or corridor stretch |
| N8 | Elevator second party | Fixed: not started while busy |
| N9 | Chief's Office walkway | Fixed: one walkway |
| N10 | Chip for undrawn | Fixed |
| N11, N12 | "Four in total"; battery wording | Fixed |
| N13 | Status lag versus mood | Fixed: "Truth first", Risks |
| N14 | New-hire scene had no step | Fixed: 3b |
| N15, N16 | `--view 3d`; WindowStatus and WindowState | Fixed |
| N17 | Undefined project terms | Fixed: Glossary; "the pack" and "test channel" reworded |
| N18 | Phone hand-off feed file | Fixed: `handoffFeed.ts`, step 6 |
| N19 | Exact phone commands | Fixed |
| N20 | "Accessible view" | Fixed: Goal 8 reworded |
| N21 | Chief of Staff status and tap | Fixed |

## Accepted as is

The one re-audit allowed is used. These are recorded, not fixed:

- The revised document has not been re-read by a reviewer after this last pass.
- Not verified in code: that the window-state push fires on every switch to Conversation view (the document keeps a second check for that reason); `me.workspace.name` on the phone; that the board's list order is creation order. Step 1 and step 5 start by confirming them.
- Which update channel carries step 0's phone trial is open ("Not decided here").
- The 3-minute new-hire limit and the elevator rule are new in this pass and unreviewed.
- Line numbers quoted in the stage 5 to 9 reports refer to earlier versions of the document.
- The earlier contested items stand: floor topology stays outside the set; no creation time in the input.

## Left for the owner

The items under "Assumed, to confirm" in `crew-hq.md` (14), which include the proposed "Executive Suite" wording for Chief's Dept. in lists.
