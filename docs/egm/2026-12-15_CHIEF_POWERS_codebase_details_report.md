# EGM review: codebase details, `docs/crew-cubed/chief-powers.md`

Date: 2026-12-15. Reviewer: fresh `egm-codebase-details` subagent (read-only; report saved by the author session).
Paths are relative to the repo root.

## Confirmed against the code

- 120 calls/min counted per key id (`apps/ui/ee/lib/organization-api/rate-limit.ts:7`, `dispatch.ts:34`): a separate key gives a separate budget.
- `{active:false}` alone takes the short path in update_agent: manage check, then `deactivateAgent`, no engine call (`agents.ts:236-243`); org handler adds `agentId` from the path (`handlers.ts:309`).
- Five run states match `agentStatusSchema` (`packages/contracts/src/board.ts:57`).
- `listBoxes` returns `coworkerCount` (`organization-api-schemas.ts:331`).
- `getWorkspace` returns `status` and `credit.{usedMicros,leftMicros,given}` (`organization-api-schemas.ts:147,157`).
- `getWorkspaceAccess` returns effective settings under defaults.
- Engine keeps only tool-result text, drops `isError` (`hub-rpc.ts:22-26`).
- `mcp_register` accepts `${KEY}` in a header or the url (`self.ts:93,100`).
- Upstash `KV_REST_API_*` store exists; `identity.ts` maps only 404 to `notOurWorkspace` (status fix is real).

## Findings, ranked

1. **Blocker. Install safety breaks on timeout/retry.** Service aborts hub calls at 20 s (`lib/hub.ts:34`);
   the hub installs members serially (download + engine import each, `apps/ui/lib/templates/install.ts:68-103`)
   and keeps going after an abort, landing members switched on while slots are free
   (`apps/ui/app/api/_services/agent.service.ts:203-234`). A retry answers `alreadyInstalled: true` with those
   ids (`install.ts:47-50`), so "switch off only `alreadyInstalled:false`" leaves them on for good. Same on
   partial throws (`install.ts:100`) and partial failures (org service drops `failed`/`inactive`/`warnings`,
   `organization-templates.service.ts:261-262`). Fix: Redis intent record `chiefinstall:<ws>:<templateId>`
   (TTL) before install; "created by this call" = intent exists; on timeout/5xx re-call (idempotent) and switch
   off returned ids; longer install timeout and `maxDuration`; ceiling says the live window is the whole import.
2. **Major. Hub budget can run out mid-install.** Up to 3 + 3N calls, N ≤ 20. Hub 429 becomes `hubUnavailable`,
   `Retry-After` ignored. Fix: reserve 3+3N before installing (N from `listTemplates`), never let a limit refuse
   switch-offs, own error for hub 429 honouring `Retry-After`; note hub counts per process (approximate) and
   90/min caps the org at ~10 installs/min.
3. **Major. S2b contradicts path-only token and phone non-goal.** Fix: register
   `url: https://service.crewcubed.com/mcp/v1/${CREW_CUBED_KEY}` (allowed by `self.ts:93`) or also accept
   `Authorization: Bearer`; say S2b needs a token-issue endpoint and a phone screen, so it is out of this round.
4. **Major. "Token never reaches a log" overstated.** Rewrites can pass the path as a query (`?token=`);
   Vercel's request log records paths (our-chief.md R2 accepts this). Fix: test path and query forms, name the
   Vercel log as the accepted exception, never log `req.url`.
5. **Major. `SERVICE_PAUSED=writes` undefined for MCP.** Router splits by HTTP method; every MCP call is POST.
   Fix: map per tool; under `writes` only the changing tools answer paused.
6. **Major. Pace under-specified; ready computation exists.** `fastPace` undefined; `getWorkspaceUsage` carries
   `byCoworker` names. Hub already computes `spentPerDayMicros` (`organization-workspaces.service.ts:133`) via
   `getUsage`; console `runwayDays = floor(left / perDay)` (`console-alerts.ts:14-16`); `given:false` = own AI.
   Fix: reuse these, define `fastPace` exactly, own AI → `notShown`, decide runway past `period.end`.
7. **Major. MCP door has no status check.** `callerOf` is not used there. Fix: `getWorkspace` per call (or 60 s
   cache), refuse unless `active`; share with pace; count in budget.
8. **Major. Tool logic duplicated.** `lib/handlers.ts` already has the reach filter, deptId → name, duplicate
   refusal, box-name install, create-then-re-read (3 hub calls), rename with duplicate check. Fix: extract
   `(org, workspaceId, input)` cores both doors call; admin checks stay in the phone door; rename refuses
   duplicates; reuse `installCoreTemplateSchema`, `newDeptSchema`, `renameDeptSchema`, `sameDeptName`.
9. **Nit. MCP citations.** account-rpc.ts has its own helper copies; neither handles `ping`; engine uses
   `StreamableHTTPClientTransport` which also sends GET. Fix: copy from hub-rpc.ts, say `ping` is new, GET/DELETE → 405.
10. **Nit. Redis.** Extract the private Upstash runner from `pins.ts` into `lib/redis.ts`; token lookup and
    counters in one EVAL (INCR + EXPIRE as two REST calls is not atomic).
11. **Nit. Allow-list mechanism.** State the chief `OrgCall` type excludes `updateCoworker`; `switchOffCoworker`
    uses an internal client tools never see.
12. **Nit. Slot citation** is agent.service.ts, not install.ts.
13. **Nit. trades.json** is keyed by trade slug with a `templateName` field; mark as existing; test unique
    aliases across trades; report trades whose `templateName` is missing at run time.
14. **Nit. Unmarked amendments to our-chief.md:** limits 60/2,000 → 30/1,000; key `chieftok:` → `chieftok:v1:`;
    `crew_create_dept {names[]}` → `{name}`.
15. **Nit. Operations.** Make `ORG_KEY_CHIEF` from a durable owner account (keys die with their creator,
    `organization-api.ts:400`); `listBoxes` count includes Chief in Crew HQ; projection must drop `handle`,
    `look`, `created_at`; `crew_status crew` cannot show on/off (no `disabled_at`), say so.
