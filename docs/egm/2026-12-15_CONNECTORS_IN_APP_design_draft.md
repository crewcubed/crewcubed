# Connecting apps on the phone: design draft

[CREW-CUBED] · 2026-12-15 · EGM step 2 (draft) · status: **for review, nothing built**

Brainstorm: `2026-12-15_CONNECTORS_IN_APP_brainstorm-notes.md` (facts, options, what was ruled out).

## Goal

A customer can connect every app a coworker needs from the phone, inside the Crew Cubed app, and
never sees a Rerun page or app. The "Connect from the desktop" message goes away for `oauth`. For
`app`, it is replaced by an account picker.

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
  - If a variable cannot be filled, the route refuses with `needsDesktop` instead of guessing.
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
- `connectOnCrewCubedHub` stops returning `onDesktop` for `oauth`.
- Errors from the start (`refusal(...)` JSON) are shown in the sheet with the existing error state,
  in the app's words.

### 3. Paid apps (`app`)

There is no browser here. The account is connected once for the workspace.
- The phone lists the workspace's accounts for that app and attaches one.
- Reads: `list_vault` and `attach_vault_entry` through `runWorkspaceTool` on the service. These are
  the same Vault tools the hub's MCP offers (`apps/ui/lib/mcp/vault-tools.ts`).
- If there are no accounts, the message is "No {app} account is connected to your workspace yet."
  Adding the first account stays on the desktop or web for now. It is a workspace setting, and it
  may involve paying.

### 4. Desktop

The desktop shell already connects through `signInThroughBrowser` (the hub's connect route plus the
shell's own scheme). It needs no change for `oauth`. The `app` picker is built once in `@rerun/ui`
only if the desktop lacks one. To check: the desktop's Vault dialog may already do it.

## Risks and how the design meets them

| Risk | Answer |
|---|---|
| Pre-registered servers finish on Rerun's host (`startOnRerunHost`) | The service refuses them (`preRegistered`). The phone keeps the desktop hint for those only, until the live hub is checked for f7706d782. List which catalogue apps are pre-registered before building. |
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

## Open questions for Jason

1. **Pre-registered apps:** until checked, should they keep "Connect from the desktop", or should we
   hide Connect for them? (Recommended: keep the hint.)
2. **Paid apps with no account:** is "connect it on the desktop" acceptable, or should the phone also
   start adding the workspace account, which can involve payment? (Recommended: desktop only for now.)
3. **Long-term:** do we ask Rerun for a white-label return scheme? Their ticket flow would then replace
   all of this and cover every kind in one call.

## Review (EGM step 3): not yet run

EGM reviews need fresh reviewer subagents (`egm:egm-design`, `egm-codebase-details`,
`egm-implementation-readiness`, and so on). This draft was written by a forked session that was told
not to spawn subagents, so **no review has been run**. Run `/egm:egm-review` on this file before
building step 1. The facts to check hardest:
- whether `getCoworker` returns server URLs
- the 404 on `/api/oauth/mobile/start`
- which catalogue apps are pre-registered
