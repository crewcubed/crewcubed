# [CREW-CUBED] Upgrades: a bigger machine (and, later, Pro apps), paid by the workspace

Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.

Status: reviewed design, 2026-12-15. Built as a stack of pull requests to `dev`; nothing is live. Stripe
products and prices, live keys, real charges, deploying the service and publishing the apps all wait on
Jason's GO. EGM: `docs/egm/2026-12-15_UPGRADES_brainstorm-notes.md`, `..._concepts_brief.md`,
`..._review_report.md` (5 blockers and 12 should-fix, all resolved below).

## Words used here

- **Hub**: Rerun Cloud's server that runs Crew Cubed workspaces (app.crewcubed.com). We cannot change it.
- **Service**: our own server, `apps/crew-cubed-service` (service.crewcubed.com). It holds the organization
  keys and is the only thing that changes workspaces through the hub's organization API.
- **App key / owner key**: organization API keys made in Rerun's console. An admin's key cannot resize a
  machine; an owner's key can, and can also delete workspaces, so the service keeps it apart (below).
- **Small**: the machine every workspace gets with its plan, at no extra cost: 2 vCPU, 8 GB memory, 20 GB disk.
- **Place**: one WhatsApp Pro or LinkedIn Pro account a workspace may connect, or one Crew Member that may
  work in Slack (Slack Pro).

## The problem

Jason, 2026-12-15: "ReRun now allows us to resell the 3 pro tools and upgraded server sizes. We may need
to add that into an 'Upgrades' section or something on both mobile and desktop. Charge the customer on
the spot and monthly going forward."

Today only Jason can change a workspace's machine or Pro apps, in Rerun's console, and nobody pays Crew
Cubed for it.

## What v1 does

An **Upgrades** screen, the same on the phone and the desktop app.

- **Machine**: Small (included), Medium or Large, in plain words first ("For a few Crew Members", "For a
  busy crew", "For a large crew"), the numbers under them (`MACHINE_SPECS`: Medium 4 vCPU, 16 GB, 60 GB;
  Large 8 vCPU, 32 GB, 150 GB), each with its price a month. An admin picks one and pays.
- **Pro apps**: WhatsApp Pro, LinkedIn Pro and Slack Pro, side by side, each shown **"Not on sale
  yet"**. The hub has no operation the service could set places with (below), so v1 does not
  sell them.
- The monthly total, what the workspace pays for, what it runs on now, the renewal date, and "Back to
  Small on <date>" when the upgrade was taken off.
- **AI credits**: packs bought once (no subscription), each with its credits and its price, a **Buy**
  button per pack, what the workspace has left this month and any credits paid for that are still on the
  way. Section "AI credits" below.
- **Billing** opens Stripe's customer portal: card, invoices. Plan changes are made on our screen only.
- A member who is not an admin sees the screen read-only with "Only an admin of your workspace can
  change upgrades." The service refuses their changes with `notAdmin`.

Rerun's name shows nowhere: not on the screen, not on Stripe's pages, receipts or statement descriptor
(the Praesepe AI LLC account shows its own name).

## What the hub lets the service do

Read from the code on `origin/dev` and `upstream/dev`, 2026-12-15.

| Want | Organization API | Notes |
|---|---|---|
| Read the machine size | `getWorkspace` → `machineSize` | app key |
| Change the machine size | `resizeWorkspace`, `POST /workspaces/{id}/resize` `{ size }` | **owner keys only**. Bigger: Rerun charges Jason's organization at once, prorated, and the machine grows in place with one restart. Smaller: a fresh machine, a few minutes offline, cheaper from the next invoice, no refund. Refusals: `machineDataTooBig` (the data would fill more than 75% of the smaller disk), `chargeRefused`, `organizationSuspended`, `workspaceArchived`, `organizationSubscriptionNotActive` |
| Read or set Pro app places | **none** | Only Rerun's console. Never below the accounts already connected (`proAppsBelowAccounts`). **This is why v1 does not sell them.** |
| Read or set Pro app places | **none, for all three** (WhatsApp Pro, LinkedIn Pro, Slack Pro) | Slack Pro is no different: one console screen sets the three counts. Asking Rerun for `getProApps` / `setProApps` (same rules as the console) unblocks all three at once |
| Read the workspace's credit | `getWorkspace` → `credit.leftMicros` | app key |
| Read the organization's credit reserve | `getCredit` → `balanceMicros` | write key (the owner key here) |
| Move credit into a workspace | `allocateCredit`, `POST /workspaces/{id}/credit` `{ credits, requestId }` | write key. The same `requestId` never moves credit twice. Refusals: `organizationCreditInsufficient` (reserve too low), `organizationCreditBusy`, `workspaceArchived` |
| **Fill the reserve** | **none** | Only Rerun's console (`buyOrganizationCreditAction`): Jason pays Rerun on Rerun's Stripe, $20 to $10,000 at a time, at cost (`CREDITS_PER_USD` = 100, so $1 = 100 credits) |
| Machine use now / last 24 h | none | not needed for v1 |

How Rerun bills Jason: each Pro app and each paid size is an item on his organization's white-label Stripe
subscription, its quantity the sum over running workspaces. Rerun's monthly prices
(`packages/contracts/src/billing.ts`): Medium +$20, Large +$70, WhatsApp Pro $9 a place, LinkedIn Pro $9,
Slack Pro $3. When his organization has no Stripe subscription at Rerun (`organizationSubscription` null),
the hub changes sizes without charging anything: whether "Rerun Lifetime" is that case is question 1.

## How it works

```
phone / desktop ── /v1/upgrades ──▶ service ──▶ Stripe (Praesepe AI LLC)
                                      │  ▲            │
                                      │  └─ webhook ◀─┘  signed, raw body
                                      ▼
                   hub: getWorkspace (app key), resizeWorkspace (owner key)
                   Upstash: upgrades:v1:{ws}, upgrades:v1:checkout:{ws}, upgrades:v1:lock:{ws}
```

1. **One record of truth**: the workspace's Stripe subscription, tagged `crewCubedWorkspaceId`. The service
   keeps a copy in Upstash (customer, subscription, status, paid size, renewal date, "ends at period
   end") and drives the machine toward it. A record it cannot read is an error, never "no upgrades"
   (that would open a second Checkout).
2. **Prices live on Stripe only**: the service reads the two price ids of its settings. A size with no
   price id, an unknown or inactive price, or no owner key is shown "Not on sale yet" and refused with
   `notForSale`. An unknown price id never takes the screen down.
3. **First purchase**: the service opens Stripe's hosted Checkout (a monthly subscription, one line) and
   keeps its address 30 minutes: a second tap, the other device or another admin gets the same page, so a
   workspace never pays twice. Nothing changes until Stripe tells the service it was paid.
4. **Later changes** (subscription active), one at a time per workspace (a 60-second lock; a second
   change meanwhile gets `upgradeInProgress`):
   - **Bigger**: Stripe charges the prorated difference to the card on file at once. If the card
     declines or needs a check, the subscription stays as it was (`paymentDeclined`). Then the machine
     grows.
   - **Smaller** (Large → Medium): the hub shrinks the machine **first**, so a workspace too full for it
     is refused (`machineTooFull`) before anything is billed; then the price changes from the next
     invoice, no refund.
   - **Back to Small**: Stripe keeps no subscription without items, so this cancels at the end of the
     period. The machine stays as paid until then; the screen says "Back to Small on <date>". Choosing a
     size again before that date undoes the cancel.
   - Every attempt sends Stripe a new idempotency key, and the workspace is always driven from a fresh
     read of the subscription, never from Stripe's answer to the update.
5. **Webhook** `POST /v1/stripe/webhook`: checked on the raw body with `STRIPE_UPGRADES_WEBHOOK_SECRET`,
   before the hub session check and before the pause switch. Four events: `checkout.session.completed`,
   `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`. Each
   is only a signal: the service rereads the subscription and applies it, so a repeat or an out-of-order
   event does no harm. Ignored: a subscription without `crewCubedWorkspaceId` (another brand on the same
   account), and a second subscription while the one on record is active.
6. **A resize the hub refuses after payment** never fails the webhook (no three days of Stripe retries,
   each one charging Jason's organization again). It is logged with the workspace, the subscription and
   the size; the screen shows "Being set up"; saving the same choice again retries it.
7. **Failed payments**: Stripe's retries (the account's settings). Status `pastDue`; the machine stays.
   When Stripe gives up, the subscription ends and the machine goes back to Small (if the hub refuses, it
   stays and is logged: see Risks).
8. **Test keys only**: a live key (`sk_live_`, `rk_live_`) is refused unless `UPGRADES_LIVE=on`. This is a
   safety interlock on Jason's live money, not a feature switch.

The Stripe client is four REST calls and a signature check in `lib/stripe.ts`, not the `stripe` package:
the service keeps its two dependencies, and the signature check follows Stripe's scheme (HMAC-SHA256 of
`t.body`, 5-minute tolerance) and is tested.

## AI credits

What a customer buys: a pack of credits, paid once on Stripe (Praesepe AI LLC), moved into their
workspace, never expiring (Rerun's own packs do not expire either). 100 credits are $1 of model spend at
the hub, which Rerun sells to Jason at cost.

How it reaches the workspace:

1. Jason keeps credit in his organization's **reserve**, bought in Rerun's console. There is no API to
   fill it (table above), so it is a manual step; he is billed by Rerun when he fills it, not when a
   customer buys.
2. The service shows a pack only when its Stripe price is set, is active, carries
   `metadata.crewCubedCredits`, and the reserve (`getCredit`) covers it. An empty reserve shows "No credit
   packs on sale right now" instead of selling credit it cannot deliver.
3. **Buy** opens a hosted Checkout in **payment** mode (one charge), tagged `crewCubedWorkspaceId`,
   `crewCubedKind: credits` and `crewCubedCredits`.
4. On `checkout.session.completed` (or `checkout.session.async_payment_succeeded`) with
   `payment_status: paid`, the service records the pack as **owed** (Upstash
   `upgrades:v1:credits-owed:{workspace}`) and calls `allocateCredit` with a `requestId` made from the
   Checkout session id, so a repeated webhook or retry never moves it twice.
5. If the hub refuses (the reserve ran out between sale and payment), the pack stays owed, the screen says
   "N credits you paid for are on the way", and every later look at the screen tries again. Jason fills
   the reserve; the credits then arrive on their own.

Code: `apps/crew-cubed-service/lib/credits.ts`. The owner key reaches `getCredit` and `allocateCredit` as
well as `resizeWorkspace` (`BILLING_OPERATIONS`), and nothing else.

## Where the screen lives

- **Phone**: Settings → **Upgrades** (`apps/mobile/src/app/settings/upgrades.tsx`,
  `src/components/settings/upgrades/UpgradesScreen.tsx`), a row under Notifications and Storage, shown when
  the app has a service address. Checkout and Billing open in the in-app browser; the screen reads again
  when it closes. Texts: `mobileUpgrades.screen.*` in `src/config/crew-cubed-messages.ts` (English in every
  pack until translated).
- **Desktop**: **Upgrades…** in the Window menu, opening a small window of the app's own
  (`rerun-shell://app/crew-upgrades.html`): the hub's pages cannot carry it (they are Rerun Cloud's), and
  Crew Cubed's other windows (Crew HQ, the Crew bar) work the same way. Its main process calls the service
  as the pins do, with the hub's session token from the main window's cookies; Checkout and Billing open
  in the default browser (only `checkout.stripe.com` and `billing.stripe.com` leave the app), and the window
  reads again when it comes back to the front. Files (`apps/desktop-app`): `src/main/crew-cubed/upgrades.ts`
  and `upgrades-model.ts`, `src/preload/crew-upgrades.ts`, `src/shared/crew-upgrades/`,
  `src/renderer/crew-upgrades.html` and `src/renderer/src/crew-upgrades/`; tests in
  `test/crew-cubed-upgrades.test.ts`. Its words are the phone's, in English until translated.

Both call the same endpoints, so both show the same thing.

## Endpoints

| Endpoint | Who | Answer |
|---|---|---|
| `GET /v1/upgrades` | any member | `UpgradesView`: `forSale`, `offer`, `paid`, `running`, `status` (`none`, `active`, `pastDue`, `settingUp` = paid but the machine is not at that size yet), `renewsAt`, `endsAtPeriodEnd`, `canChange`, `credits` (`left`, `packs`, `owed`) |
| `POST /v1/upgrades` `{ machineSize, proApps }` | admins | `{ url, view }`: `url` to open for a first purchase, null when charged on file |
| `POST /v1/upgrades/billing` | admins | `{ url }` of Stripe's customer portal |
| `POST /v1/upgrades/credits` `{ priceId }` | admins | `{ url }` of a one-time Checkout for that pack |
| `POST /v1/stripe/webhook` | Stripe | `{ received: true }`; 400 on a bad signature, 503 when not set up |

## Error codes the apps get

| Code | HTTP | When | The app says |
|---|---|---|---|
| `notAdmin` | 403 | a member tries a change | Only an admin of your workspace can do this |
| `notForSale` | 409 | a size with no price or no owner key; any Pro app place; a credit pack not on sale or more than the reserve holds; Billing with no purchase yet | That upgrade is not on sale yet |
| `paymentDeclined` | 402 | the card declined or needs a check | Your card was declined or needs a check. Update it under Billing and try again |
| `machineTooFull` | 409 | a smaller machine would not hold the data | Free some space first, then try again |
| `upgradeInProgress` | 409 | a change is already on its way | Try again in a minute |
| `paymentUnavailable` | 503 | Stripe not set up or not reachable, or a live key without `UPGRADES_LIVE` | Upgrades are not open yet / try again |
| `storeUnavailable` | 503 | Upstash not reachable, or the record unreadable | Try again in a moment |
| `badInput`, `unauthenticated`, `servicePaused`, `hubUnavailable` | as for every endpoint | | their message |

Older app builds do not know the new codes; every error carries its message, which they show.

## Stripe setup (Jason, test mode first, then live)

1. One product, "Crew Cubed machine", two **monthly, per-unit, USD** prices: Medium and Large (question 2).
   No Pro app prices in v1. For credits: one product, "Crew Cubed AI credits", one **one-time** USD price
   per pack, each with metadata `crewCubedCredits` = its credits (question 12).
2. Statement descriptor and public business name: Praesepe AI / Crew Cubed, never Rerun.
3. A **restricted key** with: Checkout Sessions write, Subscriptions write, Prices read, Customer portal
   write. Nothing else.
4. **Customer portal**: invoices and payment methods on; **subscription updates and plan switching off**
   (they would skip the admin check and the shrink-first check); cancel off (back to Small is done on our
   screen) or, if on, "at period end".
5. Webhook endpoint `https://service.crewcubed.com/v1/stripe/webhook` with: `checkout.session.completed`,
   `checkout.session.async_payment_succeeded`, `customer.subscription.created`, `.updated`, `.deleted`.
6. Smart Retries and "cancel the subscription when all retries fail" in the dunning settings
   (`pastDue` relies on it).
7. Tax: Stripe Tax off in v1 (question 7).

## Settings (Vercel, set by Jason)

`ORG_KEY_BILLING` (owner key, reaches `resizeWorkspace` only, `BILLING_OPERATIONS` in `lib/hub.ts`),
`STRIPE_UPGRADES_KEY`, `STRIPE_UPGRADES_WEBHOOK_SECRET`, `UPGRADE_PRICE_MEDIUM`, `UPGRADE_PRICE_LARGE`,
`UPGRADE_CREDIT_PRICES` (comma-separated price ids of the credit packs), `UPGRADES_RETURN_URL` (default `https://crewcubed.com/`; its own query string is kept), `UPGRADES_LIVE`.
The webhook also needs `HUB_ORIGIN`, `ORG_KEY_APP` and `KV_REST_API_*`.

## Rollout and rollback

1. Test keys and test prices on a preview deploy; Stripe CLI `stripe trigger` / replay of the four events
   against it; a test card through Checkout, an upgrade, a decline (`4000 0000 0000 0341`), back to
   Small, a cancel.
2. A real resize of a test workspace (costs Jason at Rerun: his GO).
3. Live prices, live restricted key, webhook on production, `UPGRADES_LIVE=on`: his GO.
4. Rollback: unset `STRIPE_UPGRADES_KEY` (the screen says "Upgrades are not open yet"; nothing changes for
   paying customers), or promote the previous deploy. `SERVICE_PAUSED` does not stop webhooks: a paid
   change must still reach the machine.
5. Never delete or archive a price id that has subscribers: the service would read their subscription as
   Small and shrink a paid machine.

## Risks

| Risk | Mitigation |
|---|---|
| Rerun charges Jason before our customer has paid | Bigger sizes are resized only after Stripe confirms payment |
| Paid, but the hub refuses the resize | Logged; "Being set up"; saving again retries; Jason refunds by hand from Stripe (question 9) |
| A cancelled workspace the hub will not shrink keeps costing Jason | Logged; Jason frees space or keeps it (question 9) |
| Rerun's console changes a size without our subscription | The view shows the running size beside the paid one; no automatic correction |
| A missed webhook | The next event, change or Checkout completion rereads Stripe; drift accepted for v1 |
| The owner key leaks | Used only by `resizeWorkspace`; stored only in Vercel; rotate in Rerun's console, then Vercel |
| App stores refuse a link to an outside payment | The phone build is not published until question 8 is answered |

## Alternatives considered

- **Our own card form in the apps**: a billing system of our own and app-store risk. Rejected.
- **Sell by hand** (a Stripe invoice, Jason resizes): no code, does not scale. Kept as the fallback.
- **Pro app places fulfilled by hand** from a list the service keeps: built, then removed after review:
  paid items with no automatic delivery and no promised turnaround (question 5).
- **Rerun bills the end customers**: may show Rerun's name; out of our hands.
- **Authorise, capture after the hub confirms**: needs a 7-day hold and still no Pro app write path.

## Questions for Jason

| # | Question | Default until he answers |
|---|---|---|
| 1 | Is "Rerun Lifetime" billed through Stripe at Rerun, or not at all? (his cost per upgrade) | Check in the console **before** question 2 |
| 2 | Our monthly price for Medium and Large | **None set.** Nothing is for sale until he creates the prices. Rerun's cost: +$20 and +$70 |
| 3 | Proration when a customer upgrades mid-month | Charge the prorated difference at once, as Rerun charges him |
| 4 | Refunds on a smaller size or back to Small | No refund; smaller is cheaper from the next invoice; back to Small at period end |
| 5 | Sell Pro app places (WhatsApp, LinkedIn **and Slack** Pro) before Rerun has an API for them? | **No.** Ask Rerun (through Zoe) for get/set Pro app operations, one for all three; then a v2 sells them at his prices |
| 6 | Failed payment | Stripe retries; the machine stays while it does; back to Small when it gives up |
| 7 | Sales tax | Off in v1 |
| 8 | Buying on the phone (Apple 3.1.1, Google Play payments) | Link out to Stripe's page; the phone build waits on his answer (US App Store link-outs, other regions unknown) |
| 9 | Paid but the hub refuses a resize, or will not shrink after a cancel | Logged; he decides per case (refund, or free space) |
| 10 | Owner key | A separate key, `ORG_KEY_BILLING`, made by him |
| 11 | Yearly prices | Monthly only |
| 12 | Credit packs and our prices | **None set.** Suggested sizes: 1,000, 5,000 and 20,000 credits. Rerun's cost is at cost: $10, $50, $200. Our price is his call |
| 13 | Rerun's price per credit to us | $1 = 100 credits, at cost (`CREDITS_PER_USD`, `CREDIT_PACK_PRICE_CENTS` in `billing.ts`); confirm on his Rerun invoice, and whether "Rerun Lifetime" includes any |
| 14 | How much to keep in the reserve, and who refills it | He fills it by hand in Rerun's console (no API); default: start at $100 and refill when the screen hides packs. Packs above the reserve are not sold |
| 15 | Refunds on credits | No refund once moved into the workspace; refund through Stripe by hand if a pack stays owed and he cannot fill the reserve |
| 16 | Do the hub's own "buy credit" buttons stay visible to customers? | Not checked here; they would sell Rerun's credit, not ours |

## Tests

`apps/crew-cubed-service/lib/upgrades.test.ts` (fake hub, fake Stripe, fake Upstash): signature check and
form encoding; offer from Stripe prices, no owner key, an unknown price id, the live-key guard; `notAdmin`;
Pro app places refused; one Checkout per workspace; bigger charged then resized; decline then retry with a
new key; smaller resized first with no proration; back to Small as a cancel at period end and undone; the
lock; webhook while paused; cancel brings back Small, a refused shrink still answers 200; a second
subscription ignored; another brand ignored; credit packs listed only within the reserve, one-time Checkout
for admins only, paid credits moved once however often Stripe says so, owed credits moved on the next look.
Phone: `UpgradesScreen.test.tsx`. Desktop: the window's
model test.

## Not in v1

Selling Pro app places, machine-use charts, storage packs, yearly prices, our own card form, in-app
purchase, a drift alarm.
