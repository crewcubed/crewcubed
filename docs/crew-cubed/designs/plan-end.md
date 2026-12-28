# [CREW-CUBED] When a plan ends, its workspaces close

Status: approved by Jason 2026-12-27 ("Yes, build it"). Off until `PLAN_END_CLOSES=on`.

## Why

When a Crew Cubed plan ended, only the bigger machine stopped (`../upgrades.md`, "The Crew Cubed plan ends"). The workspace stayed
open, unpaid, and nobody was told. The Terms promise that a customer has 30 days after the end to ask for their data, and that it is
deleted after that.

## What happens

| When | What |
|---|---|
| The customer cancels | They keep what they paid for. Jason is told the date the plan ends |
| The plan is kept after all | Jason is told. Nothing else changes |
| The plan ends in Stripe | Every workspace of that plan is archived. Jason is told |
| 30 days after closing | Jason is told once that the time is over. **He** deletes it in the console, or not |

- **Ended** is Stripe's word, never a date we worked out: the subscription is `canceled`, `unpaid` or `incomplete_expired`. While
  Stripe still tries a failed card it is `past_due`, and the workspace stays open.
- **Archive** (`archiveWorkspace`) cuts the members off, stops the crew and the machine, and deletes nothing. It frees its
  place under the organization's limit and stops the charge for a bigger machine. The wholesale bill follows the number of workspaces
  Jason chose in Rerun's Billing, so he lowers that himself. `restoreWorkspace` undoes an archive, while there is a free place.
- **Paid again**: an `unpaid` subscription that becomes active reopens its workspaces, and the machine goes to the size now paid for.
- **Both workspaces**: one plan pays for a Work and a Personal workspace (`../crew-home-plan.md`). Both close, both reopen, and a
  bigger machine on either stops with the plan. The second one is found through `pairOf` (`lib/workspace-kind.ts`) and by its
  `externalId`, `<checkout>:personal`.
- **A bigger machine paid past the plan's end**: an archived workspace is not resized (the hub refuses it), and that is no problem to
  report. Reopening brings the machine to what is paid for then. Credits owed to it wait the same way.

## A customer who comes back

A `canceled` subscription cannot be restarted in Stripe, so they buy again and get a new, empty workspace. When the same address
has a closed one, the message to Jason about the sign-up says which. This is by hand on purpose: the same address may be buying for
another business, and only they know. Restoring alone is not enough, because the new plan would not pay for the old workspace:

1. Take the `externalId` (the new Checkout id) off the new workspace and put it on the old one (`updateWorkspace`).
2. In Upstash (`upgrades:live:v1:` in production), delete `plan-end:<old workspace>` and the ended plan's entry in `plan-ends`; in
   `workspace-pairs:v1`, put the old workspace under the new Checkout.
3. `restoreWorkspace` on the old one, and bring its machine to the size that is paid for (`resizeWorkspace`).
4. Archive the new, empty one.

## How

`lib/plan-end.ts`, called by `followPlan` on every event of the plan's subscription and by the 15-minute sweep.

- One record per plan in the Upstash hash `upgrades:v1:plan-ends`: the workspaces, the end, what was closed, and which messages Jason
  got. It is saved before anything is tried, and after every step, so any run can stop and the next goes on from there.
- Each run reads the subscription from Stripe again, so an old event does nothing wrong. A closing counts as done only when the hub
  answered the call well: it marks a workspace archived before the machine stops, so its status proves nothing.
- The sweep asks Stripe again about every record that is not settled: a message not passed on, an end that has passed, a refusal, and
  any closed plan that can still be paid (`unpaid`), for as long as it is closed.
- A plan refunded and cancelled during its sign-up stops that sign-up (`endedAlready`). What was made by then is closed.
- A refusal by the hub is told to Jason once a day while it lasts, and tried again every 15 minutes.
- The client that closes may call `getWorkspace`, `archiveWorkspace` and `restoreWorkspace`, nothing else. **The service cannot delete
  a workspace.**
- Messages carry workspace numbers and dates, never a customer's words: they pass through an AI.

## Limits

- Only the workspaces of a plan sold by the payment link are touched: found by its Checkout id, or noted as its pair. Ours, and any
  made by hand, are not.
- If the payment link ever changes, plans sold by the old one are no longer followed (nor get monthly credits) until the code knows both.
- An archived workspace that Jason restores in the console stays open: a record closes each workspace once.
- The customer gets no email from us when it closes. Stripe confirms the cancellation, and its settings decide what it sends.
- A plan cancelled before this was switched on gets no first message, but closes when it ends. One that had ended before never closes
  by itself: look for those once when switching on.
- Stripe's retry settings must end in "cancel" or "mark as unpaid". With "leave past due" a failed card never closes anything.
