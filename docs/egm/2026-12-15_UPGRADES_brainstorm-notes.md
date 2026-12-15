# [CREW-CUBED] Upgrades: brainstorm notes (2026-12-15)

Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.

## Where the problem comes from

Jason, 2026-12-15: "ReRun now allows us to resell the 3 pro tools and upgraded server sizes. We may
need to add that into an 'Upgrades' section or something on both mobile and desktop. Charge the
customer on the spot and monthly going forward."

The task came as an already-scoped dispatch from the parent session (goal, scope, done-condition and
fences all given), so the brainstorm's open-ended clarification step used that brief as the anchored
problem. The questions only Jason can answer (prices, margins, proration, refunds, Apple) are carried
to the design doc as a table with defaults instead of being guessed.

## Anchored hypothesis

A workspace admin of a Crew Cubed workspace opens **Upgrades** on the phone or the desktop app, picks
how many WhatsApp Pro, LinkedIn Pro and Slack Pro places they want and a machine size, and pays with a
card on Stripe (Praesepe AI LLC). They are charged at once and then every month. Our service
(service.crewcubed.com) hears Stripe's webhook and changes the workspace on Rerun's hub with the
organization key. Downgrades, cancels and failed payments bring the workspace back down. Members who
are not admins see what the workspace has, and are refused any change (`notAdmin`).

## What Rerun's hub lets our service do (read from the code on origin/dev and upstream/dev, 2026-12-15)

| Want | Organization API (service, org key) | Rerun console only | Notes |
|---|---|---|---|
| Read machine size | `getWorkspace` → `machineSize` (`small`/`medium`/`large`) | | already in `APP_OPERATIONS` |
| Change machine size | `resizeWorkspace` `POST /workspaces/{id}/resize` `{ size }` | | bigger: charged to the org's card at once, prorated, grows in place with one restart. Smaller: fresh machine, a few minutes offline, cheaper from the next invoice, no refund. Refused (`refused` / `machineDataTooBig`) when the data would fill too much of the smaller disk. Not yet in our `APP_OPERATIONS`. |
| Read Pro app places | none | `loadWorkspaceProAppsAction` | **gap** |
| Set Pro app places | none | `saveWorkspaceProAppsAction` (console page of a client workspace, the screenshot's stepper) | **gap**: never below the accounts already connected (`proAppsBelowAccounts`). Charged to the org at once (`charge: true`). |
| Machine use now / last 24 h | none in the org API | console Machine section | gap, nice-to-have only |

How Rerun bills the organization (`organization-pro-apps.service.ts`, `organization-machines.service.ts`,
`ee/lib/billing/organization-items.ts`): Pro app places and machine sizes are Stripe items on the
organization's white-label subscription, one item per app and per size, whose quantity is the sum over
its running workspaces. Rerun's monthly prices (`PLAN_PRICES_CENTS`, `MACHINE_PRICES_CENTS`):
WhatsApp Pro $9 a place, LinkedIn Pro $9 a place, Slack Pro $3 a Crew Member in Slack, medium machine
+$20 (4 vCPU, 16 GB, 60 GB disk), large +$70 (8 vCPU, 32 GB, 150 GB disk). An organization whose
`billing` is not `stripe` is billed by hand: the console changes the counts with no Stripe write.
Jason's organization shows "Rerun Lifetime" in its Billing; whether it is `stripe` or manual is not
visible from the code (open question).

## Constraints

- Customers never see Rerun's name, brand or pages. Public words: "Crew Member", "Dept.".
- Whatever the desktop gets, the phone gets.
- Admin-only actions are refused by the service with `notAdmin`.
- Stripe account: Praesepe AI LLC, one account for every brand. Keys are Jason's. Nothing creates
  products or prices, nothing uses live keys, nothing charges a real card without Jason's GO.
- The service holds the only org key; it is the only writer to the hub for this.
- The hub is Rerun Cloud's server: we cannot add an org API operation ourselves.
