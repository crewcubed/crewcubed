# EGM brainstorm review: Inventive Catalyst (contradictions)

* Target: `docs/egm/2026-12-15_CHIEF_POWERS_concepts_brief.md`. Reviewer: fresh `egm-inventive-catalyst`
  subagent (read-only; report saved by the drafter, shortened, 2026-12-15).
* Labels: build-now (first wave, on Jason's GO), later (after a spike or phase 2), no.

## Facts the brief did not use

- F1. Org keys come as read and write; a read key makes `runWorkspaceTool` refuse every write tool
  (`workspace-tools.ts` `keyReachOf`, `key-access.ts` `scopeRefusal`).
- F2. The Chief of Staff's tools check who is behind the turn ("Only an admin's turn may use them",
  `tool-defs.ts`); the org key runs everything as staff admin (`staffActor`). Root of the main contradiction.
- F3. A coworker can register its own MCP server with `mcp_register` (`apps/engine/src/tools/builtin/self.ts`),
  headers referencing `${KEY}` variables filled through `request_secret`.
- F4. Upstash is already wired in the service (`/v1/pins`).
- F5. `hub.ts` has one list; it lacks `getWorkspaceUsage`, `getWorkspaceAccess`, `listWorkspaceMembers`,
  `listCoworkers`, `runWorkspaceTool`.
- F6. `getWorkspace` returns `memberCount`, `credit`, `setup`; `listWorkspaceMembers` returns role, boxScope,
  email, invitations.
- F7. Usage splits by day, source and Crew Member, never by person.
- F8. Org webhooks include `workspace.ready`; `approval.*` carry `answer.by`.
- F9. `upsert_skill`, `get_team_status`, `list_schedules` are reachable through `runWorkspaceTool`.

## Contradictions and resolutions

1. **Admin powers vs. any member drives Chief (Blocker beyond Goal 6).**
   - *Solo-owner mode* (build-now, with the MCP): before a write beyond Goal 6, read `listWorkspaceMembers`
     (60 s cache); unlock only when every member is admin and no invitation is pending. Injection from
     web/mail is still possible, so destructive and spending actions stay out even then.
   - *Chief proposes, phone confirms* (later, phase 2): pending action in Redis, admin confirms through
     `/v1/pending/{id}/confirm` with `/me`.
   - *Approval card as signature* (later, S3): match `approval.approved` `answer.by` to an admin.
   - *Crew HQ reach gate* (later).
   - *Field-level allow-list* (build-now): Chief's `updateCoworker` calls take a fixed set of keys, tested.
   - *Reword "ask an admin before create_agent"* (build-now): Chief cannot check who is admin.
2. **Connections wanted vs. S2 may fail (Major).**
   - *S2b* (later spike): an admin mints a key in the phone, pastes it into Chief's `request_secret` card, Chief
     calls `mcp_register` with `Authorization: Bearer ${CREW_CUBED_KEY}`. Manual, but also consent.
   - *Push, don't pull* (build-now): `runWorkspaceTool upsert_skill` pushes help, a trade catalog and
     optionally a digest, so Chief is useful with no credential.
   - *One core, two transports* (build-now): each power a function used by `/v1` and `/mcp/v1`.
3. **More powers vs. tokens per turn (Major).** Read powers as skills; one `crew_status` tool with a `topic`;
   later, tool list per tier.
4. **Soul in the repo vs. customer edits (Major).** A marked block (`<!-- crew-cubed:rules vN -->` …
   `<!-- /crew-cubed:rules -->`) the service owns and replaces only while its hash matches the last version
   shipped; the rest is the customer's. Move the text into `apps/crew-cubed-service/chief/`.
5. **Spend vs. privacy.** Mirror the hub through `getWorkspaceAccess` `usage`; split by Crew Member, never
   person; refuse when no credit is given; apply the same gate before the check-in mentions spend. Add the
   day credit runs out (`leftMicros ÷ pace`).
6. **Automatic Chief vs. no org key in the HQ Chief (Nit).** An org webhook on `workspace.ready` calls
   `ensureChief` (later, on GO): fires once, so it cannot recreate a deleted Chief.

## Marked "no"

Rerun library installs through the org key; inviting people; moving credit; changing models or access;
`get_agent` whole; pending cards of others; run transcripts across Depts.; a Brain page for the digest.

## Corrections to the brief

"One new allow-list entry" is false (F5). Cube faces through `updateCoworker` break Goal 6 unless fields are
pinned. Whole-crew installs switch members on before Chief switches them off: say so. Redis is not new.
