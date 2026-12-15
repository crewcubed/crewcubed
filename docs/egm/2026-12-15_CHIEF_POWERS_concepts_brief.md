# [CREW-CUBED] Concepts brief: polish Chief before he ships

* **Date:** 2026-12-15 · **Stage:** EGM brainstorm (anchored hypothesis) · **Author:** Claude Code/MBP
* **Builds on:** `docs/crew-cubed/our-chief.md` (phases 1a, 1b, 2; Jason's answers Q1, Q5, Q6, Q9).
* **Deviation from the EGM flow:** Jason is away until tomorrow, so the clarifying rounds could not happen
  with him. His words below are the anchor; every choice he has not made is written as an open question
  with a recommended default, and nothing here goes live without his GO.

## Jason's ask (2026-12-15)

> "Are the new Chief of Staff rules for Chief Done? Let's really polish him and make him a super power
> before we push him, by giving him, rules, connections and powers that the ReRun Chief doesn't have."

## Where things stand (read on `dev` 12d30a607 and in the hand-off table)

| Part of `our-chief.md` | State |
|---|---|
| 1a service (catalog, install, Depts., move, save as template, abilities, picture names, pins) | **Done**, on `dev`, deployed at `service.crewcubed.com`, phone update out. |
| 1a phone (Core Crew tab, Add to a Dept., Dept. actions) | **Done** (PR 87, 89, OTA). Not yet seen on a real phone by Jason. |
| Design doc `our-chief.md` + its EGM files | **Half**: written and reviewed, but only committed locally in `~/Code/crewcubed-quick-fixes` (branch `feat/crew-hq-2d`, not pushed). Not on `dev`. |
| 1b Chief's words: soul rewrite, `crew-cubed-help`, `crew-cubed-tools`, vocabulary test | **Not started.** `biz-in-a-box/core-crew/skill/chief-soul.md` still says "coworker", "Box", and sends Chief to `rerun_hub_search_docs`. `biz-in-a-box` is not a git repository. |
| 1b Chief MCP (`/mcp/v1/<token>`, 6 tools, Redis token records, limits) | **Not started.** No `/mcp` route, no Chief allow-list in `lib/hub.ts`. |
| 1b `ensureChief`, rotate, `backfill-chief.mjs`, `signup-duty` change | **Not started.** |
| Spikes S1 (where the Vault URL shows), S2 (org-key `add_vault_entry` lends an MCP to Chief) | **Not run.** S2 gates the whole MCP. |
| Phase 2 (confirm flow, full skills, Rerun template copies) | **Not started.** Rerun copy terms not read. |

So the answer to "are the new rules done?" is **no**: the rules exist only as a design; the live Chief
still runs the 2026-12-11 soul.

## Anchored hypothesis

Chief becomes the one coworker every Crew Cubed workspace starts with, and he is worth more than Rerun's
Chief of Staff because he (1) follows Crew Cubed rules and words, (2) comes with Crew Cubed's own
connections, and (3) holds powers the Chief of Staff does not have. Every power is one the organization
API really offers and the service already reaches, or reaches with one new allow-list entry.

### 1. Rules (his soul, versioned in the repo)

- Crew Cubed words only (Crew Member, Dept., Crew HQ, Core Crew, Chosen Crew, the phone app, the desktop
  app). Never Rerun, Chief of Staff, Box, coworker, app.crewcubed.com, "in the browser".
- Our help first (`crew-cubed-help` skill), Rerun's docs only for facts, restated in our words.
- Templates before building; ask an admin before `create_agent`.
- Proof before done (already in the soul), approvals for irreversible, one question at a time.
- A daily check-in that also reads spend pace and setup gaps (see powers).
- **Hypothesis to test:** the soul and skills move into the repo (`apps/crew-cubed-service/chief/`) with a
  version number, so the service that installs Chief (`ensureChief`) ships the exact text, a test lints
  every word, and a change is a reviewed PR. Today they sit in a folder with no history.

### 2. Connections (what he comes with)

- **Crew Cubed tools**: our MCP, lent to him by a secret URL in the Vault (S2 gate, as `our-chief.md`).
- **Crew Cubed help**: a skill with our own steps (phone and desktop), the same text as crewcubed.com/help.
- **Starter apps he offers, never connects himself**: mail and calendar through `suggest_service` when the
  person's work needs them. He cannot sign in for anyone; the soul says so.

### 3. Powers the Chief of Staff lacks (each grounded in the org API)

| Power | Org operation(s) | Why the Chief of Staff lacks it |
|---|---|---|
| **Spend watch**: where this month's credit went, by day, by model and by Crew Member; pace per day; who costs most. | `getWorkspaceUsage`, `getWorkspace` (credit), gated by `getWorkspaceAccess` `features.usage` | No usage tool in `apps/ui/lib/foreman/tool-defs.ts`. |
| **Crew for your trade**: match "I run a barbershop" to our Core Crew template by trade alias (101 trades in `biz-in-a-box/core-crew/skill/templates.json`) and install the whole crew into a Dept. | `listTemplates`, `listBoxes`, `createBoxes`, `installTemplates` | Installs Rerun's generic library one template at a time; knows no trades. |
| **Cube faces**: give a Crew Member Chief made a cube picture from our library. | `listCoworkerImages`, `updateCoworker {imageId}` | Rerun has no cube library; Chief of Staff does not pick faces. |
| **Workspace health**: one answer for what is switched off, which Dept. is empty, how much credit is left, whether setup finished. | `getWorkspace`, `listCoworkers`, `listBoxes` | Has team status only. |
| **Members list (names only)** for "who works here". | `listWorkspaceMembers` projected to name + role | Not offered to a coworker. |

The six tools of `our-chief.md` (list templates, install, list/create/rename Depts., list members) stay.

## Constraints

- Ceiling (`our-chief.md` Goal 6): Chief's tools never switch anyone on, delete, move, spend or reveal
  souls, URLs, emails or keys. Any member can make Chief call any tool.
- The org key stays in the service env. One allow-list per caller (app, chief).
- No hub changes. No deploy, no key, no live soul change, no backfill without Jason's GO.
- Customer AI cost: Jason accepted about 1,200 tokens per Chief turn (Q9). More tools cost more.

## Open questions for the review

1. Is spend data safe to give any member who asks Chief? Proposed: only when the workspace's `usage`
   feature is on (members already see it in the app then), else the tool refuses in words.
2. Is moving the soul into the repo worth it, or should it stay in biz-in-a-box?
3. Which of these can be built before S2 passes, so the work is not wasted if S2 fails?
4. Is a hand-written JSON-RPC MCP endpoint (stateless, three methods) better than adding
   `@modelcontextprotocol/sdk` to the service?
5. What is missing that would make Chief clearly better than the Chief of Staff for a small business owner?
