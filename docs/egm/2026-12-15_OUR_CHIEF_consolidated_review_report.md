# [CREW-CUBED] Our Chief + the Crew Cubed service: consolidated EGM review, 2026-12-15

Target: `docs/crew-cubed/our-chief.md` (design only; nothing built, committed, deployed). Brainstorm:
`..._concepts_brief.md`, `..._brainstorm_findings.md`. Stages with fresh subagents: 5 zoom-out, 6
comprehension, 7 design critic, 8 intermediate zoom-out, 9 implementation readiness.

## Verdict

**Ready for Jason's decisions (Q1-Q9); phase 1a is buildable once Q1 is answered.** Phase 1b's MCP part is
gated on spikes S1 and S2; its soul and help part needs no spike.

## Status by severity

- Blockers: 5 (Z1 lazy writes without GO; D1 URL/soul leak; R3 org templates have no slug; ZZ1 install
  switches members on; brainstorm B1/B2 member admin reach, resolved by the honest ceiling). **All fixed.**
- Majors: about 40. Fixed, except D12 ordering (kept for the 450-line limit) and Z7 (needs Jason, Q1).
- Nits: fixed.

## Traceability of the main changes

| Change | Source |
|---|---|
| Phase 1a phone-only and stateless; desktop unchanged | Z3, Z4, zoom-out brainstorm M1/M2 |
| Typed box operations; catalog shapes; core route by id | R1, R3, R9 |
| Workspace match on `/me` | D9, C10 |
| Six MCP tools, projected member list, no pending cards, no `get_agent` | D1, D2, ZZ5, ZZ8 |
| Install switches new members off (MCP); move/switch-on Confirm | ZZ1, D3, D4 |
| Honest ceiling incl. `createAgent` and cross-Dept. names | C4, Z2, ZZ3, ZZ4 |
| Opaque hashed token, A/B Vault names, no grace | Z5, D5, C5 |
| `ensureChief` only via `signup-duty` and GO'd reconcile; tombstone | Z1, D6, D7, D8 |
| Gates S1/S2 with fallbacks | D11 |
| Crew Cubed words, help skill as one source, vocabulary test | coordinator evidence, ZZ5, ZZ6 |
| GO items: Pro plan, DNS, Upstash, token cost, Rerun terms | Z8, brainstorm N1 |

## Open for Jason

Q1 amend chosen-crew C7 and align it; Q2 Rerun terms and template copies; Q3 Chief stays direct-created;
Q4 soul rewrite where unedited; Q5 which Rerun templates (HR Manager first); Q6 crewcubed.com/help; Q7 move
signup-duty API steps into the service; Q8 ask Rerun for coworker variables if S2 fails; Q9 customer token
cost. Plus GO for keys, Vercel Pro, DNS, Upstash, deploys, signup-duty change, soul change, backfill.
