# [CREW-CUBED] Our Chief: stage 9 implementation readiness report, 2026-12-15

Fresh subagent (egm-implementation-readiness) on the detailed plan, paths checked in the repo. All named
files exist; all org operations exist (`organization-api.ts`, `organization-api-workspaces.ts`); the tools
are in `TOOL_ACCESS`; `createApiClient` exists; `pnpm-workspace.yaml` covers `apps/*`.

| ID | Sev | Finding | Resolution |
|---|---|---|---|
| R1 | Major | Typed `createBoxes`/`renameBox`/`deleteBox` exist. | Fixed: used instead of raw tools. |
| R2 | Major | `listCoworkers`/`getCoworker` answer loose objects. | Fixed: projection named; recorded real answers in the fake hub. |
| R3 | Blocker | Org templates have no slug; `[slug].tsx` assumes Rerun rows. | Fixed: route `templates/core/[id].tsx`; catalog to card mapping stated. |
| R4 | Major | One `HUB_ORIGIN` vs phone channels. | Fixed: one deploy per hub (production, staging), `SERVICE_ORIGIN` per channel. |
| R5 | Major | Desktop token read unspecified. | Moot: desktop cut from phase 1. |
| R6 | Major | Service build setup missing. | Fixed: package, tsconfig, vitest, vercel.json, Node 22. |
| R7 | Major | Contract check script unnamed. | Fixed: `scripts/crew-cubed-service-contract.mjs`, root scripts, snapshot path. |
| R8 | Major | `installs` hook and `deptActions` options unspecified. | Fixed: `useCoreCrewCatalog`, `Options.service`, `isAdmin`, texts. |
| R9 | Major | Endpoint shapes only prose. | Fixed: item fields, error envelope and statuses. |
| R10 | Major | Soul hash not in record. | Fixed differently: compare against `install_chief.py` text, no stored hash. |
| R11 | Nit | `rename_vault_entry`. | Moot: A/B names. |
| R12 | Nit | `crew-cubed-templates.ts` vs new file roles. | Fixed: stated. |

Codebase-details lens: covered by this agent's path checks and D-findings; not run separately.
