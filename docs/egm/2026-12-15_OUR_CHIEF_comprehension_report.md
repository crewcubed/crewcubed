# [CREW-CUBED] Our Chief: stage 6 comprehension report, 2026-12-15

Fresh naive reader (egm-comprehension) on the first draft.

## What the design says (reader's paraphrase)

Rerun gives Crew Cubed workspaces no Chief of Staff, so a Vercel service with org keys serves app endpoints
(identity via the hub's `/me`, admin for writes) and an MCP server for our Chief via a secret URL in the
Vault. Phase 1 tools are additive; destructive ones wait for admin confirmation in phase 2. `ensureChief`
gives every workspace a Chief and credential.

## What the reader could not follow

Who "the hub" and "HQ Chief" are; "Confirm" vs "Never offered"; renaming a Vault entry; the ops key.

| ID | Sev | Finding | Resolution |
|---|---|---|---|
| C1 | Major | Rerun / Rerun Cloud / hub undefined. | Fixed: glossary row. |
| C2 | Major | HQ Chief, `signup-duty` undefined. | Fixed: glossary row. |
| C3 | Major | Deletes, triggers, Vault both "Never offered" and "Confirm". | Fixed: never list now only exfiltration tools. |
| C4 | Major | "Grants nothing a member could not do" is false. | Fixed: Goal 6 rewritten as an accepted grant (R1). |
| C5 | Major | Rename of Vault entry contradicts "no tool changes an entry". | Fixed: A/B alternating names. |
| C6 | Major | MCP install vs app install differ on switch-on, duplicates. | Fixed: both described; MCP switches members off. |
| C7 | Major | Ops path key unnamed. | Fixed: `ORG_KEY_CHIEF` with ops allow-list. |
| C8 | Nit | Q6 written as decided. | Fixed. |
| C9 | Nit | Slot, soul, Template Studio undefined. | Fixed: glossary. |
| C10 | Nit | Membership check unstated. | Fixed: `/me` workspace must equal `x-workspace-id`. |
