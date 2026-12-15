# [CREW-CUBED] Our Chief: stage 7 critic report (design + structure), 2026-12-15

Fresh subagent (egm-design) on lines 1-413 of the first draft, claims checked in the repo.

| ID | Sev | Finding | Resolution |
|---|---|---|---|
| D1 | Blocker | `crew_get_member` returns MCP server URLs (incl. Chief's), soul, setup (`mcp-account/agents.ts:180`; `withoutCredentialUrls` does not apply to account scope). | Fixed: no `get_agent`; `crew_list_members` projects to name, Dept., on/off, description; test with a URL-bearing server. |
| D2 | Major | `crew_pending_cards` reads others' threads (`conversation.service.ts:231`); "no tool sends data out" ignores Chief's own tools. | Fixed: dropped (No, even with confirm); ceiling restated. |
| D3 | Major | `crew_move_member` widens reach. | Fixed: Confirm (phase 2). |
| D4 | Major | Switch-on and install spend slots and AI. | Fixed: switch-on Confirm; MCP install switches members off. |
| D5 | Major | Rotation's rename impossible (`vault-tools.ts:76`). | Fixed: A/B names, skills name-independent. |
| D6 | Major | Revoke-all and deleted entry never repaired. | Fixed: reconcile job checks `list_vault`, re-issues. |
| D7 | Major | `ensureChief` races, orphans. | Fixed: record `issuing` first, find-before-create, 60 s lock. |
| D8 | Major | Member GETs trigger writes; could recreate a deleted Chief. | Fixed: no lazy ensure; `removed` tombstone, `--recreate` only. |
| D9 | Major | `x-workspace-id` not tied to `/me`. | Fixed: exact match, `wrongWorkspace`, test. |
| D10 | Nit | `answer.by` can be null. | Fixed in the hub table. |
| D11 | Major | S2 decides the design, buried. | Fixed: "Gates" table with fallbacks. |
| D12 | Nit | No summary, metrics; Security far from credential. | Summary and measures added; Security kept after the plan (line budget). |

Structure and style were judged within D12 and stage 6; no separate structural/style agent was run (line
budget held at 450).
