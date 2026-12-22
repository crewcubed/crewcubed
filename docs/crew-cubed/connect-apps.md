# Connecting apps from the phone

[CREW-CUBED] Crew Cubed's own page, not part of Rerun. Design and review: `docs/egm/2026-12-15_CONNECTORS_IN_APP_design_draft.md`
and `docs/egm/2026-12-15_CONNECTORS_IN_APP_review.md`, on the design branch (#103). "Open decisions" below
refers to that draft's section of the same name.

A Crew Member waiting on an app shows **Connect** on the phone. Many customers have no desktop, so the phone
connects every kind of app itself and never says "connect from the desktop" (Jason, 2026-12-15).

## Our window first, the browser on request (2026-12-19)

A sign-in runs on app.crewcubed.com by default, so an app's consent screen names Crew Cubed. Run on Rerun's
address, an app that reads the client's metadata document (ElevenLabs, Notion) names Rerun and app.rerun.build,
and iOS names app.rerun.build in its "wants to use … to sign in" prompt. Jason chose our window by default, with
a link to the browser for a sign-in that cannot finish there (an email link) (2026-12-19).

- **Phone:** the sheet below. On iOS its "Trouble signing in? Use your browser" link (`browser` end of
  `crew-cubed-web-connect.tsx`) hands the sign-in back to Rerun's code, whose `signInClaim`
  (`apps/mobile/src/lib/oauth-connect.ts`) opens the hub's ticket link on app.rerun.build
  (`throughRerunSignIn`, `crew-cubed-connect.ts`): Rerun's route is closed on our address (below), but app.rerun.build
  runs the same servers and takes the same signed ticket. The auth session catches the `rerun://oauth/callback`
  return itself, and the app claims the sign-in on app.crewcubed.com. Android builds from APK 52 answer
  `rerun://oauth/callback` (an intent filter in `app.config.ts`, narrow: only that host and path), so the link shows
  there too; an older Android build shows none, because its phone update never carries this code (the manifest
  change gives APK 52 a new runtime).
  **The link is hidden on both phones (2026-12-21):** `app.rerun.build` shows Rerun's name, ElevenLabs's "not registered"
  warning, and to a person with no Rerun account Rerun's own sign-in page. It returns when Rerun serves
  `/api/oauth/mobile` on organization addresses (asked 2026-12-19): then `RERUN_SIGN_IN_ORIGIN` becomes our own address
  and `BROWSER_SIGN_IN_OPEN` turns on, in one phone update.
- **The sheet over the app's sheet (iOS):** iOS presents a modal only from the screen in front, so the app's connect
  and Vault entry sheets (`app/connectors/connect.tsx`, `entry.tsx`) mount a `WebConnectHost` of their own; the host
  mounted last shows the sign-in. A server the service cannot name (ElevenLabs) goes to Rerun's route in the
  browser instead of an error.
- **Which server a Crew Member's app signs in to:** the service first asks the hub, with the person's session, for
  the sign-in it holds for the app (`getServiceDetailsAction`, the action behind the web app's Connect button;
  `lib/sign-in.ts`, `lib/hub-actions.ts`), so an app like ElevenLabs signs in on app.crewcubed.com in the sheet.
  Only when the hub holds none does it guess from the Crew Member's own servers.
- **Google sign-ins that need a popup:** a provider whose Google sign-in opens a popup (Firebase's
  `/__/auth/handler`, ElevenLabs) cannot finish in the sheet: the web view loads the popup in place of the page that
  waits for it. On that page the sheet hands the sign-in to the browser route by itself; while the browser link is hidden (above),
  it closes and asks for another way to sign in, such as email (`connect.googlePopup`). The desktop's window keeps
  real popups, so it finishes there.
- **Desktop:** the `oauth` capability is off (`identity.ts`), so the web app runs the sign-in in its own popup.
  Its bar, "Trouble signing in? Use your browser" (`apps/desktop-app/src/main/crew-cubed/browser-sign-in.ts`),
  closes the popup and runs Rerun's desktop sign-in itself: the bar knows the app from the start request the web
  app sent before opening the popup, the page asks its hub for a ticket (`{route}/connect`), `openExternal` opens it
  on app.rerun.build (`rerun-sign-in.ts`), the browser returns through `rerun-desktop://oauth/callback` (registered
  by `channelSchemes`), the page claims it (`{route}/authorized`) and reloads. A Mac that also runs Rerun's desktop
  app may hand that return to whichever app registered the scheme last.
- If Rerun opens its route on organization addresses, the browser can become the default again with our name on it.

Rerun's phone sign-in starts on `/api/oauth/mobile/start`, which is closed on organization hosts: on
app.crewcubed.com the proxy answers 404 for `/api/oauth/mobile` and `/api/oauth/host`
(`apps/ui/lib/brand/host-paths.ts`). Its last step, `/api/v1/agents/{id}/services/{key}/authorized`, is served,
but needs the claim only that closed start parks. The web app's own sign-in routes are served there, but
they need a web session. So the phone opens a sheet (`apps/mobile/src/lib/crew-cubed-web-connect.tsx`) that
carries the phone's session as the hub's cookie for ten minutes, starts the sign-in on the hub, follows the
provider and comes back. The sheet loads only the hub's `/api/` paths (and its favicon), never its pages.

## What happens for each kind (`pendingAuth` from the hub)

| Kind | Path | Ends |
| --- | --- | --- |
| `composio` | Sheet: `POST /api/oauth/composio/start {agentId, key}` | `/api/oauth/composio/callback`; the hub marks the app connected |
| `managed` | Sheet: `POST /api/oauth/managed/{slug}/start {agentId, key}` | Refused by the hub on every Crew Cubed workspace (`signInNotOffered`, see known gap 2); the sheet shows the refusal |
| `oauth` (the app's own MCP server) | Service `GET /v1/crew-members/{id}/sign-in/{key}` → sheet: `POST /api/mcp/oauth/start {agentId, serverName, mcpUrl}` | `/api/mcp/oauth/callback`; an answer that names another server is refused. Then the service marks the app connected (`POST /v1/crew-members/{id}/sign-in/{key}`) |
| `app` (LinkedIn Pro, WhatsApp Pro) | Service lists the workspace's accounts → native action sheet → `POST /v1/crew-members/{id}/accounts {entryId}` | The account is lent to the Crew Member |
| An entry of the workspace's Vault (the Apps screen, Rerun 0.16.0) | Sheet tries `POST /api/oauth/composio/start {vaultItemId}`, then `/api/oauth/managed/{slug}/start {vaultItemId}`, then `/api/mcp/oauth/start {vaultItemId, serverName: slug}`; each refuses an entry of another kind (`vaultEntryOtherServer`) and the next is tried | The callback stores the sign-in on the entry. Then the service turns an MCP entry active (`POST /v1/vault/{entryId}/signed-in`); a Composio or managed entry is already active |

After each one the phone reads the app back from the hub, and shows it connected only when the hub says
`active`. A cancelled sheet is read back once. Composio and managed keep the hub's word if the read lags.

A Vault entry is read back from the workspace's Vault (`listVault`) until it is `connected`. Rerun's own Vault
route (`POST /api/v1/vault/{id}/connect`, then `/api/oauth/mobile/start`) answers "Not found" on our host, so
`runVaultConnect` in `oauth-connect.ts` calls `connectVaultOnCrewCubedHub` only. An entry whose MCP server is
not named after its catalogue slug is refused by the hub (`vaultEntryOtherServer`), and the sheet shows that.

Routing: `apps/mobile/src/lib/crew-cubed-connect.ts`, called first by Rerun's `connect` in
`apps/mobile/src/lib/oauth-connect.ts` (marked `[CREW-CUBED]`). When the app cannot be read or waits on nothing,
it hands back to Rerun's route, whose start answers 404 on our host.

## The service's routes

Code: `apps/crew-cubed-service/lib/sign-in.ts`. Contract: `signInTargetSchema`, `lendAccountSchema` in
`packages/contracts/src/crew-cubed-service.ts`.

- **`GET /v1/crew-members/{crewMemberId}/sign-in/{key}`** (any member who manages the Crew Member):
  1. Reads the Crew Member's apps from the hub **with the caller's own session** (`listAgentServices`). The entry
     whose key is `key` must be `needs_auth` (else `notWaitingOnSignIn`, 409). A hub 403 or 404:
     `crewMemberNotFound`.
  2. Manage check (below).
  3. LinkedIn Pro or WhatsApp Pro: `runWorkspaceTool list_vault`, keeping the paid accounts of that app that are
     `connected` and not already held by the Crew Member. Answers `{kind: 'app', accounts: [{id, name, account?}]}`.
     Slack Pro is not listed: its accounts cannot be lent.
  4. Otherwise `getCoworker`: the servers whose name is one of the entry's `toolNames` and whose address is
     `http(s)`. Exactly one, with no `${VAR}` in it, answers `{kind: 'oauth', serverName, mcpUrl}`. Anything else
     is `signInUnknown` (409). A secret never leaves the service.
- **`POST /v1/crew-members/{crewMemberId}/sign-in/{key}`**, after the sheet's sign-in succeeded: the same entry
  check (a paid app is refused), the manage check, then the web app's server action `markServiceAuthorizedAction`
  run as the person (below). Answers 204.
- **`POST /v1/vault/{entryId}/signed-in`**, after the sheet signed in a Vault entry: the web app's server action
  `markVaultEntryAuthorizedAction` run as the person, which checks they may add to the Vault and leaves a
  Composio or managed entry as it is. Answers 204.
- **`POST /v1/crew-members/{crewMemberId}/accounts` `{entryId}`**: manage check, then
  `runWorkspaceTool attach_vault_entry {entryId, agentId}`. Answers 204. Refused while writes are paused.

**Manage check.** The organization key reaches every Box, so the service checks what the hub would: an admin
passes; anyone else must be `manage` in `listBoxMembers` of the Box `listCoworkers` gives the Crew Member.
Otherwise `noBoxAccess` (403).

**The app key now runs workspace tools.** `APP_OPERATIONS` includes `runWorkspaceTool`, which runs any tool of
the workspace as the organization. The service calls it with two fixed tool names only (`list_vault`,
`attach_vault_entry`), never one from the request, and only after the manage check.

## Marking an OAuth app connected: the hub's server action

The hub's MCP callback stores the token but leaves the app `needs_auth`: the web app marks it connected with the
server action `markServiceAuthorizedAction(agentId, key)`, and Rerun's phone route for it is closed on our host.
Jason chose (2026-12-15) that the service runs that same action. It is isolated in
`apps/crew-cubed-service/lib/hub-actions.ts`:

- **Finding it.** Next.js names an action with a hash salted per build, so the id changes on every deploy of the
  hub. The service reads the hub's `/` page, fetches the scripts it lists, and takes the id from the web app's own
  reference to the action by name (`createServerReference)("<id>", …, "markServiceAuthorizedAction")`). Kept 10
  minutes; looked up again once when the hub answers `x-nextjs-action-not-found`.
- **Calling it.** `POST /` with `next-action: <id>`, the arguments as React's reply encoding, and the person's own
  `Authorization` and `x-workspace-id`, which the hub's server session reads as it does for its API routes. The
  action checks the person's `manage` access itself. The answer is read from the RSC stream (row 0 `a` → the value).
- **When Rerun changes it.** An id not found, two ids, an answer in another shape, or `success` missing ends in
  `hubChanged` (503): the phone says "Crew Cubed needs an update to finish connecting this app. Tell Crew Cubed
  support.", and the service logs `HUB ACTION CHANGED`. Nothing is guessed.
- **Checks that fail loudly.** `lib/hub-actions.test.ts` reads Rerun's source in this repository: the action's
  signature and answer, the server session reading the bearer token, and Next.js 16. A Rerun sync that changes any
  of them fails the service's tests. `lib/hub-actions.live.test.ts` checks the live hub, read-only, by hand:
  `HUB_LIVE_CHECK=https://app.crewcubed.com npx vitest run lib/hub-actions.live.test.ts` (passed 2026-12-15).

## Known gaps

1. **A first paid account cannot be added from the phone yet.** The web adds one through server actions too
   (`addAppSlotAction`, `connectLinkedinAction`, `connectWhatsappAction`), but they buy a slot billed by Rerun (or
   use one the organization gives), take the person's LinkedIn password and checkpoint codes or a WhatsApp pairing
   code, and are admin-only. Running them through the service means the service carrying a password and starting a
   charge: built only on Jason's word for those two. The phone says "No {name} account is in this workspace yet.
   Tell Crew Cubed support to add one."
2. **Rerun-registered and managed sign-ins** (Asana, Dropbox, Xero…; Facebook, Typeform…) are refused by the hub
   on every organization workspace, which is `white_label` (`assertSignInOffered`, `apps/ui/lib/services/editions.ts`;
   `packages/contracts/src/brand.ts`). The sheet, the desktop and the web all show that refusal. Lifting it is
   Rerun's code.
3. **The desktop** does not need the service's step: its shell leaves out the `oauth` capability
   (`apps/desktop-app/src/main/identity.ts`), so it runs the web app's own sign-in popup
   (`crew-cubed/sign-in-window.ts`), whose page marks the app connected.

## Tests

- Service: `apps/crew-cubed-service/lib/sign-in.test.ts`, `hub-actions.test.ts` (and `hub-actions.live.test.ts` by hand).
- Phone: `apps/mobile/src/lib/crew-cubed-web-connect.test.ts` (start paths and bodies, `endOf`) and
  `crew-cubed-connect.test.ts` (each kind, read-back, refusals, the picker, no desktop text).
