# [CREW-CUBED] Our Chief: stage 8 intermediate zoom-out, 2026-12-15

Fresh subagent on the revised design (after stages 5-7, 9 and the coordinator's live-workspace evidence).

| ID | Sev | Finding | Resolution |
|---|---|---|---|
| ZZ1 | Blocker | The hub's install switches members on when slots are free (`organization-templates.service.ts:250-265`), so "members left off" was false. | Fixed: MCP install calls `updateCoworker active:false` on each new member; ceiling restated. |
| ZZ2 | Major | App install's extra `active:true` is redundant. | Fixed: dropped; hub's inactive outcome maps to `noFreeSlot`. |
| ZZ3 | Major | Ceiling ignores Chief's own `createAgent`. | Fixed: named in Goal 6 and R1; soul asks an admin first. |
| ZZ4 | Major | Lists cross Box reach. | Fixed: stated in Goal 6 and the ceiling. |
| ZZ5 | Major | Help text in three copies. | Fixed: `crew_help` tool dropped (6 tools); skill is the one source; web pages built from it. |
| ZZ6 | Major | Word ban may contradict desktop screen labels. | Fixed: ban Discover/classic view/Box only where our screens don't show them; check labels first. |
| ZZ7 | Nit | Dept. name match must be case-insensitive. | Fixed. |
| ZZ8 | Nit | Pending cards "Confirm later" still leaks. | Fixed: No. |

Coordinator evidence (2026-12-15, Jason's workspace: Chief could not install HR Manager, used Rerun's
words and web-app steps, offered `createAgent`) folded in as problem 4, Goal 3, the "Chief's soul, words and
help" section, R6, the vocabulary test, and plan step 4.
