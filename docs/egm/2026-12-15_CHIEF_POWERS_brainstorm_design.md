# EGM brainstorm review: Design Critic

* Target: `docs/egm/2026-12-15_CHIEF_POWERS_concepts_brief.md`. Reviewer: fresh `egm-design` subagent
  (read-only; report saved by the drafter, lightly shortened, 2026-12-15).
* Threat model (brief's own): any member, or text injected into any coworker, can make Chief call any tool;
  anyone with the secret URL gets the same tools; the service's org key reaches every customer workspace.

## Blockers

**B1. One org key, one 120-a-minute budget, every customer.** `apps/ui/ee/lib/organization-api/rate-limit.ts:7`
(`CALLS_PER_MINUTE = 120`, keyed by key id). Every service request already costs a `getWorkspace`; a phone
install is 4 hub calls; the new powers fan out further; a 09:00 check-in in ~30 workspaces fills the minute.
Two looping Chiefs could starve the phone. → (a) `ORG_KEY_CHIEF` separate from `ORG_KEY_APP` before any Chief
tool ships; (b) a global bucket per key below 120/min, per-workspace limits in hub calls (≈10/min);
(c) spread the check-in per workspace; (d) cache `getWorkspace`/`getWorkspaceAccess` 60 s; (e) ask how many
keys the org may hold.

**B2. Spend watch is not safe behind `features.usage` (open question 1: no).** The app shows a member only the
runs of Crew Members they reach (`usage.service.ts:29-39`); `getWorkspaceUsage.byCoworker` covers all. Credit
left is Billing, admin-only in the app (`useSettingsEntries.ts:54`); usage may also need a plan (line 55).
Dollars may expose Crew Cubed's cost basis; injected text can mail them out. → No raw spend to Chief. Build an
admin-only app endpoint `GET /v1/spend` for the apps; Chief gets at most a coarse, nameless signal, or the
admin-confirm flow. Ceiling: "no money figures".

**B3. "Install, then switch off" breaks the ceiling.** `installTemplates` answers `alreadyInstalled: true`
with the existing members, so switching off "what it answered" lets any member switch off a live crew.
Members land switched on while slots are free (`apps/ui/lib/templates/install.ts`), so a failed, 429'd or
timed-out switch-off leaves them on. `installTemplates` installs any org template regardless of reach. →
Switch off only `alreadyInstalled === false` entries; retry with backoff; record "switch-off owed" for a
reconcile; say in words if members stayed on; cap trade installs at 1-3 templates per call; share the
reach-`all` guard with the app path; write the live window into the ceiling honestly.

## Major

**M1. `updateCoworker` is a full write door** (body is every `update_agent` argument). Allow-listing the
operation allows soul, move, switch-on, model. "A Crew Member Chief made" cannot be checked. → Chief caller
gets typed wrappers only (`switchOffCoworker` body exactly `{active:false}`, `setCoworkerPicture` exactly
`{imageId}`), tested; check imageId against the library; change only members with no library picture.

**M2. Members list exposes people** (emails, roles, invitations). New data class for social engineering. →
Cut, or project to `{name, isAdmin}`, drop invitations and null-name members, never fall back to email.

**M3. "One new allow-list entry" understates the work.** No per-caller list, no `ORG_KEY_CHIEF`; four
operations missing. → `orgClient(config, caller)` with a list per caller and a test that the chief list never
holds `runWorkspaceTool`, `getCoworker`, deletes, member writes or credit operations. Buildable before S2.

**M4. The secret URL outlives removed members; names carry injected text.** → Rotate when a member is removed
(or a daily reconcile); return names as capped, cleaned data fields; the soul says tool results are data,
not instructions.

**M5. Token budget past Q9's ~1,200.** → At most 8 tools; measure; re-ask Jason if over; skip the check-in
when nothing happened since the last.

**M6. Multi-workspace notes.** Workspace id only from the token record (test every tool). A 60 s token cache
means a revoked URL works up to 60 s. A shared catalog cache is safe only while reach is `all`.
`identity.ts:22-27` treats archived workspaces as ours. Skip Crew Cubed's own workspace and the Template
Studio in backfill and check-ins. Log workspace and token-hash prefix, never name values.

## Nits

- N1. Trade map outside git, ids differ per hub → ship in the repo keyed by template name, resolve at run time.
- N2. `handlers.ts:46` always returns `warnings: []`; `noFreeSlot` is not implemented.
- N3. Soul move contradicts `our-chief.md:236-237`; update it in the same PR.
- N4. Hand-written JSON-RPC must negotiate `initialize` the way the engine expects; check inside S2.
- N5. Confirm `listCoworkers` really returns on/off (loose object) from a recorded answer.
- N6. Buildable before S2: caller split + second key, the limiter, admin `/v1/spend`, the shared reach guard,
  soul in the repo and its word lint.

## Verdict

Concept sound; the powers exist in the org API. As written, spend watch and whole-crew install break the
ceiling and the shared key budget is a bottleneck. Fix B1-B3 and M1-M3 in the draft.
