# [CREW-CUBED] Upgrades: concepts brief (2026-12-15)

* **Author:** jayzizi (written by Claude Code/MBP)
* **Date:** 2026-12-15
* **Source:** EGM brainstorm, seven Goldfish lenses (design, codebase details, zoom-out, comprehension,
  implementation readiness, structural, inventive catalyst) run through the synthesizer on
  `2026-12-15_UPGRADES_brainstorm-notes.md`. Read-only reviewers; this file is their synthesized brief.

## Overview: weakest points first

1. **Pro app places cannot be delivered by the service.** The organization API has no operation to read
   or set them; only Rerun's console can (`apps/ui/ee/services/organization-pro-apps.service.ts`), and
   we cannot add one. Selling them needs either Rerun to ship the operation or a written manual
   fulfilment promise (turnaround and refund rule).
2. **`resizeWorkspace` is owner-only** (`ownerOnly: true` in `organization-api-workspaces.ts`, enforced in
   `apps/ui/ee/lib/organization-api/dispatch.ts`). `ORG_KEY_APP` may be an admin key. Use a separate owner
   key held only by the billing path.
3. **Two charges that can fail apart.** Rerun charges Jason's organization at once (prorated); our Stripe
   charges the customer. Rerun's refusals: `machineDataTooBig`, `chargeRefused`, `organizationSuspended`,
   `workspaceArchived`, `organizationSubscriptionNotActive`, `organizationSubscriptionMissing`.
4. **Selling inside the phone app** may fall under Apple 3.1.1 / Google Play payments rules (general
   knowledge, not checked in the repo). Jason's call.
5. **The service cannot take a webhook yet**: the router parses JSON before routing (signature needs the
   raw body), demands a hub session, and `SERVICE_PAUSED=writes` refuses every POST.
6. **No billing state store.** Only Upstash (pins). Needs a workspace → subscription link.
7. **Unknown cost side**: "Rerun Lifetime" may be billed by hand, which changes margins.

## Analysis

- One owner of truth: the Stripe subscription is what the customer paid for; the hub carries it out.
  Webhooks are at-least-once and unordered, so each is only a signal: reread the subscription, drive the
  workspace toward it, lock per workspace.
- Drift: Rerun's console can change a workspace without our subscription knowing; compare on every read.
- A downsize takes minutes; treat resize as asynchronous.
- Older phone builds only know the error codes they shipped with; new codes still carry a message.
- Customer words: define "place", avoid vCPU/GB jargon alone, show prices and renewal dates, say what a
  non-admin sees, give every refusal a next step. Rerun's name never on receipts.
- Reuse: `orgClient` and `APP_OPERATIONS`, `callerOf`/`requireAdmin`, `ServiceError`, phone
  `callService`, the desktop service-call pattern of `desktop-pins.ts`, `MACHINE_SPECS`.

## Goals vs. Non-Goals

* **In-Scope Goals:** admin buys a bigger machine (and Pro app places once deliverable), charged at once
  and monthly on Praesepe AI LLC's Stripe; the service applies it with `resizeWorkspace`; refusals in
  plain words; phone and desktop show the same screen; Stripe test mode and a fake hub in tests.
* **Out-of-Scope Non-Goals:** our own proration engine; machine-use charts; in-app purchase; live keys,
  live products or real charges without Jason's GO; resizing a real workspace in tests.

## Alternatives Weighed

| Option | For | Against |
|---|---|---|
| A. Our own in-app card form + webhooks | full control | a billing system of our own; store risk |
| B. Stripe-hosted Checkout + Customer Portal + one webhook + reconciler (**favoured**) | Stripe does cards, dunning, invoices, cancels; one link-out for phone and desktop | one extra step; store link-out rules vary by region |
| C. Sell by hand (Stripe invoice, Jason resizes in the console) | no code | does not scale |
| D. Bundle places into plan tiers | no metering | still needs a hub write path |
| E. Rerun bills end customers under our brand | no double record | depends on Rerun; may show its name |
| F. Authorise, capture after the hub confirms | no paid-for-nothing | no read path for places; 7-day hold window |

## Key Decisions & Staging for Next Steps

Decisions for Jason (question / default): billing mode of the org (check in console); owner key for
resize (separate `ORG_KEY_BILLING`); retail prices (set on Stripe, never in code); proration on upgrade
(charge prorated at once); downgrade timing and refunds (no refund, said plainly); failed payment (Stripe
retries, then back to Small); order of charge and resize; phone payment (link out to hosted Checkout
where allowed); Pro apps (wait for Rerun's operation, or fulfil by hand with a written turnaround).

Staging: S0 groundwork (resize in `APP_OPERATIONS`, refusal reasons, `GET /v1/upgrades`), S1 machine size
with Checkout, Portal, webhook, store and reconciler, S2 phone, S3 Pro app places once deliverable.
