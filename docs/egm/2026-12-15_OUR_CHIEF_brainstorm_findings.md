# [CREW-CUBED] Our Chief: brainstorm Goldfish findings, 2026-12-15

Brief: `2026-12-15_OUR_CHIEF_concepts_brief.md`. Lenses run as fresh subagents (direct dispatch): design
critic, zoom-out (YAGNI / cost), inventive catalyst. What each changed in the draft is in the last column.

| # | Lens | Finding (short) | Taken into the draft |
|---|---|---|---|
| B1 | Design, Catalyst | Blocker: everything through `runWorkspaceTool` runs as `admin`, `boxScope: all` (`workspace-tools.ts` `staffActor`), and anyone in the chat can answer Chief's `request_approval`: a member gets admin actions by asking Chief. | Tools split in tiers. Phase 1 MCP has reads and additive, reversible writes only. Admin-only and destructive actions become **pending actions** a workspace admin confirms in our app (identity by `/api/v1/me`), phase 2. Approval webhook (`approval.approved` carries `answer.by`, `hub-events.ts` `emitReplyWebhook`) kept as a spike, not relied on. |
| B2 | Design, Catalyst | Blocker: the URL token is readable by the whole workspace (engine config on a shared machine; maybe the Vault UI, audit rows). "Bound to Chief" cannot be enforced. | Token belongs to the workspace, stated as such. Power ceiling: the token grants nothing a member could not already do or an admin could not undo. Exfiltration tools left out (`create_agent_share`, `publish_file`, `db_execute`, Vault, triggers, `send_message`). Spike S1 checks where the URL shows. |
| B3 | Zoom-out | Blocker: tying Chief to Chosen Crew would hold Chief until prices (C7). | Phase 1 is the service without Stripe, hires or cron. Chosen Crew is added later. |
| M1 | Zoom-out | Two needs bundled: app installs on iPhone (no agent risk) and Chief's powers. | Phase 1a app endpoints, phase 1b Chief MCP; each ships alone. |
| M2 | Zoom-out | Desktop already changes Depts. and installs through the hosted page. | Dept. endpoints are phone only; desktop uses the service only for our own tabs. |
| M3 | Zoom-out, Design | Chief as a template + `workspace.ready` listener over-builds; template may lose the schedule and the Crew HQ placement; existing Chiefs would be duplicated. | Chief stays created directly (as `install_chief.py` does). `ensureChief` adopts an existing Chief, adds only the credential. Called by `signup-duty` (replacing its `install_chief.py` step), lazily by the app endpoints, and once as a backfill. No org webhook in phase 1. |
| M4 | Zoom-out | Copying Rerun library templates is a content project. | Phase 2, Jason picks titles; licence question added. |
| M5 | Zoom-out | Upstash may not be needed: HMAC tokens are stateless. | Token = HMAC, verified without storage. Redis kept for rate limits, revocation version, idempotency keys and (phase 2) pending actions. Alternative recorded. |
| M6 | Design | Token in the URL path lands in logs. | Our logs redact the path (test); Vercel project access limited; rotation and per-workspace revoke. |
| M7 | Design | Re-issue: one server name per coworker, no URL update tool. | Rotation = add new entry, check, delete old entry; old token valid for a 10-minute grace. |
| M8 | Design, Catalyst | One org key for all; a looping Chief can exhaust it. | Separate org key for the MCP; per-token and per-workspace rate limits; workspace id only from the token, never from arguments (test). |
| M9 | Design | Client AI tokens: every MCP tool definition rides on Chief's turns. | Phase 1 MCP has 11 tools with short descriptions. |
| M10 | Design | `/v1/library` and `/v1/install` overlap Chosen Crew's `/v1/catalog` and `/v1/core-crew/install`. | One `/v1/catalog`, one `/v1/templates/install`; `chosen-crew.md` is aligned when its build starts. |
| M11 | Catalyst | Split executor (only it holds the write key) from the public front door. | Rejected for v1 (two deploys); one allow-listed hub module instead. Recorded in Alternatives. |
| M12 | Catalyst | Refuse MCP calls when Chief has no live run (`run.started` webhook). | Not taken (webhook lag, extra integration). Recorded. |
| N1 | Zoom-out | Costs and standing integrations need GO: Vercel Pro (Hobby is non-commercial), keys, Upstash, signup-duty change. | "What Jason must do". |
</content>
</invoke>
