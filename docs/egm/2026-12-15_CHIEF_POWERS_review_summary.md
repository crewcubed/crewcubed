# EGM review summary: `docs/crew-cubed/chief-powers.md`

Date: 2026-12-15. Three fresh reviewers read the draft: codebase details, implementation readiness,
comprehension. Reports: `2026-12-15_CHIEF_POWERS_{codebase_details,implementation_readiness,comprehension}_report.md`.

## Verdict before fixes

Not ready: PR 2-4 not buildable as written; first screen did not answer Jason's question.

## Fixed in the reviewed draft

| Finding (reviewers) | Fix |
|---|---|
| Install timeout or retry leaves members on for good (codebase 1, readiness 6) | Redis install marker, 55 s install timeout, switch off `alreadyInstalled` entries when the marker exists, 3 tries per switch-off. |
| Hub budget can run out mid-install (codebase 2, readiness 5) | Reservation per tool before any change; switch-offs never refused; hub 429 → `busy`. |
| Pace undefined (all three) | `chief/pace.ts`: `getUsage.spentPerDayMicros`, console `runwayDays`, `< 7` runsOutSoon, `< 14` fastPace; `getWorkspaceUsage` dropped. |
| Word test broken (readiness 2) | Normalisation, plural patterns, allow marker (max 2 lines), code spans skipped, tool names named. |
| Tests outside vitest/tsconfig scope (readiness 1) | `chief` added to both. |
| Soul structure undefined (readiness 3) | Whole soul inside the block; `rules-versions.json` hashes. |
| `updateCoworker` mechanism (codebase 11, readiness 7) | `chiefClient` allows an exact list; `switchOffCoworker` sends its own `{active:false}`. |
| INCR+EXPIRE not atomic (codebase 10, readiness 8) | One EVAL over three windows; runner moved to `lib/redis.ts`. |
| MCP door edges (codebase 5, readiness 9) | Order of checks, 404 for bad token, 405, -32600/-32700/-32603, per-tool `writes` pause. |
| MCP door has no status check (codebase 7, readiness 10) | `getWorkspace` per `tools/call`; phone door too. |
| Tool logic duplicated (codebase 8) | Cores extracted from `lib/handlers.ts`, shared by both doors. |
| S2b contradicts token design (codebase 3) | Token in the registered url; S2b moved to phase 1c. |
| Log claim overstated (codebase 4) | `req.url` never logged; Vercel request log named as accepted. |
| Ceiling vs install safety (comprehension 2) | Ceiling states the live window and the still-on case. |
| First screen, names, glossary, questions (comprehension 1, 3-8) | Plain short answer, names line, glossary, P1-P8 rewritten, missing GOs asked. |
| No place to switch a member on (found while fixing) | Only the desktop has it (Crew Member → Settings → Switched off). Rule 5 names it; P6 asks for a phone switch. |
| Amendments unmarked (codebase 14, readiness 17) | "Amendments to our-chief.md" table; note at the top of our-chief.md. |

## Left open

P1-P8 for Jason. Spike S2. A tap-through of the desktop switch-on steps before rollout.
