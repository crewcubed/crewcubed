# EGM review: implementation readiness, `docs/crew-cubed/chief-powers.md`

Date: 2026-12-15. Reviewer: fresh `egm-implementation-readiness` subagent (read-only; report saved by the author session).

## Per-PR verdict

| PR | Verdict | Why |
|---|---|---|
| 1 Docs | ready-with-changes | No exact file list; our-chief.md contradicts this file in 8+ places, nothing marked superseded. |
| 2 Rules | not ready | Tests outside vitest/tsconfig scope; word test fails on Rule 1, Rule 2 and trades.json and lets plurals through; soul.md structure undefined. |
| 3 Callers + core | not ready | No pace formula; budget can block switch-off; no mechanism for the updateCoworker wrapper; install timeout leaves members on. |
| 4 MCP door | not ready | INCR+EXPIRE over REST not atomic; bad token / pause / Redis down / GET responses undefined; no token record schema or seeding for S2. |

## Findings (ranked)

1. **Blocker.** PR2 tests never run: add `chief/**/*.test.ts` to vitest include and `"chief"` to tsconfig include.
2. **Blocker.** Word test: decide scan scope (soul block + skills + tool answer strings, not trades.json),
   normalisation (collapse whitespace, fold quotes, lowercase), plural patterns, a line-level allow marker
   with a count cap, Rule 2 names `rerun_hub_search_docs`, trade names displayed without "Agent(s)" or skipped,
   required-word assertions.
3. **Blocker.** soul.md = the full current soul rewritten in Crew Cubed words, inside the marked block, with
   Rules 1-9 as one section; exact marker regex; `rules-versions.json` of block hashes so edits force a bump.
4. **Blocker.** Pace formula: notShown if `!features.usage || !credit.given`; perDay = used / daysElapsed;
   runsOutSoon if left ≤ 0 or daysLeft < 7; fastPace if daysLeft < days to period end; else onPace. Consider
   dropping getWorkspaceUsage (carries names and dollars). Table test with fixed now.
5. **Blocker.** Budget: reserve per tool up front (install = 3 + 3N), refuse before any write, never refuse
   switch-offs; tests for both edges.
6. **Major.** Install timeout/retry: Redis intent marker `chiefinstall:v1:<ws>:<templateId>` (TTL 1 day);
   on alreadyInstalled with marker, switch off returned ids; 3 attempts with backoff; tests.
7. **Major.** updateCoworker wrapper mechanism: chief `OrgCall<ChiefOperation>` excludes it; private send with
   body exactly `{active:false}`; exact-list test of CHIEF_OPERATIONS; test the MCP door sends the chief key.
8. **Major.** One atomic EVAL for counters; fixed windows by epoch minute / UTC day; refused calls count;
   initialize / tools/list / ping not counted; fake KV learns the script.
9. **Major.** MCP door edges: rewrite to `?token=` + `tokenOf`; check order pause → token format → lookup →
   status → limits → tool; unknown token = 404; GET/DELETE 405; batch -32600; bad JSON -32700; paused still
   answers initialize/tools/list; writes-pause per tool; Redis down = -32603; missing key = paused.
10. **Major.** Identity fix: lenient status parse, non-active → refuse; fake hub returns `status:'active'`;
    `assertActiveWorkspace` shared with the MCP door; better wording than "not a Crew Cubed workspace".
11. **Major.** `crew_status crew` projection: zod schema of list_agents, join Dept. by space_id, unknown status
    → offline, drop handle/look, say whether Chief lists himself; test extra fields dropped.
12. **Major.** Trade matching: schema, exact then substring match, resolution by exact templateName among
    reach-all templates; aliases unique test.
13. **Major.** Chief error codes live apart from the phone's enum; say how inputSchema JSON is produced.
14. **Major.** Token record: key, value `{workspaceId}` zod-checked, cache decision, seeding script for S2;
    this file wins over our-chief.md env names.
15. **Major.** Rule edits: how Chief knows tools are off; whether create/rename need ask_user; Rule 4 wording;
    name exact places for switch-on; Rule 9 vs check-in "one subject"; record pace in checkins; workspace
    timezone; quiet when tools off; Box label exception; define "Chief's Office".
16. **Major.** Shared fake hub (`lib/test-hub.ts`) and a named minimum test list.
17. **Major.** PR1 file list and "superseded by" banners in our-chief.md.
18. **Nit.** Generator runtime: pure `renderTradesSkill` + `.mjs` script + package script; skill frontmatter.
19. **Nit.** Fixed JSON log line; "never reaches our logs" (Vercel request log excepted).
20. **Nit.** Dept. tools reuse duplicate and name schemas; hub 429 → distinct "busy".
21. **Nit.** Say merge waits on P3, P4 and Jason's GO.
