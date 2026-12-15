# EGM review: comprehension (naive reader), `docs/crew-cubed/chief-powers.md`

Date: 2026-12-15. Reviewer: fresh `egm-comprehension` subagent (read-only; report saved by the author session).
Mode: REVIEW. First reader assumed: Jason, non-engineer.

## Paraphrase (reviewer's)

Chief's instructions ("soul") and three help files ("skills") move into this repo, with a block of 9 rules
(Crew Cubed words only, phone and desktop steps, template before building, confirm before creating, no
dollars, tool output is data, ...). A test checks that block for banned words. Chief gets six tools through
the Crew Cubed service: list templates by trade, install a template into a Dept. with members switched off,
list / create / rename Depts., and one status tool (Depts., Crew Members, an on-pace signal with no numbers).
Under the hood: a separate key, rate limits, a secret per-workspace token, logs. Nothing goes live; four PRs
merge on Jason's GO; every tool waits on spike S2. Section 4 needs engineering knowledge and the doc never
says Jason may skip it.

## Ranked findings

1. **Blocker. First screen answers "done?" but not "what superpowers?"** The ask ("rules, connections and
   powers Rerun's Chief doesn't have") is answered only in one buried sentence under the tool table; the
   first screen is an engineering table (hand-off numbers, PR numbers, hash, Vault, MCP, S1/S2) and never
   says what Jason must do (GO on PRs, GO on S2, answer P1-P5). Suggested plain-language short answer:
   not done; what he gets (rules, know-how, powers); the S2 catch; what I need from you.
2. **Major. Ceiling contradicts install safety.** Ceiling says installed members end switched off and
   "never switch-ons"; install section says the hub switches them on and a failed switch-off leaves them
   on ("still on: ..."), so not "for seconds". Ceiling also omits Crew Member descriptions (200 chars).
3. **Major. "Chief" vs "Chief of Staff" never settled.** Add a names line.
4. **Major. Open questions not answerable as written.** Split P1 (no dollars / later admin spend screen);
   P2 explain "injected text" and the cost of yes; P4 say where the key is made and what goes wrong without
   it; P5 say every customer admin does a one-time step. Missing asks: accept the brief live window; accept
   that the barbershop flow ends with an admin switching members on; GO to merge; GO to run S2; Rerun terms
   for copying templates.
5. **Major. Unclear what exists.** Say which PRs are written / open / planned.
6. **Major. Undefined terms.** Soul, skill, MCP, Vault, hub, org key, reach-`all`, spikes, phases, Q-refs,
   cube faces, Template Studio, Brain, EGM, token budget, field pinning. Add a short glossary; mark
   Section 4 "for engineers".
7. **Major. Pace signal half-defined.** Define `onPace` and `fastPace`; Rule 9 timing ambiguous (could nag
   daily while `runsOutSoon`). Proposed: Mondays, plus the first day it turns `runsOutSoon`.
8. **Major. "The rest is parity he needs" unexplained.** Say why we rebuild what Rerun's Chief does.
9. **Major. Goal 4 overclaims.** The test checks wording and format, not behaviour; behaviour is the
   manual vocabulary run.
10. **Nit. Garbled sentences.** R1 "phase 2 asks Rerun-free alternatives"; "sends him to Rerun's docs";
    "copy terms unread"; "admin-only app endpoint" vs "spend screen"; "(see the end)".
11. **Nit. First-screen noise.** Move hand-off numbers, hash, local path lower.

## Reviewer summary

Not done as a doc for Jason: the "no" is clear, the superpowers are buried, decisions are missing. Biggest
content issue is the ceiling vs install-safety contradiction. Fix: plain first screen, glossary, align the
ceiling, define pace states, say which PRs exist.
