# Connecting apps on the phone: brainstorm notes

[CREW-CUBED] · 2026-12-15 · EGM step 1 (brainstorm) · design only, no code

## The ask

Jason: "Yes, start connectors". A customer adds a coworker on the phone, the coworker needs an app
(Gmail, Notion, Slack…), and today the phone says "Connect {name} from the Crew Cubed desktop app".
The phone should connect the app itself, inside the app, with no trip to the desktop.

## What the code does today (read 2026-12-15, `origin/dev`)

| Kind of sign-in (`pendingAuth`) | Phone today | Why |
|---|---|---|
| `composio` | Connects in the web-view sheet | `lib/crew-cubed-web-connect.tsx` sets the hub session cookie, POSTs `/api/oauth/composio/start` with `{agentId,key}`, follows `authorizationUrl`, ends on a `*-success` message |
| `managed` | Connects in the same sheet | Same, through `/api/oauth/managed/{slug}/start` |
| `oauth` (plain MCP OAuth) | "Connect from the desktop" | No start the sheet knows how to call |
| `app` (paid app account) | "Connect from the desktop" | Connected once for the workspace in the Vault; the coworker only picks it |

Facts that shape the design:

1. **The hub already has a full phone flow, but it cannot be used as it is.**
   - `POST /api/v1/agents/{id}/services/{key}/connect` (`mobileApi.connectService`) mints a signed
     ticket and returns `{ url: /api/oauth/mobile/start?t=…, returnUrl }`.
   - `app/api/oauth/mobile/start/route.ts` handles every kind: managed, Composio, MCP OAuth, custom
     servers and Vault items. It reads the server URL off the coworker itself.
   - But on app.crewcubed.com that URL answers **404** (seen during the "start connectors" work, before
     this doc). The live hub is not ours to deploy, so we cannot make it answer.
   - And it returns to `APP_RETURN_URL = 'rerun://oauth/callback'` (`lib/oauth/app-return.ts`). The Crew
     Cubed app's scheme is `crewcubed`. Even if the route answered, the return would go to Rerun's app
     (if installed) or nowhere. **Ruled out:** it would send customers to a Rerun app.
2. **The web MCP OAuth start works from a signed-in page.** `POST /api/mcp/oauth/start` with
   `{ agentId, serverName, mcpUrl }` checks `assertAgentAccess(agentId, 'manage')` and
   `assertSignInOffered`. It sets the PKCE cookie and returns `{ authorizationUrl }`. The callback
   (`app/api/mcp/oauth/callback`) posts `{ type: 'mcp-oauth-success', serverName }`. This is what the
   web app's `McpOAuthAuthorize.tsx` calls, and it is the same shape as the composio and managed starts
   the sheet already drives.
3. **The phone does not know `serverName` or `mcpUrl` today.**
   - `mobileApi.getMcpServer` gives name, displayName, host, icon, status and canSignIn, but no URL.
   - serverName is `instanceServerName(templateName, instanceId)` when the app takes several accounts,
     else the manifest's server name.
   - mcpUrl is `substitute(authServer.url, ctx)` of the manifest's server that has `oauth`
     (`compiler.ts`).
4. **Pre-registered servers go to Rerun's host.** When `isPreRegistered(mcpUrl)` and the request
   came from a host that can be returned to, the start calls `startOnRerunHost`. The sign-in then
   finishes on Rerun's host. That is a Rerun page in front of a customer. **Risk** (see the open
   questions). Upstream commit f7706d782 ("no trace of Rerun in connectors and domains for agencies")
   may already cover it, but that is not checked against the live hub.
5. **The `services` table is readable** by any signed-in user (policy "public read enabled
   services"), so the phone can read a manifest.

## Options

**A. Make the hub's ticket flow work.** Best flow on paper: one call, every kind, URL read
server-side. Blocked twice: the 404 on the live hub, and the `rerun://` return. Both live in Rerun's
hub, not in our code. Dropped unless Rerun ships a white-label return scheme.

**B. Extend the web-view sheet to `oauth`, with the phone working out `serverName` and `mcpUrl` from
the manifest.** No new server. Copies the compiler's rules (instance naming, `${VAR}` substitution)
into the phone. If those rules drift on the hub, the phone signs in to the wrong server name and
the coworker stays unconnected. The URL may also need variables only the engine knows (a tenant
subdomain the customer typed on another screen).

**C. Extend the sheet to `oauth`, with the Crew Cubed service working out the target.**
- New service route `GET /v1/coworkers/{id}/sign-in/{key}` → `{ kind, serverName, mcpUrl }`.
- The service has the org API (`getCoworker`, `runWorkspaceTool`). It would read the coworker's
  installed servers and return the server that waits on sign-in.
- One place to fix if the rules change. The phone stays thin, and the desktop could use it too.
- Costs a service route plus a contract entry.
- Open: does the org API return the server URL? `list_agent_connectors` and `get_agent` over Rerun's
  MCP do not. If it doesn't, the service falls back to the manifest. That is B again, but done once on
  the server.

**D. Open the hub's own coworker page in the sheet and let the customer click Connect there.** Zero
logic on our side. But it shows the full web app inside the phone app, and its chrome and links lead
anywhere, Rerun pages included. Dropped.

## Leaning

C, with B's manifest logic living in the service as the fallback. A stays the long-term wish if
Rerun ships a return scheme that a white label can set. `app` (paid accounts) is a separate,
smaller piece: pick an account the workspace already connected. That goes through the Vault tools
(`attach_vault_entry`), not a browser sign-in.
