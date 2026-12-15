# Connecting apps on the phone: design

[CREW-CUBED] · 2026-12-15 · EGM step 2 (draft), revised after the EGM review (step 3) · status: **reviewed and built (stack #112–#123). The first paid account waits on Jason**

Brainstorm: `2026-12-15_CONNECTORS_IN_APP_brainstorm-notes.md`. Review: `2026-12-15_CONNECTORS_IN_APP_review.md`
(what the reviewers found and what changed here).

## Goal

A customer connects the apps a coworker needs from the phone, inside the Crew Cubed app. Many customers have
no desktop, so the phone never says "Connect from the desktop" for any kind of app (Jason, 2026-12-15).

Done when, on a phone build pointed at a hub:
1. A coworker waiting on a plain OAuth app (`pendingAuth: 'oauth'`, for example a Notion- or Linear-style
   MCP server) shows **Connect**. The sheet opens the provider's sign-in and closes when the hub says it
   connected. The row turns connected without a reload.
2. A coworker waiting on a paid app (`pendingAuth: 'app'`: LinkedIn Pro, WhatsApp Pro, Slack Pro) shows the
   workspace's accounts of that app to pick from. A pick lends the account to the coworker.
3. Composio and managed sign-ins keep working exactly as now (they never touch the new service).
4. An app the phone cannot connect shows a plain reason in the app's words, never the desktop.
5. No Crew Cubed screen or scheme shows `rerun`. A sign-in the hub can only finish on Rerun's host may pass
   through Rerun's address inside the sheet (Decision 1).

## Non-goals

- Servers a coworker registers itself (`request_mcp_sign_in`, `runMcpConnect`). They keep Rerun's route.
- Signing in a Vault entry (`vaultItemId`) and reconnecting an expired token.
- Apps the workspace's edition does not offer: the hub refuses them (`signInNotOffered`) and the sheet shows
  that refusal.
- The desktop: it is the web app in a shell and runs the web's own flows (see "Desktop" below).

## Facts the design rests on (checked in this fork's code, 2026-12-15)

- **The hub's phone route is closed on organization hosts.** `GET https://app.crewcubed.com/api/oauth/mobile/start?t=x`
  answers 404. The route itself never answers 404: the proxy does, because `/api/oauth/mobile` and
  `/api/oauth/host` are Rerun-only paths (`apps/ui/lib/brand/host-paths.ts`, `apps/ui/proxy.ts`). `/api/mcp/oauth/start` and `/api/oauth/composio/start` answer
  400 to an empty POST: they are served.
- **The web's MCP sign-in start** (`apps/ui/app/api/mcp/oauth/start/route.ts`) takes `{agentId, serverName,
  mcpUrl}` from a signed-in session, checks `manage` on the coworker and `assertSignInOffered`, and answers
  `{authorizationUrl}`. The callback (`/api/mcp/oauth/callback`) and the claim (`/api/oauth/claim`) end on the
  popup result page, whose `msg` is `{type: 'mcp-oauth-success', serverName}` or an error.
- **Pre-registered servers** (Asana, WordPress.com, Dropbox, Xero, Nifty: `preRegisteredClient` in
  `apps/ui/lib/mcp-oauth.ts`) are routed by the hub itself: on an organization's host the start answers an
  `authorizationUrl` on Rerun's host, which sends the browser back to `/api/oauth/claim` on app.crewcubed.com.
  The sheet already follows any `authorizationUrl` and already ends on `/api/oauth/claim`. Nothing on our side
  decides or detects this. But a workspace of an organization is `white_label`, and `assertSignInOffered`
  refuses these apps (and managed sign-ins) there with `signInNotOffered`, before either path
  (`apps/ui/lib/services/editions.ts`). Every organization workspace is `white_label`, so for Crew Cubed customers
  managed sign-ins (Facebook, Typeform) and Rerun-registered apps are always refused, on the phone, the desktop
  and the web alike. The sheet shows that refusal.
- **A server waiting on sign-in is in the coworker's config.** `compileService` writes the servers to the engine
  (`patchMcpServers`) before the sign-in. The organization API's `getCoworker` (`get_agent`) answers
  `mcpServers: [{name, transport, url}]` from that config. The hub's `GET /api/v1/agents/{id}/services`
  (`mobileApi.listAgentServices`, the caller's own session) answers each entry's `key`, `status` and
  `toolNames`: the names of the servers that entry installed, instance suffix included. So the service needs
  no manifest and copies no naming rule: the server to sign in is the entry's own server that `getCoworker`
  lists with an http(s) address.
- **Signing in stores the token, nothing more.** `/api/mcp/oauth/callback` (and `/api/oauth/claim`) write the
  token to the engine. The app's registry entry stays `needs_auth`: the web app flips it to `active` itself,
  through the server action `markServiceAuthorizedAction`, after the popup says success. The phone's own flip
  (`POST /api/v1/agents/{id}/services/{key}/authorized`) needs a claim parked by `/api/oauth/mobile/start`,
  closed on our host. No organization operation or workspace tool flips it. So under Decision 3 the phone can
  sign in but cannot mark the app connected: the coworker keeps reading "not connected yet". See "Open decisions".
- **A secret never shows in an address.** The compiler turns a secret input in a URL into `${VAR}`. An address
  still holding `${` cannot be signed in from outside the engine: the route refuses it.
- **Paid apps** are Rerun's billed apps (`lib/apps/types.ts`: `linkedin`, `whatsapp`, `slack`; catalogue slugs
  `linkedin-pro`, `whatsapp-pro`, `slack-pro`). Their accounts are `app_connections` rows of the workspace, not
  engine Vault items, so the phone's `mobileApi.listVaultAccounts` (`kind: 'service'` items only) does not list
  them. The workspace tools do: `list_vault` answers `paidAccounts: [{id, slug, name, account?, status,
  coworkers}]` and `attach_vault_entry {entryId, agentId}` lends one, both through the organization API's
  `runWorkspaceTool`.
- **Adding a paid account has no API.** The web adds one through server actions only (`apps.actions.ts`:
  `addAppSlotAction` buys a slot through Rerun's Stripe, `connectLinkedinAction` takes a LinkedIn password and a
  checkpoint code, `connectWhatsappAction` a pairing code), behind `LinkedinProDialog`/`WhatsappProDialog`.
  No `/api` route, `mobileApi` entry or organization operation does it, and `add_vault_entry` refuses paid
  apps. Slack accounts cannot be lent at all (`assertLendable`). See "Open decisions".

## Flow (kind `oauth`)

```
phone row "Connect" ─► readService (hub, as today) → pendingAuth 'oauth'
                    ─► service GET /v1/crew-members/{id}/sign-in/{key}
                          └─ { kind:'oauth', serverName, mcpUrl }  or an error (code + message)
                    ─► sheet (crew-cubed-web-connect), kind 'mcp'
                          ├─ sets the hub session cookie (as today)
                          ├─ POST /api/mcp/oauth/start {agentId, serverName, mcpUrl}, x-workspace-id
                          ├─ follows authorizationUrl (the provider, or Rerun's host for a pre-registered one)
                          └─ ends on /api/mcp/oauth/callback or /api/oauth/claim, reads the hub's msg
                    ─► readService read-back loop (as today) → connected only if the hub reads it active
                       (today it does not: see "Open decisions")
```

## 1. Service: where to sign in, and the paid accounts

Files: `packages/contracts/src/crew-cubed-service.ts`; `apps/crew-cubed-service/lib/hub.ts`, `router.ts`,
a new `lib/sign-in.ts`, `lib/sign-in.test.ts`.

`APP_OPERATIONS` gains the organization operations `getCoworker`, `listCoworkers`, `listBoxMembers` and
`runWorkspaceTool`. The service also calls one hub route with the **caller's** session (as `identity.ts`
already does for `/api/v1/me`): `GET /api/v1/agents/{id}/services` (`mobileApi.listAgentServices`). That call
is the caller's own `use` check on the coworker.

**Manage check.** Lending or reading a sign-in target needs `manage` on the coworker's Box, as on the web:
a workspace admin passes; anyone else must be listed `manage` by `listBoxMembers` on the Box that
`listCoworkers` gives the coworker (`space_id`). Otherwise `noBoxAccess` (403).

### `GET /v1/crew-members/{crewMemberId}/sign-in/{key}`

`key` is the registry key (`notion`, `notion@k3x9ab`), URL-encoded; the router decodes both parts.

1. `listAgentServices` with the caller's session; the entry whose `key` (or `slug` when it has none) equals
   `key`. None: `crewMemberNotFound` (404, also for a hub 404). Its `status` must be `needs_auth`, else
   `notWaitingOnSignIn` (409).
2. Manage check.
3. `getCoworker`; the candidates are the `mcpServers` whose `name` is in the entry's `toolNames` and whose
   `url` is `http(s)://`. A paid app (the key's slug is `linkedin-pro`, `whatsapp-pro` or `slack-pro`)
   answers `kind: 'app'` instead (below).
4. Exactly one candidate, with no `${` in its url: answer `{ kind: 'oauth', serverName, mcpUrl }`. None, several,
   or an address with a variable: `signInUnknown` (409, "{name} can't be connected from the app yet. Tell
   Crew Cubed support.").

For `kind: 'app'`: `runWorkspaceTool list_vault`; `available: false` gives no accounts. Keep the
`paidAccounts` whose `slug` is the key's app (`linkedin` for `linkedin-pro`), whose `status` is `connected`,
and that do not already list the coworker. Slack Pro answers no accounts (not lendable). Answer `{ kind: 'app', accounts: [{ id, name, account? }] }`.

```ts
export const signInTargetSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('oauth'), serverName: z.string(), mcpUrl: z.string() }),
  z.object({ kind: z.literal('app'), accounts: z.array(z.object({ id: z.string(), name: z.string(), account: z.string().optional() })) }),
])
```

### `POST /v1/crew-members/{crewMemberId}/accounts` `{ entryId }`

Manage check, then `runWorkspaceTool attach_vault_entry { entryId, agentId: crewMemberId }`. Answers 204.
A tool error answers `hubUnavailable` with the hub's message. Refused while the service is paused for writes.

New error codes: `notWaitingOnSignIn` 409, `signInUnknown` 409, `noBoxAccess` 403.

Tests (`lib/sign-in.test.ts`, fake hub as in `router.test.ts`): oauth target found; instance key; not
`needs_auth`; no candidate; two candidates; an address with `${VAR}`; unknown coworker; a member without
`manage` refused, a manager and an admin allowed; paid app with zero, one and another app's accounts;
`available: false`; attach allowed and refused; attach refused under `SERVICE_PAUSED=writes`.

## 2. Phone: the sheet's `mcp` path, and no more desktop

Files: `packages/contracts/src/crew-cubed-hub-routes.ts`, `apps/mobile/src/lib/crew-cubed-web-connect.tsx` (+ test),
`apps/mobile/src/lib/crew-cubed-connect.ts` (+ new test), `apps/mobile/src/data/crew-cubed-service.ts`,
`apps/mobile/src/config/crew-cubed-messages.ts`.

- `CREW_CUBED_SIGN_IN_STARTS` gains `mcp: () => '/api/mcp/oauth/start'`.
- `WebConnectRequest` becomes a union: today's `{kind: 'composio'|'managed', key, …}` or
  `{kind: 'mcp', serverName, mcpUrl, …}`. `startScript` posts `{agentId, key}` or `{agentId, serverName,
  mcpUrl}`, with `credentials: 'include'` and `x-workspace-id` as now.
- `END_PATHS` gains `/api/mcp/oauth/callback`. `endOf` reads the result as now; an `mcp-oauth-success` that names
  another `serverName` than the one asked is an error (`oauth.unfinished`).
- `connectOnCrewCubedHub`: composio and managed are unchanged. `oauth` asks the service
  (`callService`), then runs the sheet with kind `mcp`, then the read-back loop. A sheet success the hub does not read back as `active` is not shown as connected:
  the row says the sign-in went through and the app is waiting on Crew Cubed (no desktop, no web app). `app` opens the picker
  (section 3). A service error becomes `{status: 'error', message}`. No service configured: the message
  "can't be connected from the app yet". `connect.onDesktop` and `desktopHint` are removed.
- A cancel re-reads the service once: the provider may have stored the token before the sheet closed.
- The sheet's cookies live 10 minutes (`COOKIE_MAX_AGE_S`, the PKCE cookie, the host nonce). A provider
  sign-in longer than that ends with the hub's own refusal, shown in the sheet's error state. Accepted.

Ships as an OTA once Jason says so: no native module changes.

## 3. Phone: paid apps

Files: `apps/mobile/src/data/crew-cubed-service.ts` (calls), a new
`apps/mobile/src/components/crew-cubed/PaidAccountPicker.tsx`, `crew-cubed-connect.ts`, messages.

- The picker lists `accounts` from the sign-in target. A tap posts the attach, then re-reads the service; the
  row turns connected when the hub reads it `active`.
- With no account to pick, the picker says so plainly: "No {name} account is in this workspace yet." It never
  points to the desktop or the web app. Adding the first account is the open decision below.

## Desktop

The desktop is the web app in a shell (`docs/crew-cubed/desktop-app.md`). Its shell leaves out the `oauth`
capability (`apps/desktop-app/src/main/identity.ts`), so it never opens the closed phone route: it runs the web
app's own sign-in popup (`crew-cubed/sign-in-window.ts`), whose page marks the app connected. The desktop needs no
change and is not hit by Open decision 1. (Corrected after the drift check: an earlier version of this draft said
the desktop used the closed route.)

## Open decisions (Jason)

### 1. Marking an OAuth app connected after the phone's sign-in

**Decided (Jason, 2026-12-15): (b).** The service runs the web app's server action, isolated in
`apps/crew-cubed-service/lib/hub-actions.ts`, failing with `hubChanged` and checked by tests when Rerun changes it
(stack PR 6/6, `docs/crew-cubed/connect-apps.md`). The options as they were weighed:

- **(a)** Ask Rerun to open `/api/oauth/mobile/start` and `/authorized` on organization hosts, or to add an API
  route that marks an app authorized. Breaks Decision 3; smallest and cleanest.
- **(b)** Have the service call the web's server action. Its id changes with Rerun's builds: breaks without warning.
- **(c)** Ship the sheet path as it is: the token is stored and the coworker's calls may work, but the app reads
  "not connected yet" everywhere. Not acceptable for customers.

Built so far: everything up to the sign-in; the row never claims "connected" without the hub's read-back.

### 2. Adding the first paid account on the phone

Decision 2 says the phone adds the account too. Under Decision 3 (no asks of Rerun) and the rule that the apps
never send customers to the web app (`ffe328c07`), there is no route to do it:

- It needs a slot, which Rerun bills to the workspace through Stripe (or the organization gives one), then a
  LinkedIn password and checkpoint code or a WhatsApp pairing code, all in the web app's server actions.
- **(a)** Open the hub's web app in the sheet for that step. It shows the full web app, can sign the phone's
  session out (the sheet loads only `/api/` today for that reason), and may show Stripe Checkout.
- **(b)** Ask Rerun for an `/api` route for paid accounts. Breaks Decision 3.
- **(c)** Leave it to the organization: Crew Cubed adds the workspace's paid accounts for the customer, and the
  phone only picks. Nothing more to build.

Until Jason picks, the phone shows the plain "no account yet" line of section 3.

## How done is checked

- **Automated:** the service tests above; mobile tests for `startScript` (`mcp` body and path), `END_PATHS`
  (`/api/mcp/oauth/callback`), `endOf` (matching and other `serverName`), and `connectOnCrewCubedHub` for every
  `pendingAuth` with the service mocked (no `onDesktop` left). Contracts build, service vitest, mobile tsc + jest.
- **Known gap:** until the OAuth open decision is taken, the by-hand OAuth check ends with the token stored and
  the app still `needs_auth`.
- **By hand, once the service is deployed and before the OTA** (Jason's go): on a phone build against
  app.crewcubed.com, connect one OAuth app, a second account of one, one pre-registered app (expect Rerun's
  address briefly, or `signInNotOffered`), and a paid app with and without an account. Note the hosts seen.

## Order of work (one PR stack on `dev`)

1. Contracts + service routes + tests.
2. Phone sheet `mcp` path + routing + strings + tests.
3. Phone paid-account picker.
4. Docs (`docs/crew-cubed/connect-apps.md`).
5. Fixes from the stack review and the drift check.

The service deploy, the OTA and any merge are each on Jason's yes.

## Decisions (Jason, 2026-12-15)

1. **Sign-ins that finish on Rerun's host:** run them from the phone anyway, Rerun page and all.
   Customers often have no desktop.
2. **Paid apps with no account:** the phone adds the account too. Nothing is left to the desktop.
   (Blocked as built: see "Open decisions" 2.)
3. **No asks of Rerun:** we build with what Rerun already provides.
4. **Marking an OAuth app connected:** the service calls the web app's server action (option b of Open
   decision 1), behind one module that fails loudly when Rerun changes it.
