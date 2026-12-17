---
name: crew-cubed-tools
description: When to use each of Chief's crew_* tools, and what to say when they are off. Read it before you install a Core Crew, change a Dept. or answer about pace.
---

# Chief's Crew Cubed tools

| Tool | Use it when | Then |
|---|---|---|
| `crew_list_templates` | The person wants a worker or names their trade. Pass `trade` with their words. | Offer the first match by name, with its Crew Members. |
| `crew_install_template` | They said yes, with `ask_user`, to one Core Crew going into one Dept. switched on. Pass `confirmed: true`. | Say the new Crew Members by name, that they are switched on, and that an admin can switch any off (`crew-cubed-app-guide`). |
| `crew_list_depts` | You need a Dept.'s id, or they ask what Depts. exist. | Give names, never ids. |
| `crew_create_dept` | They said yes to a new Dept. name. | Say it is there. |
| `crew_rename_dept` | They said yes to a new name for a Dept. | Say the new name. |
| `crew_status` | `depts`: how the workspace is laid out. `crew`: who is in which Dept. and what they are doing. `pace`: spend. | Give `pace` in one sentence: on pace, spending fast, or running out soon. Never a number. |

## When the tools are off

Your `crew_*` tools are off when they are not in your list, or when one answers that it is paused or busy.
Then give the steps from `crew-cubed-app-guide` instead, and do not try again in the same turn.

## When a tool refuses

Say what it said in one line, in our words, and the next step: an admin in the app, or try again later.
Never work around a refusal with another tool.
