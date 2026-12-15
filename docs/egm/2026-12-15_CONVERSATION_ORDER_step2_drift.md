# [CREW-CUBED] Conversation order, step 2 (service pins): drift report

Fresh reviewer, 2026-12-15. Branch `feat/service-pins` at `97fa034cd`. Read-only review; service tests run
(`npx vitest run` in `apps/crew-cubed-service`: 17 passed).

Docs checked: `docs/crew-cubed/conversation-order.md` (step table and "Step 2"),
`apps/crew-cubed-service/README.md`, `docs/egm/2026-12-15_CONVERSATION_ORDER_design_draft.md` section B.
Code: `apps/crew-cubed-service/lib/{pins,router,identity,errors}.ts`, `api/v1.ts`, `lib/router.test.ts`,
`packages/contracts/src/crew-cubed-service.ts` and its test, plus `apps/mobile/src/data/crew-cubed-service.ts`
for the shipped-build question.

## Findings

| # | Claim (where) | Verdict | Evidence |
|---|---|---|---|
| 1 | `GET /v1/pins` answers `{ pins, version }`, `{ pins: [], version: 0 }` before the first save (doc step 2) | MATCH, with an edge case (see bug B1) | `pins.ts:16,52-54`, `router.ts:37-40`, contract `crew-cubed-service.ts:133` |
| 2 | `PUT /v1/pins` takes `{ pins, version }` and answers the saved list at `version + 1` (doc) | MATCH | `pins.ts:56-61`, contract `:111,134` |
| 3 | Another device saved since: 409 `pinsChanged`, nothing stored (doc) | MATCH | `pins.ts:22,60`, contract `:47`, test `router.test.ts:167-173` |
| 4 | Any member reads and writes their own list; no admin needed (doc, README) | MATCH | no `requireAdmin` on the pins path (`router.ts:37-41`); key from `caller.userId` (`pins.ts:26`, `identity.ts:28`); contract `admin: false` (`:133-134`) |
| 5 | Caller checked with the hub (`callerOf`, `userId`, `workspaceId`); a workspace not Crew Cubed's is refused (doc) | MATCH | `router.ts:28` runs before the pins branch; `identity.ts:9-28`; test `router.test.ts:184-190` |
| 6 | A member can write only their own pins | MATCH | the body carries no user or workspace; the key is built only from the hub-checked caller (`pins.ts:26`); `x-workspace-id` must equal `me.workspace.id` (`identity.ts:20`) |
| 7 | Save keeps each id once, in order, drops `foreman` and `chief-of-staff` (doc) | MATCH | `cleanPins`, contract `:114`; test contract `:32-34` |
| 8 | At most 50 ids of at most 64 characters (doc, draft) | MATCH | contract `:106-108`. Note: the cap applies to the request before `cleanPins`, so 50 ids plus `foreman` is refused; harmless |
| 9 | Unknown ids are kept (draft B, contract comment) | MATCH | nothing filters against the workspace's agents |
| 10 | Chief is not stored by the clients; each device puts Chief first (doc) | MATCH as written; deliberate difference from draft B | draft B says Chief is "never stored"; the service does not enforce it (`NEVER_PINNED` holds only Rerun's ids, contract `:107`). Enforcement moved to clients (steps 3-4). Acceptable, disclosed |
| 11 | Key `pins:v1:<workspaceId>:<userId>` (doc) | MATCH | `pins.ts:26`; test `router.test.ts:164` |
| 12 | A save is one compare-and-set script, so two devices cannot both win (doc) | MATCH (atomic: one `EVAL`) | `pins.ts:19-24,48`. The real Lua is never executed by the tests: the fake Upstash re-implements the check in JS (`router.test.ts:24-28`) |
| 13 | Store down: 503 `storeUnavailable` (doc) | MATCH | `pins.ts:41-43`, contract `:50`; test `router.test.ts:177-179` |
| 14 | Upstash REST shapes `{ result }` / `{ error }` handled | MATCH | `pins.ts:42-44`: non-2xx, unparsable body or an `error` field all become `storeUnavailable`; `EVAL` result `1` compared with `=== 1` |
| 15 | `SERVICE_PAUSED=writes` pauses saves; reads stay (doc, README) | MATCH | `router.ts:20-21` (PUT is not GET); test `router.test.ts:184-186`. `all` also blocks `GET /v1/pins` (README says so) |
| 16 | Without `KV_REST_API_URL` / `KV_REST_API_TOKEN`, `/v1/pins` answers `servicePaused` (README) | MATCH | `router.ts:38`. Order: the hub check runs first, so an unsigned call still gets 401 |
| 17 | Store is Upstash Redis of the Vercel project, free plan, `iad1`, added by Jason 2026-12-15 (doc, README) | UNVERIFIABLE | outside the repo |
| 18 | Desktop sends the Supabase access token from the `sb-<project>-auth-token` cookie, checked by cookie name; step 4 proves the call (doc) | UNVERIFIABLE; DRIFT from draft B / review D1 (deliberate, disclosed) | draft B (`design_draft.md:89-94`) and review D1 made the spike blocking at the start of step 2 ("If it cannot be proved, stop and tell Jason"). Step 2 shipped with the spike only half done and the proof deferred to step 4 (`conversation-order.md:32-34`). If the desktop call fails, steps 3-4 are built on an unproved path |
| 19 | Step table: step 2 "built, not deployed" | MATCH | code and tests present; no deploy config change |
| 20 | README endpoint list and settings table | MATCH | `README.md:9-11,21-22` vs `router.ts:9,37-41` |
| 21 | Contract test "only admins write" excludes `savePins` | MATCH | contract test `:14-16` |
| 22 | Shipped phone builds and the new error codes | No exposure | `pinsChanged` and `storeUnavailable` are thrown only on `/v1/pins` (`pins.ts:43,60`), which no shipped build calls (`apps/mobile/src/data/crew-cubed-service.ts` has no pins call). A shipped build that did receive one would fail `crewCubedServiceErrorSchema` (closed `z.enum`) and show the generic "Crew Cubed answered 409." with `code: null` (`mobile .../crew-cubed-service.ts:33-34`), not crash |

## Bugs and risks

**B1 (medium): an unreadable stored value wedges that person's pins for good.**
`readStored` (`pins.ts:28-36`) turns anything that fails `pinListSchema` into `null`, and `getPins`
(`pins.ts:53`) then answers `{ pins: [], version: 0 }`. The Lua script does not agree:
- Corrupt JSON: `cjson.decode` raises (`pins.ts:21`), `EVAL` returns `{ error }`, every save answers 503
  `storeUnavailable`, forever.
- Valid JSON that fails the schema (most likely in future: a later tightening of `PINS_MAX` or the id
  length, or a missing/odd `version`): the script reads the real stored version N (or `nil`, which is never
  equal to a number), so `PUT {version: 0}` answers 409 `pinsChanged`; the client re-reads, gets version 0
  again, and loops with no way out.
The doc's promise "the device reads again and applies its one change on top" fails in both cases. Fix
options: make `GET` answer `storeUnavailable` when the stored value is present but unreadable, or read the
version leniently (`z.object({ version: z.number().int().min(0) }).passthrough()`) so GET reports the real
version; and in Lua wrap the decode in `pcall` and treat a non-number version as 0 (or overwrite). Only
this code writes the key today, so it is a latent bug, not a live one.

**B2 (low): the Lua script itself has no test.** The fake store (`router.test.ts:24-28`) mirrors the
intent in JS. Checked by reading: Upstash REST takes the command as a JSON array and accepts numbers
(`1`, `expected`); Redis passes all ARGV as strings; `tonumber(ARGV[1])` yields a Lua number and
`cjson.decode` turns the stored integer `version` into a Lua number, so `3 ~= 3` is false and the compare
is correct for every integer version the schema allows. Recommend one check against the real store
(GET, PUT 0, PUT stale, PUT current) before the deploy is called done.

**B3 (low): no store-replica caveat in the doc.** If the Upstash database ever gets read regions, a `GET`
may answer a stale version and the next save is refused once more; the CAS stays correct. Single-region
`iad1` as documented avoids it. Unverifiable from the repo.

**Not bugs (checked):**
- Race: two saves at the same version: the single `EVAL` runs atomically in Redis, the second sees the
  new version and answers 0 → 409. Correct.
- Upstash `GET` on an absent key answers `{ result: null }` → `readStored(null)` → `null` → empty list.
- A request `version` higher than stored is refused as `pinsChanged`, which is what the client needs.
- `api/v1.ts` exports `PUT`, so Vercel routes `PUT /v1/pins` to `handle`.

## Result

Docs and code agree on every endpoint, shape, status, limit, key and pause behaviour. One disclosed drift
from the reviewed plan (the desktop-credential spike, row 18) and one latent bug (B1). No fix applied
(read-only review).
