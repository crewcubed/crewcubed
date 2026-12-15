# [CREW-CUBED] Our Chief: stage 5 zoom-out (+ inventive) report, 2026-12-15

Target: `docs/crew-cubed/our-chief.md` (first draft, 449 lines). Fresh subagent (egm-zoom-out); inventive
transforms came from the brainstorm catalyst (`..._brainstorm_findings.md`, B1, B2, M11, M12).

| ID | Sev | Finding | Resolution |
|---|---|---|---|
| Z1 | Blocker | Lazy `ensureChief` on app calls writes into customer workspaces with no GO. | Fixed: removed. Only `signup-duty` and a hand-run reconcile (GO) write a Chief. |
| Z2 | Major | Goal 5 contradicted: members get admin-only actions via Chief; `crew_get_member`, `crew_pending_cards` expose content. | Fixed: Goal 6 states the grant honestly; both tools dropped. |
| Z3 | Major | Desktop Core Crew tab redundant (hosted library already lists org templates, `library-scope.ts`). | Fixed: desktop cut from phase 1; listed in Alternatives. |
| Z4 | Major | 1a carried Redis, idempotency, limits, breaker. | Fixed: 1a stateless, one `SERVICE_PAUSED`; Redis only in 1b. |
| Z5 | Major | HMAC + stored version token pays twice; grace and rename. | Fixed: opaque token stored hashed; A/B names; no grace. |
| Z6 | Major | Contradicts chosen-crew.md (keys, limits, route, plan). | Fixed in doc; chosen-crew.md aligned in PR 1, Q1. |
| Z7 | Major | chosen-crew.md C7 status blocks this build. | Q1 (amend C7). |
| Z8 | Major | Missing GO items: DNS, customer token cost, Rerun terms, contract upkeep. | Fixed: Cost section, R5, Q2, Q9. |
| Z9 | Nit | Soul sync scope creep. | Fixed: soul stays in biz-in-a-box; reconcile updates unedited souls only. |
| Z10 | Nit | Code-level detail; 120 s lock vs 60 s function. | Fixed: 60 s lock, find-before-create; detail trimmed. |
