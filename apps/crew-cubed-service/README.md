# Crew Cubed service

[CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.

The phone's `/v1` endpoints (the shapes are in `packages/contracts/src/crew-cubed-service.ts`): the Core
Crew catalog, installing a template into a Dept., Dept. list, create, rename and delete, moving a Crew
Member to another Dept. (`PATCH /v1/crew-members/{id}/dept`, admins), saving a Crew Member as a template
(`POST /v1/crew-members/{id}/template`, only people on the organization's own team, as on the desktop) and
`GET /v1/abilities` (whether the caller is on that team). It holds the
organization key and does all of this through the hub's organization API. The design is
`docs/crew-cubed/our-chief.md`.

## Settings (set by Jason in Vercel, never in the repo)

| Name | What |
| --- | --- |
| `HUB_ORIGIN` | The hub this deploy serves, e.g. `https://app.crewcubed.com` |
| `ORG_KEY_APP` | An organization write key, made in the console under Organization → API |
| `SERVICE_PAUSED` | `off` (default), `writes` (reads only) or `all`: pauses it without a deploy |

## Run the checks

```bash
corepack pnpm --filter @rerun/contracts build
cd apps/crew-cubed-service && npx vitest run && npx tsc --noEmit -p tsconfig.json
```

The tests answer with a fake hub; nothing reaches a real one.

## Deploy and roll back

A Vercel project whose root directory is `apps/crew-cubed-service` (see `vercel.json`). Deploys, the
domain and the keys wait on Jason's go. To roll back, promote the previous deploy in Vercel, or set
`SERVICE_PAUSED=all`.
