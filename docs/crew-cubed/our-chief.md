# [CREW-CUBED] Our own Chief and the Crew Cubed service

> **Superseded in part by `chief-powers.md` (2026-12-15).** Chief's soul, skills, tools, limits, token record and
> MCP door follow that file where the two disagree; its "Amendments to our-chief.md" table lists each change.

* **Author:** Crew Cubed sync
* **Date:** 2026-12-15
* **Status:** Proposed (design, EGM draft + review, fixes applied). No code. Nothing is deployed, keyed,
  scheduled or written into a customer workspace without Jason's GO (see "What Jason must do").
* EGM files: `docs/egm/2026-12-15_OUR_CHIEF_*`. Shares one service with `chosen-crew.md` (Chosen Crew billing). This file owns the service's skeleton,
  identity, free template installs, Dept. changes and the Chief MCP; `chosen-crew.md` adds billing later.

## Summary

1. **Phase 1a (phone):** a small Crew Cubed service lets an admin, on the iPhone, add one of our templates
   to a Dept. and add, rename or delete a Dept. No Chief of Staff, no web app, no stored state.
2. **Phase 1b (Chief):** the service also serves an MCP server to our coworker Chief, reached by a secret
   URL lent to him in each workspace's Vault. Phase 1 tools only read lists and make additive changes an
   admin can undo. Chief's soul is rewritten in Crew Cubed's words, with our own help pages.
3. **Phase 2:** anything bigger (delete, switch on/off, models, other workers' skills) becomes a request an
   admin confirms in the phone or desktop app. **Phase 3:** Chosen Crew billing, after prices.
4. Two go/no-go spikes come before the MCP part of 1b (S1, S2). If S2 fails, the soul and help pages still
   ship, Chief names where to tap in our apps, and 1a stands.

## Jason's decisions (2026-12-15)

| # | Decision |
|---|---|
| J1 | Rerun gives our workspaces no Chief of Staff: "We need to train our own Chief." |
| J2 | "Whatever a Chief of Staff can do in ReRun, Chief has to do for us": install templates and Crew Members, manage Depts., and the rest. |
| J3 | Installs work on iPhone. |
| J4 | Customers are never sent to app.crewcubed.com: phone and desktop only, no "Open Web App". |
| J5 | A Crew Cubed service on crewcubed.com holds the organization key (Jason sets it in the host's env himself). It serves an MCP server for Chief and app endpoints for the apps. |
| J6 | Our template library = Core Crew, Chosen Crew, plus copies of Rerun library templates we pick. |
| J7 | New workspaces get Chief automatically. |
| J8 | Phases: 1 service + app installs + Chief MCP; 2 Chief's full skills; 3 Chosen Crew billing after pricing. |

## Words used here

| Word | Meaning |
|---|---|
| Rerun, the hub | Rerun is the platform our apps fork (AGPL). Rerun Cloud runs it; its web server and API are "the hub". Crew Cubed is one **organization** on Rerun Cloud, and every customer workspace belongs to it. |
| Crew Member | A coworker (agent) in a workspace. |
| Dept. | A Box (`spaces`): a group of Crew Members on the board. No machine of its own. |
| Chief | Our coworker named `Chief` in the Crew HQ Box of every customer workspace (since 2026-12-11). |
| Chief of Staff | Rerun's built-in assistant (`foreman`). Absent from organization workspaces. |
| HQ Chief, `signup-duty` | The Chief in Crew Cubed's own workspace, and his skill that creates a customer's workspace after payment (`~/Code/biz-in-a-box/core-crew/skill/signup-duty.live.md`). |
| Org key | `rko_…` organization API key: reaches every workspace of the organization. |
| Soul | A coworker's standing instructions. |
| Slot | A plan allows so many Crew Members switched on; switching one on takes a slot. |
| Template Studio | Crew Cubed's own workspace where our templates are built and captured. |
| The service | `apps/crew-cubed-service`, our server on Vercel. |

## The problem

The hub gives an organization workspace no Chief of Staff (`packages/contracts/src/board.ts`
`chiefOfStaff`; `organization-api.ts` `setChiefOfStaffImage`). Four things break:

1. **The phone cannot install a template.** Its Use Template drafts a request to the Chief of Staff
   (`docs/crew-cubed/phone-template-library.md`); without him it says "use the desktop app".
2. **The phone cannot add, rename or delete a Dept.** Same path (`apps/mobile/src/components/hq/deptActions.ts`).
3. **Our Chief cannot act on the workspace.** He is a plain coworker (`biz-in-a-box/core-crew/skill/
   install_chief.py`, soul `chief-soul.md`). He cannot create a Dept. or install a template. The org API
   cannot make a workspace key, and the org key must never sit in a client workspace.
4. **Our Chief speaks Rerun, not Crew Cubed.** Seen in Jason's workspace on 2026-12-15: asked to install
   the HR Manager template, Chief said he has no tool for it, searched Rerun's docs, and told the person to
   open the template library on Discover, pick from the Coworkers list, place it in a free spot of a Box
   ("in the classic view"), and run the guided setup; then offered to build an HR coworker himself. So he
   has `createAgent` and Rerun's docs search, no install, and Rerun's words and web-app steps.

The desktop app's hosted page already installs templates (Rerun's and our org templates with reach `all`,
`apps/ui/lib/templates/library-scope.ts` `organizationTemplatesInScope`) and changes Depts. for admins
without a Chief of Staff. Phase 1 changes nothing there.

## Goals

1. On the phone, an admin adds one of our templates to a Dept. and adds, renames or deletes a Dept. (J3, J4).
2. Chief does, through his own tools plus our MCP, every Chief of Staff ability the org API allows; the doc
   says which it cannot (J2).
3. Chief speaks Crew Cubed: Crew Member, Dept., Crew HQ, Core Crew, Chosen Crew, the phone app and the
   desktop app. He answers from our help pages, never from Rerun's docs, and never describes web-app steps.
4. Every new workspace gets Chief and his credential with no manual step (J7).
5. A Chief credential reaches one workspace only and can be rotated and revoked.
6. **Honest ceiling:** through Chief, any member (or text injected into any coworker) gets, beyond what Chief
   already does today (`createAgent`, which can make active Crew Members), only: list templates, every Dept.
   and member name (across Depts. the member cannot reach), install a template with its members switched
   off again, and add or rename a Dept. These are admin actions in the app: a small additive grant an
   admin undoes in a minute. Accepted as R1. The soul told Chief to ask an admin before `createAgent`; since
   2026-12-22 that tool is switched off and an admin approves on a card (`designs/chief-approvals.md`).
7. The org key lives only in the service's env.

**Measures:** install success rate on the phone (target 99% of attempts that reach the hub), Chief MCP error
rate, calls per workspace per day, Rerun words found in Chief's answers during the vocabulary test (target 0).

## Non-goals

Chosen Crew billing (`chosen-crew.md`). Hub changes. Chief inviting people (mails a human). Installing
Rerun library templates as they are (the org key cannot). Any desktop change in phase 1.

## What the hub allows (read in the repo, 2026-12-15)

| Fact | Where | Consequence |
|---|---|---|
| Typed org operations exist for templates and Depts.: `listTemplates`, `installTemplates` (into a Box named in `box`, else the first; repeat answers the existing members), `listBoxes`, `createBoxes`, `renameBox`, `deleteBox` (`confirm`), `listCoworkers`, `getCoworker`, `createCoworker`, `updateCoworker`, `getWorkspace`. | `packages/contracts/src/organization-api.ts`, `organization-api-workspaces.ts` | The service uses these, not raw tools, where one exists. |
| `runWorkspaceTool` runs any tool in `TOOL_ACCESS` as staff **admin**, `boxScope: all`, audited as "organization". | `apps/ui/ee/lib/organization-api/workspace-tools.ts` `staffActor`; `apps/ui/lib/mcp/key-access.ts` | Whatever Chief asks runs as admin, whoever asked him. |
| Rerun's library tools are excluded from it. | `workspace-tools.ts` `TEMPLATE_TOOLS` | Rerun library templates cannot be installed with the org key. |
| `listCoworkers` / `getCoworker` answer a loose object; `get_agent` includes each MCP server's `url`, the soul and the setup prompt. | `organization-api-schemas.ts` `toolResultSchema`; `apps/ui/app/api/_services/mcp-account/agents.ts` | Never pass these answers through: project to named fields. |
| A coworker's own MCP servers can carry header secrets only from its own variables, which the org API cannot set. `add_vault_entry` adds a custom MCP server by https `url`, lent to named coworkers; `rename_vault_entry` does not rename custom MCP servers; one server name per coworker. | `apps/engine/src/tools/builtin/self.ts`; `apps/ui/lib/mcp/vault-tools.ts` | The only automatic credential is a **secret URL**. Rotation alternates two fixed names. |
| A coworker with a shell can read the machine's coworker config. | engine snapshot `chief-of-staff-chat.txt` | The URL belongs to the workspace, not to Chief. |
| Every coworker gets Rerun's docs search (`hub` family, `rerun_hub_search_docs`). | `apps/engine/src/tools/catalog.ts` | Chief's soul must send him to our help pages first and forbid repeating web-app steps. |
| `GET /api/v1/me` with the person's token answers workspace id and `role` (optional). | `packages/contracts/src/board.ts`; `apps/mobile/src/api/client.ts` | Identity for app calls. |
| Approval webhooks carry `answer.by`, which is `null` when there is no author. | `apps/ui/lib/webhooks/hub-events.ts` `emitReplyWebhook` | A phase 2 option only (spike S3). |
| The phone cannot read org templates through the hub (RLS). | `phone-template-library.md` | The phone's Core Crew list comes from the service. |

## Chief of Staff abilities, and how our Chief does each

Sources: `apps/ui/lib/foreman/tool-defs.ts`, `onboarding-tools.ts`, `prompt.ts`, snapshots
`chief-of-staff-*.txt`. **Own** = a coworker tool Chief has (`apps/engine/src/tools/catalog.ts`). **MCP 1**
= our MCP, phase 1. **Confirm** = phase 2, an admin confirms in the app. **No** = not possible today.

| Chief of Staff ability | Our Chief | How |
|---|---|---|
| Team status, runs (`get_team_status`, `list_runs`, `get_run`) | Own | `team` family. |
| Send work to a Crew Member | Own | `call_agent`. |
| Create a Crew Member with a soul | Own | `createAgent` family. When a template exists, he installs it instead. |
| List Depts. | Own / MCP 1 | `list_spaces`; `crew_list_depts`. |
| Create, rename a Dept. | MCP 1 | `createBoxes`, `renameBox`. |
| Delete a Dept. | Confirm | Destructive. |
| List Crew Members | MCP 1 | `crew_list_members`: name, Dept., on/off, description only. |
| Read another Crew Member whole (`get_agent`) | No | Carries URLs and souls. |
| Move a Crew Member, switch one on or off | Confirm | Moving changes who can reach it; on spends a slot and the AI plan. |
| Rename, rewrite another's soul, delete it | Confirm | Admin-level or destructive. |
| Models and backups | Confirm | Spends the customer's plans. |
| Other workers' skills, schedules, triggers | Confirm | Changes their behaviour; triggers are credentials. |
| His own skills, schedules, memory | Own | `skills`, `schedule`, `memory` families. |
| Install a template (`install_template`) | MCP 1 | Our org templates only; members switched off after install, for an admin to switch on. Rerun library: **No**; our captured copies (J6, phase 2). |
| Install a shared Crew Member link | No | Not in the org API. |
| Apps for other Crew Members, Vault | Confirm | Credentials. His own: Own (`suggestService`, `requestSecret`). |
| Pending cards of others (`list_pending_cards`, `answer_card`) | No | Reads other people's threads, even with an admin's confirm. |
| Brain pages and skills | Own | `brain` family. |
| Databases | Own (shared DB) | `db_execute` in others' DBs: No. |
| Docs answers (`search_docs`) | Own | Our help skill first (`crew-cubed-help`); Rerun's docs only for facts, never their steps or words. |
| Invite a member | No (v1) | Mails a human. |
| Daily check-in | Own | Weekday 09:00 schedule from the install. |
| Screen gestures (`focus_agent`, `open_settings`, `recenter_board`…) | No | A coworker cannot drive the screen; he names the place in the phone or desktop app. |
| Onboarding interview, plan offer | No | Sign-up is ours (`signup-duty`). |
| Apply the asking member's own reach | No (v1) | The service cannot see who asks; covered by the ceiling (Goal 6). |

## Technical plan

### Pieces

```text
 phone ─(hub token)─▶ service /v1/*              ──(ORG_KEY_APP)───▶ hub org API ─▶ workspace
 Chief (engine) ─(MCP, secret URL)─▶ /mcp/v1/<t> ──(ORG_KEY_CHIEF)─┘
 HQ Chief signup-duty, backfill ─(OPS_SECRET)─▶ /ops/v1/*  ──(ORG_KEY_CHIEF)─┘
                                   └── Upstash Redis (1b): Chief records, rate limits
```

- **Service** `apps/crew-cubed-service`, one Vercel deploy per hub: production (`service.crewcubed.com`,
  `HUB_ORIGIN` = production hub); a staging deploy (`service-staging.crewcubed.com`) was planned and never
  made. The phone picks by update channel: `production` and `preview` (the Android APK, on the live hub)
  use production, `staging` the staging address; local builds read `EXPO_PUBLIC_CREW_CUBED_SERVICE_URL`.
- **Env** (Jason sets): `ORG_KEY_APP`, `ORG_KEY_CHIEF` (two write keys, revocable apart), `HUB_ORIGIN`,
  `OPS_SECRET`, `SERVICE_PAUSED` (`off | writes | all`); 1b adds `UPSTASH_REDIS_REST_URL/TOKEN`,
  `CHIEF_MCP_PAUSED`.
- **Hub module** `lib/hub.ts`: the only code holding a key; builds every call from the `organizationApi`
  registry; one allow-list per caller (app, chief, ops); a test fails on any call outside it.
- **Contract** `packages/contracts/src/crew-cubed-service.ts`: schemas below. `chosen-crew.md`'s planned
  `crew-cubed-chosen.ts` becomes part of it.

### Identity of a person (app endpoints)

Every app call carries `Authorization: Bearer <hub access token>` and `x-workspace-id`. The service calls
`GET {HUB_ORIGIN}/api/v1/me` with both headers and refuses unless the answer's workspace id equals
`x-workspace-id` (`wrongWorkspace`, test), then `getWorkspace` with the org key (404 or archived:
`notOurWorkspace`). The token is never stored or logged; besides that call it is sent to the hub only to read a Crew Member's
apps as the caller (`connect-apps.md`). Reads need membership; writes need `role: admin` (missing `role` =
not admin), except connecting apps, which needs `manage` on the Crew Member's Box.

### App endpoints (`/v1`, phase 1a)

| Endpoint | Who | Does |
|---|---|---|
| `GET /v1/catalog` | member | `core`: our org templates with reach `all`, from `listTemplates`. Cached 5 minutes. `library` (phase 2) and `chosen` (`chosen-crew.md`) are added fields. |
| `POST /v1/templates/install` `{templateId, deptId}` | admin | Template must be in the catalog. Dept. name from `listBoxes` (two with that name: `duplicateDeptName`); `installTemplates` with `box` (the hub switches new members on while slots are free, `organization-templates.service.ts`); members it left off come back as a `noFreeSlot` warning with their names. Dept. names compare trimmed and case-insensitive, as the hub's `boxFor` does. Repeat: `alreadyInstalled` with its Dept. |
| `GET /v1/depts` | member | `listBoxes`: `{id, name}`. |
| `POST /v1/depts` `{name}` | admin | `createBoxes`. |
| `PATCH /v1/depts/{deptId}` `{name}` | admin | `renameBox`. |
| `DELETE /v1/depts/{deptId}` | admin | `deleteBox` with `confirm`; a Dept. with Crew Members in it is refused in words. |
| `GET /v1/crew-members/{id}/sign-in/{key}` | manages the Crew Member | Where the phone signs in to an app it waits on, or a paid app's accounts (`connect-apps.md`). |
| `POST /v1/crew-members/{id}/sign-in/{key}` | manages the Crew Member | Marks the app connected after the phone's sign-in, through the hub's server action (`connect-apps.md`). |
| `POST /v1/crew-members/{id}/accounts` `{entryId}` | manages the Crew Member | Lends a paid app's account (`attach_vault_entry`). |

**Shapes** (zod in the contract): catalog item `{id, name, description, members: [{name, role}], art}`
where `art` is a picture URL from the service's `catalog/art.json` keyed by template id (default cube
otherwise). Errors: `{error: {code, message}}` with HTTP 400 (bad input), 401 (token), 403 (`notAdmin`,
`wrongWorkspace`, `notOurWorkspace`), 409 (`duplicateDeptName`, `alreadyInstalled`, `notWaitingOnSignIn`, `signInUnknown`), 403 `noBoxAccess`, 404
`crewMemberNotFound`, 503 `hubChanged` (the hub's server action changed), (`servicePaused`,
hub down). A worked install with members left off answers 200 with `warnings`. No rate limits or
idempotency store in 1a: every write is idempotent at the hub or by name, and the phone disables the button
while a call runs.

### Phone (phase 1a)

- **Library** (`apps/mobile/src/app/templates/index.tsx`): a **Core Crew** tab from a new hook
  `useCoreCrewCatalog(): {items, loading, error, refresh}` in `src/data/crew-cubed-service.ts`. Items map to
  `CrewCubedTemplateCard` props (`slug` = `core-<id>`, `tagline` = description, `agents` = members, art).
- **Detail:** a new route `src/app/templates/core/[id].tsx` (org templates have no slug), with **Add to a
  Dept.**: picker of existing Depts. + New Dept. → install → the board reloads. Members (non-admins) see
  "Ask an admin of your workspace to add it". `[slug].tsx` stays for Rerun templates.
- **Rerun's own templates** keep "Add it from the Crew Cubed desktop app" on the phone. `template-access.ts`: `installs` becomes Chief of Staff exists **or** `useCoreCrewCatalog` answered.
  `template-install-draft.ts` stays for Rerun workspaces.
- **Dept. actions** (`deptActions.ts`): `Options` gains `service: {create, rename, remove} | null` and
  `isAdmin`; without a Chief of Staff and with a service, New / Rename / Delete call `/v1/depts` (admins
  only; members see "Only an admin can change Depts."). Delete keeps its confirm.
- `src/data/crew-cubed-templates.ts` (Supabase, Rerun templates) is unchanged; the new file serves the
  service only, through `createApiClient` (`src/api/client.ts`) with `baseUrl` = `SERVICE_ORIGIN`.
- **Shipped builds.** The service is outside the hub's `mobileApi` registry, so it keeps the same rule on
  its own: paths carry `/v1`; within `v1` a response only gains fields and a request never requires what an
  older build does not send; a break is `/v2` beside `/v1` until no build reads `v1`.
  `scripts/crew-cubed-service-contract.mjs` snapshots the contract per shipped build into
  `apps/mobile/crew-cubed-service-contract/shipped/<build>.json`; root scripts
  `crew-cubed:service:contract` and `crew-cubed:service:contract:check`. JS only: ships by update.

### Chief's soul, words and help (phase 1b, needs no spike)

- **Words.** The soul gets a word list it must use: Crew Member (not coworker or agent), Dept. (not Box or
  space), Crew HQ, Chief's Office, Core Crew and Chosen Crew tabs, "the Crew Cubed app on your phone",
  "the Crew Cubed desktop app". Never: Chief of Staff, Rerun, service library, app.crewcubed.com, "in the
  browser"; Discover, classic view and Box only where our desktop screens still show that label (check the
  labels first, and name the screen's own word when he must).
- **Where things are.** A skill `crew-cubed-help` (the one source; crewcubed.com/help is built from it) holds our own steps, written from the phone and desktop
  screens (`crew-hq.md`, `phone-template-library.md`, `desktop-docs.md`): add a template, add a Dept.,
  switch a Crew Member on, connect an app. Chief answers from it first; Rerun's docs search only for facts,
  and he restates them in our words and our apps' steps.
- **Templates before building.** Asked for a worker we have a template for, Chief installs it (MCP) or, if
  the MCP is off, says "Open Templates in the Crew Cubed app, Core Crew tab, HR Manager, Add to a Dept."
  He builds a Crew Member from scratch only when no template fits, and says so.
- **Actions.** The line "Some things only an admin does in the app…" becomes: use the Crew Cubed tools for
  templates and Depts. (since 2026-12-22 an admin approves each on a card); for anything else name the place in the
  phone or desktop app. A skill `crew-cubed-tools` says when to use each tool.
- **Test.** A vocabulary test of ten questions (the HR Manager one first) run against a Chief in the
  Template Studio; any forbidden word or web-app step fails it.
- The reconcile rewrites the soul only where it still equals the text `install_chief.py` wrote (Q4); the
  skills are added everywhere. The soul stays in biz-in-a-box.

### The Chief credential (phase 1b)

- **Token:** 32 random bytes, base64url. Stored only as SHA-256 in Redis: `chieftok:<hash>` →
  `workspaceId`, and `chief:<workspaceId>` → `{state: issuing|live|removed, agentId, tokenHash,
  entryName, vaultEntryId, issuedAt}`. Each MCP call: one Redis read, plus a 60-second in-memory cache.
- **URL:** `https://service.crewcubed.com/mcp/v1/<token>`, added with `add_vault_entry` (kind `mcp`, name
  `Crew Cubed A` or `Crew Cubed B`, `agentIds: [chiefAgentId]`). Never in a soul, template, chat or hand-off.
  Chief's skills refer to "the Crew Cubed tools", never a server name.
- **Scope:** the workspace id comes only from the token record, never from tool arguments (test).
- **Rotate** (ops endpoint, or on suspicion): new token → record `issuing` → `add_vault_entry` under the
  other name → record `live` → `delete_vault_entry` the old one (`confirm`) → drop the old hash. No grace.
- **Revoke one:** delete the hash and the Vault entry, record `removed`. **Revoke all:** pause with
  `CHIEF_MCP_PAUSED`, then rotate each workspace from the ops job.
- **Logs:** the service's logger replaces the path segment after `/mcp/v1/` with the hash prefix (test).
  Vercel's own request log still shows paths: only Jason is on the Vercel team (R2).

### The Chief MCP server (phase 1b)

Streamable HTTP, stateless, JSON (`@modelcontextprotocol/sdk`). Six tools with short descriptions:

| Tool | Hub call | Answer |
|---|---|---|
| `crew_list_templates` | `listTemplates`, reach `all` | id, name, description, members |
| `crew_install_template` `{templateId, deptId}` | `listBoxes` → `installTemplates` → `updateCoworker active:false` on each new member | the new members, all **off**, and "an admin switches them on in the app" |
| `crew_list_depts` | `listBoxes` | id, name |
| `crew_create_dept` `{names[]}` | `createBoxes` | id, name |
| `crew_rename_dept` `{deptId, name}` | `renameBox` | id, name |
| `crew_list_members` | `listCoworkers`, projected | id, name, Dept., on/off, description; never URLs, soul, setup |

- **Ceiling (Goal 6):** no phase 1 tool leaves anything switched on, moves anyone, deletes or spends; the
  lists show names across all Depts. (admin reach), nothing more. Chief's own tools (`web`, mail) can still send out what he
  can read; the MCP adds nothing to what he reads.
- **Phase 2, built 2026-12-22** (`designs/chief-approvals.md`): a tool that changes something records a request (24 h); the
  phone and desktop show it to admins (`GET /v1/chief/requests`), and `POST /v1/chief/requests/{id}/approve` (identity +
  admin) runs it.
- **Never offered:** `create_agent_share`, `publish_file`, `db_execute`, `get_agent` whole, and
  `send_message` to outside.
- **Limits:** 60 calls a minute and 2,000 a day per workspace (Redis); over a limit the tool answers in
  words. `CHIEF_MCP_PAUSED` stops every tool with an error text; Chief then names the place in the app.
- **Audit:** one log line per call (workspace, tool, argument names, result, ms).

### `ensureChief` (J7, phase 1b)

`POST /ops/v1/workspaces/{id}/chief` (Bearer `OPS_SECRET`, key `ORG_KEY_CHIEF`, ops allow-list). Idempotent;
`SET NX` lock `lock:chief:<id>` for 60 seconds (the Vercel function limit), and every step re-reads what
exists first, so a second run after an expired lock finds and does not duplicate:

1. Record says `removed` (the customer deleted Chief): stop and answer `chiefRemoved` unless `recreate=true`.
2. Find Chief: recorded `agentId`, else a coworker named `Chief` in Box `Crew HQ` (or `Front Office`), else
   create him as `install_chief.py` does (Box `Crew HQ`, soul, picture "Chief", `createAgent` on until the workspace gets its link, weekday
   09:00 check-in) plus the two skills.
3. Credential (after S2): record `issuing` first; reuse an existing `Crew Cubed A/B` entry lent to Chief if
   its hash is recorded, else issue as in "Rotate". Then `live`.
4. Check: `list_vault` shows the entry lent to Chief.

Callers: **`signup-duty`** step 5 calls it instead of `install_chief.py` (its existing 3 tries, 10 minutes
apart, are separate calls); a **reconcile** job `scripts/backfill-chief.mjs` (dry run by default, `--apply`,
`--recreate`, `--remove`) for existing workspaces and after a revoke-all, run by hand on Jason's GO. The app
endpoints never write a Chief. `removed` is set by the reconcile when it finds the recorded Chief gone.

### Gates before the MCP part of 1b

| Spike | Pass | If it fails |
|---|---|---|
| S1 Where the URL shows (Vault screen, `list_vault`, audit rows) for a non-admin member | Hidden or admin-only | Ship anyway: the ceiling (Goal 6) is what a holder gets; note it in R2. |
| S2 Org-key `add_vault_entry` lends to Chief and his engine connects and lists the 6 tools | Works in the Template Studio | No MCP. Words and help still ship; Chief names places; 1a stands. Ask Rerun for a coworker-variable API (Q8). |

## Security and abuse

- **Org keys:** two write keys in Vercel env (Production) only; never in apps, repo, logs, chats or
  hand-offs. One allow-list per caller in `lib/hub.ts`.
- **Chief URL and prompt injection:** one workspace, six tools, the ceiling of Goal 6.
- **App calls:** hub identity, workspace match, admin for writes, workspace must be ours.
- **Ops:** `OPS_SECRET`, constant-time compare, only ensure, rotate and remove.
- **Replay and flooding:** every write is idempotent at the hub or by name; Chief limits in Redis; pauses.
- **Audit:** our log (person id from `/me`, `chief`, or `ops`) plus the hub's "organization" rows.

## Alternatives considered

- **Lend a workspace API key to Chief.** Rejected by drafter: the org API cannot make one, and it gives every
  member full admin reach.
- **Org key in Chief's Vault per workspace.** Rejected: reaches every client.
- **Phone asks our Chief in chat to install.** Rejected for installs and Depts.: needs the engine up, the
  customer's AI, and is slower. Chat stays for conversational asks.
- **Desktop Core Crew tab.** Rejected: the hosted library already shows and installs our templates.
- **Chief as an org template.** Rejected by drafter for now: unproven that the schedule and Crew HQ placement
  survive capture; existing Chiefs would get a second copy (Q3).
- **Lazy `ensureChief` on app calls; hub webhooks; cron.** Rejected: writes into customer workspaces with no
  GO and could recreate a Chief the customer deleted.
- **HMAC token with versions and a grace window.** Rejected: signed and stored at once; one opaque token
  stored hashed is simpler.
- **OAuth sign-in to our MCP** (who is asking). Later: needs our own authorization server.
- **Split executor holding the write key alone.** Rejected for v1: two deploys, little gained.
- **Take away Rerun's docs search from Chief.** Not possible from the org API; the soul steers him instead.

## Risks

| # | Risk | Accepted because / mitigation |
|---|---|---|
| R1 | A member gets Chief to add templates (switched off), Depts., or (already today) a new Crew Member. | Additive, undoable; since 2026-12-22 an admin approves each on a card, and `createAgent` is switched off (`designs/chief-approvals.md`). |
| R2 | The Chief URL leaks (shell, Vault screen, Vercel logs). | Ceiling of R1; rotate or revoke in one call. |
| R3 | The service is down. | Phone shows Try Again; Chief names the place; nothing breaks in the hub. |
| R4 | The org key reaches every client. | Env only; allow-lists; two keys; limits; logs. |
| R5 | Rerun's terms on driving workspaces through an outside service. | Q2. |
| R6 | Chief slips back into Rerun words from Rerun's docs. | Word list, help skill first, vocabulary test before each soul change. |

## Cost and operations

- **Vercel:** Hobby is non-commercial, so the project goes on a Pro team (about $20 a month per member at the
  time of writing; read Vercel's pricing first). **Spend: Jason's GO.** Two projects. Upstash (1b): free tier.
- **Customer AI:** the 6 tool definitions and the longer soul ride on every Chief turn in every workspace,
  paid by the customer's plan (about 1,200 tokens, measured at build). A decision for Jason (Q9).
- **DNS:** two CNAME records under crewcubed.com. `/v1` lives as long as a build reading it is installed.

## Failure modes

| Failure | Effect | Handling |
|---|---|---|
| Hub down or 5xx | Installs and tools fail | Answer in words; nothing retried silently. |
| Org key revoked | Every call 401 | "Temporarily unavailable"; Jason re-pastes. |
| New workspace has no machine yet | ensure refused | `signup-duty` retries (3 tries, 10 minutes). |
| Lock expires mid-ensure | A second run starts | Each step finds before it creates; record written first. |
| Redis down | No Chief lookups | MCP fails closed; app endpoints unaffected (no Redis). |
| Customer deletes Chief or his Vault entry | No MCP | Reconcile marks `removed` or re-adds the entry; Chief is recreated only with `--recreate`. |
| Plan full on install | Members off | `noFreeSlot` names them; the phone says how to make room. |

## Rollout and rollback

- **Phase 0:** Jason's decisions and setup below; `chosen-crew.md` C7 amended so only billing waits on
  prices (Q1).
- **Phase 1a:** contract, service (stateless), phone. Local stack first, then staging, then production on GO.
- **Phase 1b:** soul words, help skill and vocabulary test first (no spike needed); then S1, S2; Redis;
  credential, MCP, ops, reconcile, `signup-duty` change. Template Studio and Crew Cubed's own workspace
  before any customer; backfill on GO.
- **Phase 2:** Confirm tools, pending actions, full skills, Rerun template copies (Q5). **Phase 3:** billing.
- **Rollback:** `SERVICE_PAUSED`, `CHIEF_MCP_PAUSED`, revert the Vercel deployment; the phone shows Try Again
  and the old hints. `backfill-chief.mjs --remove` deletes the Vault entries on GO; the old soul text is
  kept in biz-in-a-box history.

## Test plan

- **Contract:** schemas, MCP tool list, catalog mapping. **Service** (vitest, fake hub): identity (non-admin, missing role, `wrongWorkspace`, other organization,
  bad token); allow-lists per caller; each endpoint and MCP tool; `crew_list_members` with a coworker that
  has a URL-bearing MCP server returns no URL or soul; workspace id only from the token; limits; rotate and
  revoke; ensure: adopt, create, `removed`, second run after a lost lock makes no second Chief or entry; log
  redaction of tokens and `authorization`.
- **Fake hub:** `apps/desktop-app/e2e/crew-hub-fixture.mjs` gains `/api/v1/me` with `role` and workspace id,
  and `/api/organization/v1/…` routes for the operations above (recorded real answers of `listCoworkers`,
  `listTemplates`, `listBoxes`), recording calls.
- **Phone:** unit tests for the Core Crew tab, the core detail route, Add to a Dept., Dept. actions; one
  simulator run against the local stack (`pnpm db:start`, `pnpm cloud env:local`) and the local service;
  captures at 375 and 768, light and dark.
- **Chief:** the vocabulary test (ten questions, HR Manager first) in the Template Studio. `pnpm crew-cubed:service:contract:check`, `pnpm mobile:contract:check` unchanged,
  `pnpm --filter rerun ts-check`.

## Open questions for Jason

| # | Question | Blocks | Proposed default |
|---|---|---|---|
| Q1 | Amend `chosen-crew.md` C7 so only billing waits on prices, and this design's choices (two keys, `/v1/templates/install` with `deptId`, Pro plan) win there? | 1a | Yes. |
| Q2 | Ask Rerun: may we copy their library templates, and may an outside service drive org workspaces this way? | 1b, phase 2 | Ask before 1b. |
| Q3 | Keep Chief created directly, not as a template? | 1b | Yes. |
| Q4 | May the reconcile rewrite Chief's soul where the customer has not edited it? | 1b | Yes; never an edited one. |
| Q5 | Which Rerun templates to copy (HR Manager first, since a customer asked), and turn Rerun's templates off for customers once copies exist? | Phase 2 | Pick 5; then yes. |
| Q6 | Publish our help pages at crewcubed.com/help (same text as the `crew-cubed-help` skill)? | Nothing | Yes. |
| Q7 | Move the rest of `signup-duty`'s API steps into the service so the HQ Chief no longer holds the org key? | Nothing | Yes, phase 2. |
| Q8 | If S2 fails, ask Rerun for a way to set a coworker variable through the org API? | 1b MCP | Yes. |
| Q9 | Accept about 1,200 tokens per Chief turn on customers' plans for the tools and the longer soul? | 1b | Yes. |

## What Jason must do

1. Create two organization **write** keys and paste them into each Vercel project's env, with `OPS_SECRET`;
   lend `OPS_SECRET` to the HQ Chief as a Vault secret (1b).
2. GO for: the Pro plan if not paid (spend), the two projects, the DNS records, Upstash (1b).
3. GO for each production deploy, the `signup-duty` change, the soul change in live workspaces, and the
   backfill into existing workspaces.
4. Answer Q1–Q9.

## Detailed implementation plan

A stack of pull requests on `dev`, each verified in the app (repo rules).

1. **Contract.** `packages/contracts/src/crew-cubed-service.ts` (create) + test: catalog item, install
   request and answer (`warnings`), Dept. shapes, error envelope and codes, `CHIEF_MCP_TOOLS` with input
   schemas, `ChiefRecord`. One marked `export *` line in `packages/contracts/src/index.ts`; row in
   `docs/crew-cubed/patch-surface.md`. Same PR: `chosen-crew.md` aligned (Q1).
2. **Service, 1a.** `apps/crew-cubed-service/` (create): `package.json` (name `@crew-cubed/service`, private,
   deps `@rerun/contracts` workspace, `zod`; Node 22), `tsconfig.json` extending the repo base,
   `vitest.config.ts`, `vercel.json` (root directory `apps/crew-cubed-service`, install
   `pnpm install --frozen-lockfile`, build `pnpm build:contracts`), README (env, run, deploy, rollback);
   `lib/identity.ts`, `lib/hub.ts`, `lib/log.ts`, `lib/errors.ts`; `catalog/art.json`; routes
   `api/v1/catalog.ts`, `api/v1/templates/install.ts`, `api/v1/depts/index.ts`, `api/v1/depts/[deptId].ts`;
   tests beside each. Fake hub routes in `apps/desktop-app/e2e/crew-hub-fixture.mjs`.
3. **Phone, 1a.** `src/config/brand.ts` (`SERVICE_ORIGIN` by channel, as `environment.ts` picks the hub),
   `src/data/crew-cubed-service.ts` (create: `useCoreCrewCatalog`, `installCoreTemplate`, Dept. calls),
   `src/app/templates/index.tsx` (Core Crew tab), `src/app/templates/core/[id].tsx` (create),
   `src/components/templates/DeptPicker.tsx` (create), `template-access.ts`, `components/hq/deptActions.ts`
   and its caller, texts in `src/config/crew-cubed-messages.ts`; `scripts/crew-cubed-service-contract.mjs`,
   `apps/mobile/crew-cubed-service-contract/`, root `package.json` scripts; tests beside each.
4. **Chief words, 1b** (outside this repo, on GO): `biz-in-a-box/core-crew/skill/chief-soul.md` (word list,
   templates before building, actions line), new skills `crew-cubed-help` and `crew-cubed-tools`,
   `install_chief.py` installs them; vocabulary test script beside them.
5. **Chief MCP, 1b** (after S1, S2). Service: `lib/redis.ts`, `lib/chief-token.ts`, `lib/ensure-chief.ts`,
   `api/mcp/v1/[token].ts` (MCP SDK server, 6 tools),
   `api/ops/v1/workspaces/[id]/chief.ts` (ensure, rotate, remove), `scripts/backfill-chief.mjs`; tests. On
   GO: `signup-duty.live.md` step 5.
6. **Docs.** This file kept current; `phone-template-library.md` (Install), `crew-hq.md` (answer 9),
   `desktop-docs.md` (customer help); EGM drift check after each step.

*Drafted with EGM (Elephant-Goldfish Model).*

## Jason's answers (2026-12-15)

- **Q1: yes.** Only Chosen Crew billing waits on prices. The phone installs (1a) and Chief's tools (1b) may ship first; `chosen-crew.md` C7 is amended to match.
- **Q5:** "We should have all our Core Crew templates and all the ReRun Templates." Copy every Core Crew template and every Rerun library template into our organization's library. Open point: Rerun's terms on copying their templates have not been checked. Jason will not ask Rerun (Q2), so read their terms before copying.
- **Q6: yes.** Publish our help pages at crewcubed.com/help. Each deploy still needs Jason's GO.
- **Q9: yes.** About 1,200 more tokens per Chief turn on customers' plans is accepted.
- **Q2:** not asked. Jason: "I can't work with ReRun on this." Q3, Q4, Q7 and Q8 keep the design's recommended answers unless Jason says otherwise.
- **Server sign-ins on the phone** (2026-12-15): "Wait for our service." No built-in list of catalog addresses in the phone; the service hands the phone the exact address (Phone section).
