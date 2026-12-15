# Connecting apps on the phone: EGM review

[CREW-CUBED] · 2026-12-15 · EGM step 3 on `2026-12-15_CONNECTORS_IN_APP_design_draft.md` (commit `2108661a9`)

Three fresh reviewers read the draft and the code with no view of each other's work: `egm-design`,
`egm-implementation-readiness` and `egm-codebase-details`. All three answered **not ready**. This file keeps what
they found and what the revised draft did with it. The Decisions section was not questioned.

## The four questions asked

| Question | Answer (checked in code, and live where noted) |
| --- | --- |
| Does `getCoworker` give MCP server names and addresses? | Yes: `get_agent` answers `mcpServers: [{name, transport, url}]` from the engine config, pending OAuth servers included (the compiler writes them before the sign-in), secrets as `${VAR}`. It does not say which server belongs to which app, nor the pending kind. The link is the entry's `toolNames`, from the hub's `listAgentServices` (caller's session) or `list_agent_connectors`. |
| Why is `/api/oauth/mobile/start` 404 on app.crewcubed.com? | The proxy closes it: `/api/oauth/mobile` and `/api/oauth/host` are Rerun-only paths on organization hosts (`lib/brand/host-paths.ts`, `proxy.ts`). Live check: `?t=x` → 404; `/api/mcp/oauth/start` and `/api/oauth/composio/start` → 400 (served). |
| Which catalogue apps are pre-registered? | `PRE_REGISTERED_CLIENTS` (`lib/mcp-oauth.ts`): GitHub (api.githubcopilot.com), Asana, WordPress.com, Dropbox, Xero, Nifty, each only when the hub has its client env set. On an organization's workspace (`white_label`), `assertSignInOffered` refuses them before the Rerun-host path. |
| How does the desktop add a paid-app account? | `AppAccountPicker` → `LinkedinProDialog` / `WhatsappProDialog` → server actions `connectLinkedinAction` (password + checkpoint codes) and `connectWhatsappAction` (pairing code), admin only, after a slot billed by Rerun or given by the organization. No HTTP route. Slack accounts cannot be lent. |

## Findings and what changed

| # | Finding (reviewer) | Severity | Resolution in the draft |
| --- | --- | --- | --- |
| 1 | After the sheet's MCP sign-in the entry stays `needs_auth`: only the web's server action or the phone's parked-claim route flips it (codebase) | Blocker | Fact added; **Open decision 1** for Jason; the phone never shows "connected" without the hub's read-back |
| 2 | The service cannot know "pre-registered" (hub env) and white-label refuses those apps anyway; `preRegistered` answer contradicted the risk table (all three) | Blocker | `preRegistered` kind deleted; the sheet follows any `authorizationUrl` and shows the hub's refusal |
| 3 | Service lookup left open; manifest fallback cannot be built (no DB, no manifest operation) (codebase, readiness) | Blocker | Algorithm written: `listAgentServices` (caller) → `toolNames` ∩ `getCoworker.mcpServers` → exactly one http(s) url without `${` |
| 4 | Paid apps: wrong flow named, billing wrong, first account has no route under Decision 3 (all three) | Blocker | Picker via `list_vault` + `attach_vault_entry`; billing fact corrected; Slack not lendable; **Open decision 2** with options |
| 5 | Done had no repeatable check (design) | Blocker | "How done is checked": automated, by-hand list, known gap |
| 6 | No caller check: `runWorkspaceTool`/`getCoworker` run as the organization (codebase, design) | Major | Manage check: admin, or `manage` in `listBoxMembers` of the coworker's Box; `noBoxAccess` |
| 7 | Schema and error codes missing (readiness) | Major | `signInTargetSchema`; `notWaitingOnSignIn`, `signInUnknown`, `noBoxAccess` |
| 8 | Sheet changes underspecified (all three) | Major | Section 2 names `CREW_CUBED_SIGN_IN_STARTS.mcp`, the request union, the body, `END_PATHS`, `serverName` matching |
| 9 | Desktop "needs no change" is wrong: it uses the closed route (codebase, design) | Major | Desktop section reports it as a finding to check by hand; outside this build |
| 10 | Managed sign-ins contradict white-label refusal (codebase) | Major | Recorded as unverified; to check by hand |
| 11 | Failure modes: cancel, 10-minute cookies, second tap (design) | Major | Cancel re-reads once; cookie limit accepted and stated; `show` already replaces a running sheet |
| 12 | Vault-lent entries (codebase) | Major | Non-goal |
| 13 | No file list, no test list, no PR order (readiness) | Major | Files per section; tests listed; order of work |
| 14 | Alternatives and non-goals missing (design) | Major | Non-goals added; alternatives stay in the brainstorm notes |
| 15 | Route naming breaks `/v1/crew-members/…` (codebase) | Nit | Routes renamed |
| 16 | `host` in the answer duplicates the hub (codebase); title may show Rerun (design) | Nit | `host` dropped; the sheet title is the app's name |

## Verdict after the revision

Steps 1 (service), 2 (sheet `mcp` path, no desktop hint) and 3 (paid-account picker) can be built and tested.
An OAuth app cannot reach "connected" from the phone, and a first paid account cannot be added from it, without
one of the options in "Open decisions". Both are Jason's calls against Decision 3.
