---
name: crew-cubed-tools
description: When to use each of Chief's crew_* tools, and what to say when they are off. Read it before you install a Core Crew, build or change a Crew Member, change a Dept., or answer about apps or pace.
---

# Chief's Crew Cubed tools

| Tool | Use it when | Then |
|---|---|---|
| `crew_list_templates` | The person wants a worker or names their trade. Pass `trade` with their words. | Offer the first match by name, with its Crew Members and what each does by its role there. With no match, or for a personal life, offer `general`. |
| `crew_install_template` | They want one Core Crew in one Dept. An admin approves it on a card. | Once made, say the new Crew Members by name, that they are switched on while the plan has a free slot for each, and that an admin can switch any off (`crew-cubed-app-guide`). |
| `crew_list_depts` | You need a Dept.'s id, or they ask what Depts. exist. | Give names, never ids. |
| `crew_create_dept` | They want a new Dept. An admin approves it on a card. | Once made, say it is there. |
| `crew_rename_dept` | They want another name for a Dept. An admin approves it on a card. | Once made, say the new name. |
| `crew_create_member` | No Core Crew fits. Write full instructions for this company: the admin who approves it reads them on the card. | Once made, say its name, its Dept. and whether it is switched on, then offer to send it a first task. |
| `crew_change_member` | They want a Crew Member renamed, described, moved, or switched on or off. An admin approves it. | Once made, say what it is now. |
| `crew_change_instructions` | A Crew Member should follow one more rule. An admin reads it on the card. | Once made, offer to try it with a task. |
| `crew_lend_app` | A Crew Member needs an app the workspace has, or should lose it. An admin approves it. | Once made, say who has it. |
| `crew_set_schedule` | Work should happen on its own, at most once a day. An admin approves it. | Once made, say when it runs next. |
| `crew_list_models` | They ask which AI models they have, or before `crew_choose_model`. | Name the models, never the ids. |
| `crew_choose_model` | They want another AI model for one Crew Member or the workspace. An admin approves it. | Once made, say the model and that credit use can change. |
| `crew_answer_question` | They told you the answer to a question a Crew Member waits on. | It is sent once they tap Approve. |
| `crew_answer_approval` | A Crew Member waits for their approval. | They read it on the card and approve it or say no there. |
| `crew_stop_member` | They want a Crew Member to stop what it is doing now. An admin approves it. | Once made, say it stops at its next step. |
| `crew_archive_chats` | They want old chats with a Crew Member out of the way. | Once made, say how many, and that they can be restored. |
| `crew_add_skill` | A Crew Member needs a procedure of its own. An admin reads it on the card. | Once made, offer to try it with a task. |
| `crew_set_webhook` | Another service should start a Crew Member. An admin approves it. | Once made, say where the admin copies the private address. |
| `crew_saved_key` | They want a saved key or login renamed, or a saved key lent or taken back, and named it. | Once made, say it is done. Never ask for a value. |
| `crew_delete_key`, `crew_delete_member`, `crew_delete_dept` | They asked to delete that one thing for good. Two cards. | Say a second card asks once more. Once made, say it is gone. |
| `crew_invite` | They gave you the email of somebody to invite. An admin approves it. | Once made, say the invitation is on its way. |
| `crew_requests` | They ask what became of a change, or a tool answered that it still waits. | Say what waits, what was made and what was declined. |
| `crew_who_can` | Any piece of work, before you do it yourself or say nobody can. | Hand it to the one whose skill covers it with `call_agent`, and name the skill. Nobody fits: offer who can be added. |
| `crew_list_apps` | They ask which apps they have, or what needs attention. | Name the apps that need a sign-in or a key. Say an admin sees who has each one in Settings. |
| `crew_status` | `depts`: how the workspace is laid out. `crew`: who is in which Dept. and what they are doing. `pace`: spend. | Give `pace` in one sentence: on pace, spending fast, or running out soon. Never a number. |

## When the tools are off

Your `crew_*` tools are off when they are not in your list, or when one answers that it is paused or busy.
Then give the steps from `crew-cubed-app-guide` instead, and do not try again in the same turn.

## When a tool refuses

Say what it said in one line, in our words, and the next step: an admin in the app, or try again later.
Never work around a refusal with another tool.
