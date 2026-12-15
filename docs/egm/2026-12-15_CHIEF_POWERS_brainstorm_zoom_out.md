# EGM brainstorm review: Zoom Out (simplicity and scope)

* Target: `docs/egm/2026-12-15_CHIEF_POWERS_concepts_brief.md`. Reviewer: fresh `egm-zoom-out` subagent
  (read-only; report saved by the drafter as returned, 2026-12-15).
* Not checked by the reviewer: `biz-in-a-box/core-crew/skill/templates.json` (outside the repo).

## Summary

1. Nothing in phase 1b is built. Jason's HR Manager fault (Rerun words, web-app steps, no install) is fixed by
   the soul, the help skill and the template tools. Ship those first.
2. Rerun gives our workspaces no Chief of Staff (J1), so customers never compare. "Better" means a working
   crew sooner, in our words.
3. Keep "Crew for your trade", as a skill (trade → template map) over the existing list and install tools.
4. Merge spend watch and workspace health into one `crew_spend` tool (credit left, pace, days the money
   lasts, top 3 spenders). 7 tools, not 9.
5. Cut cube faces (templates carry pictures; engine `create_agent` takes no `imageId`; widens Chief's use of
   `updateCoworker`). Cut the people list (privacy, little value).
6. The gap that matters most: installed Crew Members stay switched off. Do the admin-confirmed "switch on"
   before any other new power.
7. Q2: move the soul and skills into `apps/crew-cubed-service/chief/`, one version number.
8. Q3: before S2 build words, help, tools skill, trade map, word test, per-caller allow-lists and the tool
   functions. After S2: tokens, rotate, `ensureChief` credential, backfill, limits.
9. Run S2 first with a throwaway endpoint (one tool, one fixed token, no Redis).
10. Q4: hand-write the JSON-RPC. The hub already does (`apps/ui/lib/mcp/account-rpc.ts`, `hub-rpc.ts`).

## Findings, ranked

1. **Major, scope.** The brief adds three power areas on top of an unbuilt 1b; extra tools add tokens to every
   turn (Q9's 1,200 tokens were costed for 6 tools). → "Polished" = 1b as designed, plus at most one new
   power and one skill; the rest waits for the vocabulary test on a real Chief.
2. **Major, reuse.** "Crew for your trade" needs no new service code: a trade map in a skill, then
   `crew_create_dept` + `crew_install_template`. Before S2 it still works in words. Add a test comparing the
   map with `listTemplates`.
3. **Major.** Spend and health overlap; health is mostly data Chief gets already. → One `crew_spend`
   (`getWorkspace` credit + `getWorkspaceUsage`): spent, left, pace, last day at this pace, top 3 Crew Members.
   `crew_list_depts` shows member counts.
4. **Major, scope creep.** Cube faces: cosmetic; needs field filtering on `updateCoworker`. Drop this round.
5. **Major, scope creep.** People list: `listWorkspaceMembers` carries emails and invitations; names of real
   people to anyone who can talk to Chief. Cut.
6. **Major, gap.** Installed members stay off. Phase 2's first confirm tool should be "switch on these Crew
   Members"; until then Chief names the exact place in the phone app after every install.
7. **Nit.** Daily usage reads cost tokens every day. Weekly (Monday), or when pace runs out the credit
   before month end. A soul rule.
8. **Nit, reuse.** Reuse the existing Upstash store (`lib/pins.ts`, `KV_REST_API_*`) for Chief token records.
9. **Nit, structure.** Split `APP_OPERATIONS` per caller before Chief code exists. Chief's list:
   `listTemplates`, `installTemplates`, `listBoxes`, `createBoxes`, `renameBox`, `listCoworkers`,
   `updateCoworker` (only `active:false` after install), `getWorkspace`, `getWorkspaceUsage`,
   `getWorkspaceAccess`.

## Answers to the open questions

- **Q2:** move into the repo; version number in the soul's first line so a reconcile tells "our older text"
  from "edited by the customer". Until `ensureChief` exists, `install_chief.py` reads from the repo path.
  Changes `our-chief.md`'s "soul stays in biz-in-a-box": record as a decision.
- **Q3:** see summary 8 and 9.
- **Q4:** hand-written; copy the ~30 lines of `hub-rpc.ts` helpers. The engine drops `isError`, so every
  refusal must read as an error in its text.
- **Q5:** (a) our words and app steps, (b) trade → Dept. + crew in one turn, (c) switch on with one admin
  tap, (d) one plain sentence about money.
