# [CREW-CUBED] Drift report: connecting apps from the phone (2026-12-15)

EGM drift check (`egm-drift-report`) of `docs/crew-cubed/` against the code, on branch
`crew-cubed/connectors-4-docs` (tip `fd09e3c4b`; stack `8adf01816` service, `7f826b437` phone OAuth,
`5ef735110` paid-account picker, `fd09e3c4b` docs). Read-only: no file but this one was changed.

Every finding gives the doc line, the code line, and which side looks wrong. "Doc" means the doc should be
fixed to match the code; "code" means the code should change; "both" means a decision is needed.

---

## Part 1: the stack's own docs and the docs that describe the same flows

## connect-apps.md

- **Known gap 4 is wrong: the Crew Cubed desktop does not use the closed route.**
  Doc `connect-apps.md:63-64` says the desktop "opens the same closed route for OAuth apps
  (`apps/ui/lib/desktop-shell/service-sign-in.ts`): to check by hand". Code:
  `apps/desktop-app/src/main/identity.ts:24-27` leaves `'oauth'` out of `BASE_CAPABILITIES` for this reason,
  so `desktopServiceSignInAvailable()` (`apps/ui/lib/desktop-shell/service-sign-in.ts:24-26`) is false and
  `McpOAuthAuthorize.tsx:99`, `ComposioConnect.tsx:62` and `ManagedConnect.tsx` run the web app's own popup,
  kept inside the app by `apps/desktop-app/src/main/crew-cubed/sign-in-window.ts` and
  `main-window.ts:156,170`. The ticket route (`/connect` → `startUrl`,
  `apps/ui/app/api/v1/_lib/service-view.ts:71-73`, `/api/oauth/mobile/start` on the request's own host)
  would also hit Composio and managed apps, not only OAuth apps, if the capability came back.
  **Doc is wrong.** Replace gap 4 with: the desktop drops `oauth`, so it runs the web popup; the web app's
  server action marks an OAuth app connected there.
- **Known gap 3 is stale: managed sign-ins can never run on a Crew Cubed workspace.**
  Doc `connect-apps.md:60-62`: "Whether managed sign-ins work on the live hub is not checked yet", and the
  table row `connect-apps.md:22` describes a managed path that ends on its callback or `/api/oauth/claim`.
  Code: `apps/ui/app/api/oauth/managed/[provider]/start/route.ts:39` calls `assertSignInOffered` before any
  hop, and `apps/ui/lib/services/editions.ts:53-56` throws `signInNotOffered` for every managed sign-in on a
  white-label workspace; `packages/contracts/src/brand.ts:36-38` makes every organization workspace white
  label. **Doc is wrong** (the answer is known: always refused). The phone comment
  `apps/mobile/src/lib/crew-cubed-web-connect.tsx:29-30` ("Managed sign-ins ... end on the claim of
  app.crewcubed.com") describes a path that cannot happen on our workspaces: **code comment is stale**.
  The same guard refuses Rerun-registered MCP servers (`editions.ts:56`), so the `oauth` row never reaches
  `startOnRerunHost` (`apps/ui/app/api/mcp/oauth/start/route.ts:42-44`); say so, since the design draft
  expected the service to refuse those (`preRegistered`) and the service does not
  (`apps/crew-cubed-service/lib/sign-in.ts:28-33`).
- **The first paragraph overstates what the proxy closes.**
  Doc `connect-apps.md:11-13`: Rerun's phone sign-in "(`/api/oauth/mobile/start`, then
  `/api/v1/agents/{id}/services/{key}/authorized`) is closed on organization hosts: ... the proxy answers 404
  for `/api/oauth/mobile` and `/api/oauth/host`". Code: `apps/ui/lib/brand/host-paths.ts:8` and
  `apps/ui/proxy.ts:128` close only the `/api/oauth/mobile` and `/api/oauth/host` prefixes; `/authorized`
  (`apps/ui/app/api/v1/agents/[id]/services/[slug]/authorized/route.ts:13-20`) is served on our host but
  needs a parked claim only the closed start produces. Known gap 1 (`connect-apps.md:51-52`) calls that
  `/authorized` flip "the closed route". **Doc is imprecise**: say the start is closed, and `/authorized`
  is unusable without its claim.
- **"The answer must name the same server" is stricter than the code.**
  Doc `connect-apps.md:23`. Code `apps/mobile/src/lib/crew-cubed-web-connect.tsx:122-124` (`endOf`) also
  accepts a success that names no server (`result.serverName === undefined`). The hub's MCP callback always
  names it on a success (`apps/ui/app/api/mcp/oauth/callback/route.ts:23-25`), so this is harmless.
  **Doc** (say "a success naming another server is refused") or tighten the code; low priority.
- **"The sheet loads only the hub's `/api/` paths" leaves out `/favicon.ico`.**
  Doc `connect-apps.md:16`. Code `crew-cubed-web-connect.tsx:156-159` also allows `/favicon.ico`, which is
  the sheet's own base URL (`:184`). **Doc**, minor.
- **Two references point at nothing that matches.**
  - `connect-apps.md:3-4` links `docs/egm/2026-12-15_CONNECTORS_IN_APP_review.md`: the file does not
    exist, and the design draft says its review was never run
    (`docs/egm/2026-12-15_CONNECTORS_IN_APP_design_draft.md:116-120`). **Doc**: remove the link or run
    `/egm:egm-review` and write the file.
  - `connect-apps.md:49` cites the design's "Open decisions", and the code cites "design, Open decision 1"
    and "Open decision 2" (`apps/mobile/src/lib/crew-cubed-connect.ts:44,50`). The draft has "Open
    questions for Jason" (`design_draft.md:107-114`), and its #1 is pre-registered apps and #2 paid apps
    "connected on the desktop", not "an OAuth app is not marked connected" and "a first paid account".
    **Both**: record these two gaps as Jason's decisions somewhere real, then fix the doc and the two code
    comments to point there.
- **The fallback to Rerun's closed route is not written down.**
  Doc `connect-apps.md:30-31` says routing is "called first by Rerun's `connect`". Code
  `crew-cubed-connect.ts:24-28` returns `null` when the app cannot be read or its `pendingAuth` is `null`,
  and `apps/mobile/src/lib/oauth-connect.ts:59-63` then runs Rerun's `connectService`, whose URL is
  `/api/oauth/mobile/start` on our host (404). **Doc** should say what the customer sees then (or **code**
  should answer `notYet` instead of handing back).

## our-chief.md

- **Identity: "The token is used for that call only" is no longer true.**
  Doc `our-chief.md:175`. Code: the sign-in route forwards the person's hub token to the hub a second
  time, to read the Crew Member's apps with the caller's own session
  (`apps/crew-cubed-service/lib/router.ts:49`, `bearerOf`; `lib/sign-in.ts:42-47`). It is still never stored
  or logged. **Doc is wrong**: say the token is also used to read a Crew Member's apps as the person.
- **"Writes need `role: admin` ... a non-admin Dept. manager is refused in v1" is contradicted.**
  Doc `our-chief.md:175-176`. Code: `POST /v1/crew-members/{id}/accounts` is a write that lets a non-admin
  through when they hold `manage` on the Crew Member's Box (`lib/sign-in.ts:36-40,56-64`), and the contract
  marks both new routes `admin: false` (`packages/contracts/src/crew-cubed-service.ts:173-174`). The new
  table rows (`our-chief.md:188-189`) say "manages the Crew Member" but the rule two lines above was not
  amended. **Doc is wrong.**
- **The error list misses the stack's codes.**
  Doc `our-chief.md:192-195` lists 400/401/403 (`notAdmin`, `wrongWorkspace`, `notOurWorkspace`)/409
  (`duplicateDeptName`, `alreadyInstalled`)/503. Code
  `packages/contracts/src/crew-cubed-service.ts:28-30,54-56` adds `notWaitingOnSignIn` (409),
  `signInUnknown` (409) and `noBoxAccess` (403); `crewMemberNotFound` (404) is now also answered by the
  sign-in route (`lib/sign-in.ts:46,70`). **Doc** (this stack). The list already lacked older codes:
  `notInCatalog`, `deptNotFound`, `crewMemberNotFound` (404), `deptNotEmpty`, `pinsChanged` (409),
  `notOrgTeam` (403), `storeUnavailable` (503) (`crew-cubed-service.ts:11-31`).
- **The organization key the phone door uses grew to `runWorkspaceTool`, which no doc records.**
  Doc `our-chief.md:104` warns that `runWorkspaceTool` "runs any tool in `TOOL_ACCESS` as staff admin"; the
  service section (`our-chief.md:165-166`) and `chief-powers.md:209` say only that `orgClient` keeps
  `APP_OPERATIONS`. Code `apps/crew-cubed-service/lib/hub.ts:10` now adds `listCoworkers`,
  `listBoxMembers`, `getCoworker` and `runWorkspaceTool` to `APP_OPERATIONS`; the service's own Box check
  (`lib/sign-in.ts:55-64`) is the only guard on what it runs (`list_vault`, `attach_vault_entry`). **Doc**:
  list `APP_OPERATIONS` and say the app key may run any workspace tool, so every new use needs its own
  check. (Narrowing it to two tools would need a hub change; not proposed.)

## chief-powers.md (section 4 and the soul)

- **Section 4 "Callers and keys" does not name the app door's operations.** See the `runWorkspaceTool`
  finding above: `chief-powers.md:209` vs `lib/hub.ts:10`, which cites "chief-powers.md, section 4" as its
  source (`hub.ts:2-3`). **Doc.**
- **"Admin checks stay in the phone door" now has a second kind of check.** Doc `chief-powers.md:216`.
  Code `lib/sign-in.ts:55-64` (`requireManage`: admin, else `manage` in `listBoxMembers` of the Crew
  Member's Box). **Doc**: add the Box manage check.
- **Chief's soul still sends app changes to the desktop.** Doc `chief-powers.md:103` lists the help
  skill's sources without `connect-apps.md`. Code `apps/crew-cubed-service/chief/soul.md:77-79` says
  "other Crew Members' ... apps and Vault entries" are admin-only and to "say in one line where they click
  in the Crew Cubed desktop app"; `chief/skills/crew-cubed-help.md:43-47` has no phone Connect step, no
  paid-account picker and no "tell Crew Cubed support" case. Since this stack, any member who manages the
  Crew Member connects apps and lends a paid account on the phone. **Code (soul and help skill) and doc**:
  add `connect-apps.md` to the help skill's sources and write the phone steps; bump `rules-versions.json`.

## mobile-app.md

- **No word on the service or the sign-in sheet.** Doc `mobile-app.md:6-8` says the app "talks to the hub
  ... through its `/api/v1` routes", and "Talking to the hub" (`:44-57`) covers only `mobileApi`. Code: the
  phone also calls the Crew Cubed service (`apps/mobile/src/config/crew-cubed-service.ts:16`,
  `src/data/crew-cubed-service.ts`, `src/lib/crew-cubed-connect.ts:77-84`) and loads the hub's
  `/api/oauth/*` and `/api/mcp/oauth/*` in a web-view sheet (`crew-cubed-web-connect.tsx`, paths in
  `packages/contracts/src/crew-cubed-hub-routes.ts:16-21`). **Doc**: add a "Connecting apps" line pointing
  at `connect-apps.md`, and name the service.
- **Crew HQ paragraph: older drift, see Part 2.**

## crew-hq.md

- No drift from this stack. Answer 17 (`crew-hq.md:136`) keeps "tool connections (OAuth) and their
  callbacks" on app.crewcubed.com, which matches the sheet; no text says the phone points to the desktop to
  connect an app, and `connect.onDesktop` appears nowhere in the code or `docs/crew-cubed/`.

## desktop-app.md

- **"Sign-in" says a service's sign-in uses the system browser; the Crew Cubed desktop does not.**
  Doc `desktop-app.md:79-80` ("sign-ins (Rerun's, a service's, a model provider's) always use the system
  browser") and `:91-92` ("A service's sign-in (Gmail, an MCP server) takes the iOS app's chain: a ticket,
  the browser, a claim back through the scheme"). Code: `apps/desktop-app/src/main/identity.ts:24-27` drops
  `oauth`, and `crew-cubed/sign-in-window.ts:1-7` keeps the web app's sign-in popup in an app window with a
  Chrome user agent (`patch-surface.md:111` records the patch). **Doc is wrong** (not from this stack, but it
  describes the same flow and feeds connect-apps gap 4).

## crew-cubed-service.ts and crew-cubed-hub-routes.ts (contracts)

- `packages/contracts/src/crew-cubed-hub-routes.ts:14-15` says the sheet loads only the hub's API "(docs/
  crew-cubed/our-chief.md)"; that rule is written in `connect-apps.md:16`, not `our-chief.md`. **Code
  comment**: point at `connect-apps.md`.

---

## Part 2: Older drift (not from this stack)

## our-chief.md

- File plan `our-chief.md:431-435`: `lib/log.ts`, `catalog/art.json`, and per-route files
  `api/v1/catalog.ts`, `api/v1/templates/install.ts`, `api/v1/depts/index.ts`, `api/v1/depts/[deptId].ts`
  do not exist; the service has `catalog/art.ts` and one router, `api/v1.ts` → `lib/router.ts`. Also
  `our-chief.md:192` (`catalog/art.json`). **Doc.**
- `our-chief.md:217,440` `scripts/crew-cubed-service-contract.mjs` and `:299,447`
  `scripts/backfill-chief.mjs` do not exist (`apps/crew-cubed-service/scripts/` holds only
  `chief-token.mjs`; backfill is phase 1c per `chief-powers.md:258`). **Doc** (mark as not built).
- `our-chief.md:166` "one allow-list per caller (app, chief, ops)": `lib/hub.ts:10,14` has app and chief
  only; there is no `/ops/v1` door (`apps/crew-cubed-service/api/` holds `mcp.ts`, `v1.ts`). **Doc** (ops is
  phase 1c).
- `our-chief.md:162-163` env `UPSTASH_REDIS_REST_URL/TOKEN`; code reads `KV_REST_API_URL`/`TOKEN`
  (`lib/router.ts:10`). `chief-powers.md:280` amends this, but the line in `our-chief.md` was not changed.
  **Doc.**
- `our-chief.md:180-190` endpoint table omits shipped routes: `PATCH /v1/crew-members/{id}/dept`,
  `POST /v1/crew-members/{id}/template`, `GET /v1/abilities`, `GET /v1/picture-names`, `GET`/`PUT /v1/pins`
  (`lib/router.ts:37-46`; contract `crew-cubed-service.ts:167-172`). **Doc.**
- `our-chief.md:436` `src/config/brand.ts` holds `SERVICE_ORIGIN`; code has it in
  `apps/mobile/src/config/crew-cubed-service.ts:16`. **Doc.**

## chief-powers.md

- `chief-powers.md:240` "(`identity.ts` today only refuses a 404)": the phone door now refuses a
  workspace that is not `active` (`apps/crew-cubed-service/lib/identity.ts:35-45`). **Doc** (drop "today").
- `chief-powers.md:103-105,109` place the skills at `skills/crew-cubed-*.md`; they live at
  `apps/crew-cubed-service/chief/skills/`. Fine if read relative to `chief/`, but the table never says so.
  **Doc**, minor.

## mobile-app.md

- `mobile-app.md:123-126`: Dept. actions "each sends an exact instruction to the Chief of Staff ...
  without a Chief of Staff the sign says to change Depts. in the Crew Cubed desktop app". Code
  `apps/mobile/src/components/hq/deptActions.ts:47-57` goes through the Crew Cubed service for an admin
  when there is no Chief of Staff, and shows the desktop line only with no service; `crew-hq.md:128`
  (answer 9) already says so. **Doc.**

## crew-hq.md

- `crew-hq.md:604-605,621` (phone file plan): `apps/mobile/src/components/hq/art/corporate.ts`,
  `hq/art.test.ts` and `hq/Stage.tsx` do not exist; the phone has `art/corporate/` (pictures),
  `art.ts`, `Stage.ts` and `Stage.test.ts`. **Doc** (the plan was not updated to the build).

## Other docs

- Skimmed `building-languages.md`, `building-rename.md`, `conversation-order.md`, `crew-dept-words.md`,
  `crew-hq-numbers.md`, `cube-portraits.md`, `desktop-docs.md`, `face-menu.md`, `local-shell-pages.md`,
  `patch-surface.md`, `phone-preferences.md`, `phone-template-library.md`, `template-cards.md`,
  `two-views.md` for paths and claims touching this flow. No further drift tied to connecting apps; deeper
  checks of these are in today's earlier reports (`docs/egm/2026-12-15_*_drift*.md`,
  `2026-12-14_*_DRIFT_REPORT.md`).

## Resolution (PR 5/5 of the stack)

- Fixed in docs and comments: items 1–7, 9, 10 of the stack's own drift.
  - `connect-apps.md`: what is closed, the managed refusal, the desktop, fallback to Rerun's route, the `runWorkspaceTool` guard.
  - `desktop-app.md`: app sign-ins.
  - `our-chief.md`: token use, who may write, error codes.
  - `chief-powers.md`: `APP_OPERATIONS` and the manage check.
  - `mobile-app.md`: connecting apps.
  - The contracts and mobile comments.
- Item 4: the review and "Open decisions" live on the design branch (#103). `connect-apps.md` now says so. This stack is based on `dev`, which does not have that branch.
- Not fixed here: item 8, Chief's soul and help skill, which still send app changes to the desktop. That is Chief's rollout (Chief PRs, Jason's go), so it is listed as a follow-up.
- Older drift: left as found, out of scope.
