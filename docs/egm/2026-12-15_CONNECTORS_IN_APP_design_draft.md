# Connecting apps on the phone: design draft

[CREW-CUBED] · 2026-12-15 · EGM step 2 (draft) · status: **for review, nothing built**

Brainstorm: `2026-12-15_CONNECTORS_IN_APP_brainstorm-notes.md` (facts, options, what was ruled out).

## Goal

A customer can connect every app a coworker needs from the phone, inside the Crew Cubed app. Many
customers have no desktop, so the phone never says "Connect from the desktop" for any kind of app
(Jason, 2026-12-15). The flow avoids Rerun's pages where it can; where a sign-in can only finish on
Rerun's host, the phone runs it anyway, in its in-app sheet, and we live with that page.

Done when, on a phone build:
- A coworker waiting on a plain OAuth app (for example a Notion- or Linear-style MCP server) shows
  **Connect**. The sheet opens the app's own sign-in and closes on success. The coworker's status
  turns connected without a reload.
- A coworker waiting on a paid app (`app`) shows the workspace's connected accounts to pick from, or
  says plainly that none is connected yet.
- Composio and managed keep working as they do now.
- Nothing in the flow shows `rerun` in a URL bar, a page or a scheme. Sign-in hosts are the app's
  own provider and app.crewcubed.com.
- The desktop gets the same flow (Jason's rule: what the desktop does, the phone does, and back).

## Flow (kind `oauth`)

```
phone row "Connect"  ──►  service GET /v1/coworkers/{id}/sign-in/{key}
                             └─ returns { kind:'oauth', serverName, mcpUrl }  (or a refusal)
                     ──►  web-view sheet (existing crew-cubed-web-connect)
                             ├─ sets hub session cookie (as today)
                             ├─ POST /api/mcp/oauth/start {agentId, serverName, mcpUrl}
                             ├─ navigates to authorizationUrl (provider's own page)
                             └─ ends on {type:'mcp-oauth-success', serverName}
                     ──►  refetch coworker; row shows connected
```

### 1. Service route: where to sign in

`GET /v1/coworkers/{id}/sign-in/{key}` in `apps/crew-cubed-service`. Add it to `APP_OPERATIONS` and
give it a schema in `packages/contracts/src/crew-cubed-service.ts`.

- It reads the coworker through the org API (`getCoworker`) and finds the server for `key` that is
  waiting on sign-in.
- If the org API gives the server's URL, it uses that.
- If not, it loads the service manifest (`services` row, `manifest.authMethods[].mcpServers[]` with
  `oauth`). It works out:
  - `serverName`: `instanceServerName(name, instanceId)` when the coworker holds several accounts of
    the app, else the manifest's server name. The rule is copied from `apps/ui/lib/services/instances.ts`.
  - `mcpUrl`: the server's `url`, with `${VAR}` filled from the coworker's install.
  - If a variable cannot be filled, the route refuses with `unresolved` instead of guessing, and the phone says the app cannot be connected yet and asks the customer to tell support; it never points to the desktop.
- It answers `{ kind: 'oauth', serverName, mcpUrl, host }`. `host` is shown in the sheet title.
- It answers `{ kind: 'composio' | 'managed' }` for kinds the sheet already knows, so the phone asks one
  place.
- It answers `{ kind: 'app', accounts: [...] }` for paid apps (see 3).
- If the server is pre-registered (see risks), it answers `{ kind: 'refused', reason: 'preRegistered' }`.

Tests go in `router.test.ts`, with a fake hub as for the other routes:
- one case per kind
- the instance-name case
- an unfillable variable
- the pre-registered refusal

### 2. Sheet: one more start path

`lib/crew-cubed-web-connect.tsx` gets an `mcp` entry next to composio and managed.
- It POSTs `/api/mcp/oauth/start` with `{agentId, serverName, mcpUrl}` and header `x-workspace-id`.
- It ends on `mcp-oauth-success`, matched on `serverName`.
- `connectOnCrewCubedHub` stops returning `onDesktop` for every kind; the `connect.onDesktop` text is removed.
- Errors from the start (`refusal(...)` JSON) are shown in the sheet with the existing error state,
  in the app's words.

### 3. Paid apps (`app`)

There is no browser here. The account is connected once for the workspace.
- The phone lists the workspace's accounts for that app and attaches one.
- Reads: `list_vault` and `attach_vault_entry` through `runWorkspaceTool` on the service. These are
  the same Vault tools the hub's MCP offers (`apps/ui/lib/mcp/vault-tools.ts`).
- If there are no accounts, the phone adds the first one too (Jason, 2026-12-15: "No, also needs to
  be on the phone too!"), through the same add-account flow the desktop's Vault uses, run in the
  in-app sheet. Any payment is the customer's own with that app; Crew Cubed spends nothing. The review
  must find which route the desktop uses to add an account, and whether the sheet can carry it.

### 4. Desktop

The desktop shell already connects through `signInThroughBrowser` (the hub's connect route plus the
shell's own scheme). It needs no change for `oauth`. The `app` picker is built once in `@rerun/ui`
only if the desktop lacks one. To check: the desktop's Vault dialog may already do it.

## Risks and how the design meets them

| Risk | Answer |
|---|---|
| Pre-registered servers finish on Rerun's host (`startOnRerunHost`) | The phone runs them anyway, in its in-app sheet: the customer may see Rerun's sign-in page for those apps, which Jason accepted on 2026-12-15 ("we need to show it and run it from the phone ... we need to live with it"). The service returns `preRegistered` with the start URL instead of refusing. List which catalogue apps are pre-registered before building. |
| The phone signs in to the wrong `serverName` (rule drift) | The rule lives in one place (the service), and a test pins it to the hub's `instanceServerName`. On a mismatch the coworker simply stays unconnected; no token goes anywhere new. |
| `mcpUrl` comes from the client | Same trust as the web app today: the hub re-checks `manage` access and `assertSignInOffered`. The URL is read from the manifest or the coworker server-side, never typed by the customer. |
| Live hub changes `/api/mcp/oauth/start` | Rerun's own web app calls it. A change breaks their web too, so it is a stable contract. The sheet shows the refusal instead of hanging. |
| No automated tests against app.crewcubed.com | Contract and router tests use the fake hub. A real sign-in is checked by hand on a phone build. |

## Order of work (one PR stack, each step on its own)

1. Contracts plus the service route with tests (no UI change).
2. Phone sheet `mcp` start, plus `connectOnCrewCubedHub` routing, plus mobile tests and strings.
3. Paid app picker (phone), plus docs (`docs/crew-cubed/`).
4. Fixes from the stack review.

The service deploy and the OTA are each on Jason's yes.

## Decisions (Jason, 2026-12-15)

1. **Sign-ins that finish on Rerun's host:** run them from the phone anyway, Rerun page and all.
   Customers often have no desktop.
2. **Paid apps with no account:** the phone adds the account too. Nothing is left to the desktop.
3. **No asks of Rerun:** we build with what Rerun already provides.

## Review (EGM step 3): not yet run

EGM reviews need fresh reviewer subagents (`egm:egm-design`, `egm-codebase-details`,
`egm-implementation-readiness`, and so on). This draft was written by a forked session that was told
not to spawn subagents, so **no review has been run**. Run `/egm:egm-review` on this file before
building step 1. The facts to check hardest:
- whether `getCoworker` returns server URLs
- the 404 on `/api/oauth/mobile/start`
- which catalogue apps are pre-registered
