# [CREW-CUBED] Our own Chief + the Crew Cubed service (concepts brief)

* **Author:** Crew Cubed sync
* **Date:** 2026-12-15
* **Step:** EGM brainstorm. Jason's decisions were given up front (2026-12-15), so the clarifying rounds
  were not re-asked; the readiness gate was taken as passed. Goldfish findings:
  `2026-12-15_OUR_CHIEF_brainstorm_findings.md`.

## Overview

Rerun's hub gives a workspace that an organization runs no Chief of Staff
(`packages/contracts/src/board.ts` `chiefOfStaff`; `organization-api.ts` "a workspace the organization runs
has no Chief of Staff"). Every Crew Cubed customer workspace is one of those. Jason: "We need to train our
own Chief. Whatever a Chief of Staff can do in ReRun, Chief has to do for us." Chief must install templates
and Crew Members, manage Depts., and so on. The phone cannot install templates today (it drafts a request to
the Chief of Staff, who does not exist there), and customers must never be sent to app.crewcubed.com.

What already exists (read 2026-12-15, `~/Code/biz-in-a-box`, read only):

- A coworker **Chief** in every workspace since 2026-12-11, alone in the **Crew HQ** Box, created directly by
  `core-crew/skill/install_chief.py` (not a template) with `core-crew/skill/chief-soul.md` (Rerun's charter in
  Crew Cubed words) and a weekday 09:00 check-in. Its design `docs/egm/2026-12-11-chief-coworker.md` left
  "workspace powers" open: a workspace API key cannot be made by the organization API, and the organization
  key must not sit in a client workspace. So Chief today tells people where to click.
- Workspaces are created by the **HQ Chief** in Crew Cubed's own workspace (skill `signup-duty`): Wes checks
  the Stripe payment, HQ Chief calls `POST /workspaces`, runs `install_chief.py`, optionally the Core Crew
  (`install_core_crew.py`, org templates `Core Crew · <line>`), invites the buyer with no platform email and
  sends the welcome email. The HQ Chief holds the organization key as a Vault secret `CREWCUBED_ORG_KEY`.
- Chosen Crew design (`docs/crew-cubed/chosen-crew.md`) already plans a Crew Cubed service
  (`apps/crew-cubed-service`, Vercel, Upstash, identity by hub token, org key only in env). Merge, not copy.

## Analysis (from the repo)

- **Organization API reach.** `runWorkspaceTool` runs any workspace MCP tool listed in `TOOL_ACCESS`
  (`apps/ui/lib/mcp/key-access.ts`) as organization staff with the `admin` role
  (`apps/ui/ee/lib/organization-api/workspace-tools.ts` `staffActor`), audited as "organization". Rerun's
  library tools (`search_template_library`, `install_template`) are excluded (`TEMPLATE_TOOLS`), so Rerun
  library templates cannot be installed with the org key. Org templates install with `installTemplates`.
- **Credential path for Chief.** A coworker registers MCP servers (`self` family, `mcp_register`, headers may
  reference its own variables), but the org API cannot set a coworker variable. `add_vault_entry` (in
  `TOOL_ACCESS`, so reachable by the org key) adds a custom MCP server by https URL and lends it to named
  coworkers; its description says a server needing a header key is added in the app. So the only fully
  automatic path is a **capability URL**: the token is in the URL path.
- **Who could read that URL.** The engine keeps a coworker's config on the shared machine, which any
  coworker with a shell can read; the Vault UI may show the URL to workspace members (to be checked). So the
  token's real holders are "this workspace", not "Chief". Blast radius: one workspace.
- **Who is asking Chief.** Runs through `runWorkspaceTool` act as admin. Rerun's Chief of Staff applied the
  member's own reach (`MEMBER_REACH_NOTE`, `libraryScopeOf` for the member behind the turn). Our MCP cannot
  see who is talking to Chief: a member could get admin actions by asking Chief.
- **New workspaces.** `createWorkspace` takes `boxes`, `coworkers` and `templates` and then emits
  `workspace.ready` / `workspace.setup_failed` to organization webhooks
  (`apps/ui/ee/lib/organization-api/setup.ts`), but only when one of those lists is non-empty. Customers
  cannot sign up on the organization's address alone (`organization-join.service.ts`: invitation only), so
  every workspace is made by us (API or console).
- **Phone identity.** `GET /api/v1/me` with the phone's bearer token answers workspace id, role and
  `chiefOfStaff`; desktop main process can read the hosted window's session (`hub-session.ts`).

## Goals vs. non-goals

* **In scope:** Chief can do, through his own tools plus a Crew Cubed MCP server, what the Chief of Staff did
  where the org API allows it (honest map); phone and desktop install our templates and change Depts. through
  the service; every new workspace gets Chief and his credential automatically; per-workspace credential
  issuance, storage, rotation, revocation; security, cost, failure, rollback, tests, phases.
* **Out of scope:** Chosen Crew billing (phase 3, `chosen-crew.md`, held until prices); hub changes (Rerun's);
  sending customers to the web app; inviting members by email from Chief (sends to a human, needs GO).

## Alternatives weighed

- **Lend a workspace API key to Chief** (2026-12-11 idea). Rejected by drafter: the org API cannot make one,
  so an admin does a manual step per workspace, and the key gives every member admin reach anyway.
- **Org key in Chief's Vault in each client workspace.** Rejected: the key reaches every client workspace.
- **Phone drafts a request to our Chief, who installs with the MCP** (like the old Chief of Staff draft).
  Rejected for installs and Dept. changes: slower, fails when the engine is down or the AI plan is empty, and
  it spends the client's AI. Kept for anything conversational.
- **OAuth sign-in to our MCP (`request_mcp_sign_in`)** so the service knows the person. Rejected for v1: needs
  our own authorization server and a browser sign-in; listed as the later fix for "who is asking".
- **Ask Rerun for a hub change** (chief for org workspaces, workspace keys by API). Not in our control; Q.
- **Install Rerun library templates directly.** Not possible with the org key; copies captured into our own
  org templates instead.

## Key decisions staged for the draft

1. One service (`apps/crew-cubed-service`) for Chosen Crew and Chief; shared identity, hub module, Redis.
2. Chief becomes an org template captured from a never-used studio Chief; `createWorkspace` carries it, and
   `workspace.ready` plus a lazy `ensureChief` finish the setup (credential, Vault entry).
3. Credential = random token in the MCP URL, hashed at rest, bound to one workspace and Chief's agent id.
4. MCP tools are a curated allow-list over `runWorkspaceTool` + `installTemplates`, scoped to the bound
   workspace; deletes need `confirm` and Chief's request_approval.
5. App endpoints (`/v1/library`, `/v1/install`, `/v1/depts`) verify the person through `/api/v1/me`.
</content>
</invoke>
