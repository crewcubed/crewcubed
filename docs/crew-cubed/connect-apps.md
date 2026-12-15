# Connecting apps from the phone

[CREW-CUBED] Crew Cubed's own page, not part of Rerun. Design and review: `docs/egm/2026-12-15_CONNECTORS_IN_APP_design_draft.md`
and `docs/egm/2026-12-15_CONNECTORS_IN_APP_review.md`, on the design branch (#103). "Open decisions" below
refers to that draft's section of the same name.

A Crew Member waiting on an app shows **Connect** on the phone. Many customers have no desktop, so the phone
connects every kind of app itself and never says "connect from the desktop" (Jason, 2026-12-15).

## Why the phone does not use Rerun's route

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
| `managed` | Sheet: `POST /api/oauth/managed/{slug}/start {agentId, key}` | Refused by the hub on every Crew Cubed workspace (`signInNotOffered`, see gap 3); the sheet shows the refusal |
| `oauth` (the app's own MCP server) | Service `GET /v1/crew-members/{id}/sign-in/{key}` → sheet: `POST /api/mcp/oauth/start {agentId, serverName, mcpUrl}` | `/api/mcp/oauth/callback`; an answer that names another server is refused |
| `app` (LinkedIn Pro, WhatsApp Pro) | Service lists the workspace's accounts → native action sheet → `POST /v1/crew-members/{id}/accounts {entryId}` | The account is lent to the Crew Member |

After each one the phone reads the app back from the hub, and shows it connected only when the hub says
`active`. A cancelled sheet is read back once. Composio and managed keep the hub's word if the read lags.

Routing: `apps/mobile/src/lib/crew-cubed-connect.ts`, called first by Rerun's `connect` in
`apps/mobile/src/lib/oauth-connect.ts` (marked `[CREW-CUBED]`). When the app cannot be read or waits on nothing,
it hands back to Rerun's route, whose start answers 404 on our host.

## The service's two routes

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
- **`POST /v1/crew-members/{crewMemberId}/accounts` `{entryId}`**: manage check, then
  `runWorkspaceTool attach_vault_entry {entryId, agentId}`. Answers 204. Refused while writes are paused.

**Manage check.** The organization key reaches every Box, so the service checks what the hub would: an admin
passes; anyone else must be `manage` in `listBoxMembers` of the Box `listCoworkers` gives the Crew Member.
Otherwise `noBoxAccess` (403).

**The app key now runs workspace tools.** `APP_OPERATIONS` includes `runWorkspaceTool`, which runs any tool of
the workspace as the organization. The service calls it with two fixed tool names only (`list_vault`,
`attach_vault_entry`), never one from the request, and only after the manage check.

## Known gaps (Jason's decisions, design "Open decisions")

1. **An OAuth app is not marked connected.** The hub's MCP callback stores the token but leaves the app
   `needs_auth`; the web app flips it with a server action, and the phone's own flip is the closed route. The
   phone then says "{name} accepted your sign-in, but it isn't connected yet. Tell Crew Cubed support." Fixing it
   needs Rerun to open a route (against "no asks of Rerun") or a fragile call to the server action.
2. **A first paid account cannot be added from the phone.** The web adds one through server actions only (a slot
   billed by Rerun or given by the organization, then a LinkedIn password and codes or a WhatsApp pairing code).
   The phone says "No {name} account is in this workspace yet. Tell Crew Cubed support to add one."
3. **Rerun-registered and managed sign-ins** (Asana, Dropbox, Xero…; Facebook, Typeform…) are refused by the hub
   on every organization workspace, which is `white_label` (`assertSignInOffered`, `apps/ui/lib/services/editions.ts`;
   `packages/contracts/src/brand.ts`). The sheet, the desktop and the web all show that refusal. Lifting it is
   Rerun's code.
4. **The desktop** is not affected by gap 1: its shell leaves out the `oauth` capability
   (`apps/desktop-app/src/main/identity.ts`), so it runs the web app's own sign-in popup
   (`crew-cubed/sign-in-window.ts`), whose page marks the app connected.

## Tests

- Service: `apps/crew-cubed-service/lib/sign-in.test.ts`.
- Phone: `apps/mobile/src/lib/crew-cubed-web-connect.test.ts` (start paths and bodies, `endOf`) and
  `crew-cubed-connect.test.ts` (each kind, read-back, refusals, the picker, no desktop text).
