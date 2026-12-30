# Crew Cubed service

[CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.

The phone's `/v1` endpoints (the shapes are in `packages/contracts/src/crew-cubed-service.ts`): the Core
Crew catalog (with our copies of Rerun's library, `catalog/library.ts`, design in `docs/crew-cubed/own-library.md`), installing a template into a Dept. (or the first one, when none is named), Dept. list, create, rename and delete, moving a Crew
Member to another Dept. (`PATCH /v1/crew-members/{id}/dept`, admins), saving a Crew Member as a template
(`POST /v1/crew-members/{id}/template`, only people on the organization's own team, as on the desktop) and
`GET /v1/abilities` (whether the caller is on that team), `GET /v1/picture-names` (the name of each picture of the organization's library by its id, so the apps draw a copy of a cube as that cube), and each person's pinned Crew Members for a
workspace (`GET` and `PUT /v1/pins`, any member, their own list only; design in
`docs/crew-cubed/conversation-order.md`), the cubes customers make
(`PUT` and `DELETE /v1/crew-members/{id}/custom-cube`, `POST /v1/custom-cubes`: drawn here from `cube-parts/` and given to the hub as the
Crew Member's own picture; design in `docs/crew-cubed/designs/custom-cubes.md`), and Upgrades (`GET` and `POST /v1/upgrades`,
`POST /v1/upgrades/billing`, AI credit packs `POST /v1/upgrades/credits`, Stripe's `POST /v1/stripe/webhook`; design in `docs/crew-cubed/upgrades.md`). It holds the
organization key and does all of this through the hub's organization API. The design is
`docs/crew-cubed/our-chief.md`.

## Settings (set by Jason in Vercel, never in the repo)

| Name | What |
| --- | --- |
| `HUB_ORIGIN` | The hub this deploy serves, e.g. `https://app.crewcubed.com` |
| `ORG_KEY_APP` | An organization write key, made in the console under Organization → API |
| `SERVICE_PAUSED` | `off` (default), `writes` (reads only, pin saves included) or `all`: pauses it without a deploy |
| `ORG_KEY_BILLING`, `STRIPE_UPGRADES_KEY`, `STRIPE_UPGRADES_WEBHOOK_SECRET`, `UPGRADE_PRICE_MEDIUM`, `UPGRADE_PRICE_LARGE`, `UPGRADE_CREDIT_PRICES`, `UPGRADES_RETURN_URL`, `UPGRADES_LIVE`, `UPGRADES_ALERT_WORKSPACE`, `PLAN_PAYMENT_LINK`, `PLAN_MONTHLY_CREDITS`, `CRON_SECRET`, `SERVICE_ORIGIN` | Upgrades and AI credits, see `docs/crew-cubed/upgrades.md` ("Settings", "Stripe setup"). Without the Stripe key the screen says Upgrades are not open yet |
| `PLAN_END_CLOSES` | A plan that ended closes its workspaces, see `docs/crew-cubed/designs/plan-end.md`. Off unless `on` |
| `SIGN_UPS`, `RESEND_API_KEY`, `SIGN_UP_EMAIL_FROM`, `HUB_EVENTS_SECRET` | New customers' workspaces made by the service, see `docs/crew-cubed/designs/sign-up.md`. Off unless `SIGN_UPS` is `on` |
| `PERSONAL_WORKSPACES` | Who gets a Personal workspace: `on` for everybody, or the payers' email addresses, comma-separated. Unset reaches nobody. See `docs/crew-cubed/crew-home-plan.md`, "Trying it before the release" |
| `COLLAB_PERSON_KEY` | Crew Collab's own key, at least 32 characters, never an organization key. It opens `POST /v1/collab/person` and nothing else: whether a person belongs to a workspace, and as `admin`, `member` or `none` (`lib/collab-person.ts`). Unset or shorter, the endpoint answers 404 |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | The pins store, set by Vercel's Upstash for Redis integration (free plan, `iad1`, no read regions: a read region could answer an old version). Without them `/v1/pins` answers `servicePaused` |

## Run the checks

```bash
corepack pnpm --filter @rerun/contracts build
cd apps/crew-cubed-service && npx vitest run && npx tsc --noEmit -p tsconfig.json
```

The tests answer with a fake hub, a fake Stripe and a fake Upstash; nothing reaches a real one.

## Deploy and roll back

A Vercel project whose root directory is `apps/crew-cubed-service` (see `vercel.json`). Deploys, the
domain and the keys wait on Jason's go. To roll back, promote the previous deploy in Vercel, or set
`SERVICE_PAUSED=all`.

## Chief's words (`chief/`)

The text the service will put in each workspace's Chief (`docs/crew-cubed/chief-powers.md`, section 1):
`soul.md` (our rules block, versioned in `rules-versions.json`), the skills `crew-cubed-app-guide` (also shared with every Crew Member by `lib/guide.ts`),
`crew-cubed-tools` and `crew-cubed-trades`, and `trades.json` (101 trades and their Core Crews).
`pnpm chief:trades` rewrites the trades skill after `trades.json` changes. `chief/chief.test.ts` fails on a
forbidden word (`chief/words.ts`), a changed block without a new version, or a stale trades skill.

The rules block also reaches every live Chief (2026-12-17): `pnpm chief:guide` writes `chief/rules-block.generated.ts`
from `soul.md` (and the new version's hash into `rules-versions.json`), and the hourly guide sweep
(`lib/guide.ts`) runs `lib/chief-rules.ts` on each workspace it visits. It replaces the Chief's block only
while its text is a version we shipped, so an edited block, or a soul with no block, is left as it is. The one
exception is the text our own sign-up installer wrote before the block existed (`INSTALLED_SOULS`, 2026-12-22): it
is replaced whole, so a workspace set up from an old copy gets the current rules within the hour. A new version makes every workspace due again. `biz-in-a-box/core-crew/skill/chief-soul.md` is a copy of `soul.md`, so new
Chiefs start with the marked block.

## Chief's tools (`/mcp/v1/<token>`)

`api/mcp.ts` → `lib/mcp.ts`: the MCP server Chief's nine `crew_*` tools come through (`lib/chief-tools.ts`).
The token's sha256 names one workspace in Redis (`chieftok:v1:<sha256>` → `{"workspaceId": n}`). Settings:
`ORG_KEY_CHIEF` (a second org key; without it the tools answer paused), `CHIEF_MCP_PAUSED=on` to stop them and every approval,
`SERVICE_PAUSED` as for the phone. Limits in `lib/chief-limits.ts`.

`lib/chief-link.ts` puts the link in each workspace's Vault, lent to Chief alone, by a sweep
(`/v1/chief/links/sweep`, every 15 minutes). `chieflink:v1:<workspaceId>` says which token is live; every other one is
refused. A link is replaced every day, and at once when anyone but Chief holds it.

His tools read. The four that change something file a request (`lib/chief-changes.ts`, `lib/chief-requests.ts`) that an
admin answers in our apps, `GET /v1/chief/requests` and `POST /v1/chief/requests/{id}/approve` or `/decline`; design in
`docs/crew-cubed/designs/chief-approvals.md`. With the link, the sweep also switches off, once, the hub's own tool that
lets Chief build a Crew Member without that card.

- `CHIEF_NEXT_ROLLOUT`: which of the crew workspaces try the newest tools first, and Chief's latest rules, which teach them (`docs/crew-cubed/designs/chief-setup-and-coach.md`): ids with commas or `all`. Unset reaches nobody, and every Chief keeps the rules it has.
- `CHIEF_CREW_ROLLOUT`: which of them also get the tools that change the crew (`docs/crew-cubed/designs/chief-crew-manager.md`), ids with commas or `all`. Unset reaches nobody.
- `CHIEF_LINK_ROLLOUT`: the workspaces that get a link, ids with commas, or `all`. Unset reaches nobody.
- `CHIEF_LINK_ROTATE_BEFORE`: an ISO date. Every link issued before it is replaced, and every request asked before it is void, when one may have leaked. Vercel's
  request log shows the address, so never print `requestPath`.
- An admin who deletes the entry, or takes it from Chief, has switched his tools off: the sweep never puts it back. To
  give it back, delete the `chieflink:v1:<workspaceId>` record.
