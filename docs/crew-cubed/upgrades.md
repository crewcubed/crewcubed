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
- **Billing** opens Stripe's customer portal: card, invoices. On the phone it is also a row of Preferences, for admins
  (Jason, 2026-12-27): the plan's customer, else Stripe's sign-in by email, as Settings → Billing on the desktop. Plan changes are made on our screen only.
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
the hub changes sizes without charging anything. Jason's "Rerun Lifetime" plan is **not** that case: it is
charged for bigger machines (Jason, 2026-12-15, question 1).

## How it works

```
phone / desktop ── /v1/upgrades ──▶ service ──▶ Stripe (Praesepe AI LLC)
                                      │  ▲            │
                                      │  └─ webhook ◀─┘  signed, raw body
                                      ▼
                   hub: getWorkspace (app key), resizeWorkspace (owner key)
                   Upstash: upgrades:v1:{ws}, upgrades:v1:checkout:{ws}, upgrades:v1:lock:{ws},
                            upgrades:v1:pay:{id}, upgrades:v1:problems, upgrades:v1:credits-due:{ws}
```

A live Stripe key reads and writes those keys under `upgrades:live:v1:` instead (`forStripeMode`,
`lib/kv.ts`), except pay links: Preview and Production share one store, and on 2026-12-17 a customer saved
by a test-mode run made the first live checkout fail ("No such customer").

1. **One record of truth**: the workspace's Stripe subscription, tagged `crewCubedWorkspaceId`. The service
   keeps a copy in Upstash (customer, subscription, status, paid size, renewal date, "ends at period
   end") and drives the machine toward it. A record it cannot read is an error, never "no upgrades"
   (that would open a second Checkout).
2. **Prices live on Stripe only**: the service reads the two price ids of its settings. A size with no
   price id, an unknown or inactive price, or no owner key is shown "Not on sale yet" and refused with
   `notForSale`. An unknown price id never takes the screen down.
3. **First purchase**: the apps open **Crew Cubed's own pay page** (`/v1/pay/<id>` on the service, kept
   30 minutes) in the browser, never a payment inside the app (Jason, 2026-12-15). It says what is bought
   and leads to Stripe's hosted Checkout. The service opens that Checkout (a monthly subscription, one line) and
   keeps its address 30 minutes: a second tap, the other device or another admin gets the same page (the
   pay page names what that page charges), so a workspace never pays twice. Nothing changes until Stripe tells the service it was paid.
4. **Later changes** (subscription active), one at a time per workspace (a 60-second lock; a second
   change meanwhile gets `upgradeInProgress`):
   - **Bigger**: Stripe charges the prorated difference to the card on file at once. If the card
     declines or needs a check, the subscription stays as it was (`paymentDeclined`). Then the machine
     grows.
   - **Smaller** (Large → Medium): the price changes from the next invoice, no refund, and the machine
     **keeps its size until the period ends** (Jason, 2026-12-15). The record holds the bigger size until
     the renewal date; the screen says "Changes to Medium on <date>". At the renewal (`invoice.paid`,
     `customer.subscription.updated`, or the next look at the screen) the machine is made smaller. If the
     hub refuses then (`machineDataTooBig`), it is a refusal after payment (step 6).
   - **Back to Small**: Stripe keeps no subscription without items, so this cancels at the end of the
     period. The machine stays as paid until then; the screen says "Back to Small on <date>". Choosing a
     size again before that date undoes the cancel.
   - Every attempt sends Stripe a new idempotency key, and the workspace is always driven from a fresh
     read of the subscription, never from Stripe's answer to the update.
5. **Webhook** `POST /v1/stripe/webhook`: checked on the raw body with `STRIPE_UPGRADES_WEBHOOK_SECRET`,
   before the hub session check and before the pause switch. Events: `checkout.session.completed`,
   `checkout.session.async_payment_succeeded`, `invoice.paid`, `customer.subscription.created`,
   `customer.subscription.updated`, `customer.subscription.deleted`, and `charge.refunded` (credit refunds,
   below). Each
   is only a signal: the service rereads the subscription and applies it, so a repeat or an out-of-order
   event does no harm. Ignored: a subscription without `crewCubedWorkspaceId` (another brand on the same
   account), and a second subscription while the one on record is active.
6. **A resize or credit move the hub refuses after payment** never fails the webhook (no three days of
   Stripe retries, each one charging Jason's organization again). It is kept as a problem in Upstash
   (`upgrades:v1:problems`) and the screen shows "Being set up" or "on the way". The sweep
   (`POST /v1/upgrades/sweep`, below) tries it again; **after a day** Jason is told once, through Chief:
   the service finds our Chief Crew Member in his own workspace (`UPGRADES_ALERT_WORKSPACE`, by
   `listCoworkers` and `chiefIdOf`) and asks him, through the hub's `send_message` tool with that Crew
   Member's id, to send him a phone notification with the workspace and what is missing. He fixes it in Rerun's
   console or refunds it in Stripe (Jason, 2026-12-15).
7. **Failed payments** (Jason, 2026-12-15): Stripe's retries (the account's settings). Status `pastDue`; the machine stays.
   When Stripe gives up, the subscription ends and the machine goes back to Small (if the hub refuses, it
   stays and is logged: see Risks).
8. **The Crew Cubed plan ends** (Jason, 2026-12-22: "end both"). The plan is a subscription of its own, sold by one
   Stripe payment link, so cancelling it used to leave the machine billing. `followPlan` (`lib/upgrades.ts`) now
   reads every `customer.subscription.*` event that has no `crewCubedWorkspaceId`:
   - **Which workspace:** Stripe names the subscription's Checkout; if its payment link is the plan's
     (`PLAN_PAYMENT_LINK`, default in `lib/router.ts`), the workspace is the one whose `externalId` is that Checkout
     id. HQ Chief must set it when he makes a paid workspace (his `signup-duty` skill, step 4). Another brand's
     subscription stops at the payment link.
   - **Plan set to end:** the machine is set to end with its own paid month, if that month ends on or after the
     plan does. A machine month that runs out sooner renews once more, and the plan's end then stops it. So no
     machine month starts after the plan has ended; nothing is refunded or cut short.
   - **Plan kept after all:** the machine renews again, unless an admin had chosen Small (`endsWithPlan`).
   - **While the plan is cancelled**, no bigger machine is sold and none is switched back on (`notForSale`, "Keep
     your plan first"): after the plan's last event nothing would ever stop it again.
   - **No workspace found for a cancelled plan:** Jason is told once through Chief; until that works, the webhook
     answers an error and Stripe sends the event again.
   - **The workspaces** close when the plan ends, with `PLAN_END_CLOSES=on` (`designs/plan-end.md`). Both workspaces of a plan
     are followed, each with its own machine.
   - Not covered: a plan sold
     any other way than by that payment link; and a customer who leaves and pays again, whose workspace must get the
     new Checkout id as its `externalId` (Chief stops at the existing workspace and asks Jason).
9. **Test keys only**: a live key (`sk_live_`, `rk_live_`) is refused unless `UPGRADES_LIVE=on`. This is a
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
   `metadata.crewCubedCredits`, and the owner key is set. Packs are **always on sale**, whatever the reserve
   holds (Jason, 2026-12-17): a pack the reserve cannot cover yet is still sold and delivered once Jason adds
   credit. He keeps a buffer of `RESERVE_BUFFER_CREDITS` = 20,000 credits ($200) so that almost never happens.
3. **Buy** opens a hosted Checkout in **payment** mode (one charge), tagged `crewCubedWorkspaceId`,
   `crewCubedKind: credits` and `crewCubedCredits`.
4. On `checkout.session.completed` (or `checkout.session.async_payment_succeeded`) with
   `payment_status: paid`, the service records the pack as **owed** (Upstash
   `upgrades:v1:credits-due:{workspace}`) and calls `allocateCredit` with a `requestId` made from the
   Checkout session id, so a repeated webhook or retry never moves it twice.
5. If the hub refuses (the reserve is too low), the pack stays owed, the screen says "N credits
   are on the way", and Jason is told **at once** through Chief to add credit. If Chief cannot pass it on (for
   example `UPGRADES_ALERT_WORKSPACE` names a workspace with no Chief Crew Member), every sweep tries that alert
   again until it goes through. The log line `credits: not moved yet` carries the hub's status and reason. The sweep (every 15 minutes)
   and every later look at the screen try again, so the credits arrive on their own once he has.
6. **Refund** (Jason, 2026-12-17). Customers cannot refund anything themselves; Jason may refund a credit pack
   in Stripe, in full or in part. On `charge.refunded` for a charge tagged `crewCubedKind: credits`, the service
   takes the same share of the pack back to the reserve with `takeBackCredit` (refund $7.50 of $15 → 500 of
   1,000 credits), at most what the workspace has not spent. Upstash `upgrades:v1:credits-back:{charge}` keeps
   what was taken back, and the hub's `requestId` comes from the charge and the share, so a repeated event or a
   second partial refund never takes back twice. If less came back than was refunded, Chief tells Jason how
   many had already been used. A failed take-back answers an error, so Stripe sends the event again. A refund
   of a pack that was still owed (never moved) takes nothing back; its owed entry stays until the sweep moves it.

Code: `apps/crew-cubed-service/lib/credits.ts`. The owner key reaches `getCredit`, `allocateCredit` and `takeBackCredit` as
well as `resizeWorkspace` (`BILLING_OPERATIONS`), and nothing else.

## Credits in the plan

Every Crew Cubed plan includes AI credits each month (Jason, 2026-12-27: 500), given when the plan is bought and at every
renewal. `PLAN_MONTHLY_CREDITS` is how many; unset or 0 gives none, which is how it stays off until launch.

- **When.** On `invoice.paid` for a subscription that began at the plan's payment link, for its first month (`billing_reason:
  subscription_create`) and each renewal (`subscription_cycle`). A change of the plan or a hand-made invoice brings none.
- **Which workspace.** The one whose `externalId` is the plan's Checkout id. At the first payment Chief has not made it yet, so
  the month waits (Upstash hash `upgrades:v1:plan-credits:waiting`). The sign-up
  (`designs/sign-up.md`) gives it the moment the workspace is ready; the 15-minute sweep is the safety net. After a day without a workspace
  Jason hears of it once. A renewal finds it at once.
- **Once only.** The month is named `plan:<invoice id>`, and the hub's `requestId` is made from that name (`requestIdOf`). The hub
  keeps each `requestId` for good, so an event sent twice moves nothing twice. Only the service gives these credits: the sign-up must never
  create a workspace with `credits`, or the first month would come twice. When the hub's own top-up fails
  (`organizationCreditFailed`) that id is spent, but the credit may have arrived: nothing asks under a new id, Jason is told once to look
  at the balance, and the entry in `upgrades:v1:credits-due:{ws}` is removed by hand afterwards.
- **Whatever was paid.** An invoice of $0 (a 100% code) brings the month too.
- **From the reserve**, like the packs: 500 credits cost $5. When the reserve is short the month is owed, Jason is told at once, and
  the sweep moves it later. The reserve alert also runs when only plan credits are on.
- **Unused credits stay.** The hub's credit never expires, and nothing takes a month back: not a renewal, not a cancel, not a refund of the plan.

Code: `apps/crew-cubed-service/lib/plan-credits.ts`.

## Where the screen lives

- **Phone**: Settings → **Upgrades** (the Home button of 2026-12-16 was dropped on 2026-12-17, Jason: the
  bold row in Preferences is enough; `apps/mobile/src/app/settings/upgrades.tsx`,
  `src/components/settings/upgrades/UpgradesScreen.tsx`), a row under Notifications and Storage, shown when
  the app has a service address. Paying opens Crew Cubed's pay page in the
  phone's own browser (no Stripe and no Apple or Google in-app purchase inside the app). Billing
  opens Stripe's portal in the system's browser sheet over the app (`src/lib/crew-cubed-billing.ts`, Jason, 2026-12-27:
  "open in our own app rather than open the browser"). The screen reads
  again when the app comes back to the front. The chat's "Add credits" button (a coworker short of credit
  for paid data, `SpendWidget.tsx`) opens this screen instead of the hub's page. Texts: `mobileUpgrades.screen.*` in `src/config/crew-cubed-messages.ts` (English in every
  pack until translated).
- **Desktop**: an **Upgrades** row in the sidebar, right under Templates (Jason, 2026-12-16: not in the
  Window menu; `upgrades-nav-script.ts`, part of the hosted page script, calls
  `window.crewCubedPage.openUpgrades`). It opens a small window of the app's own
  (`rerun-shell://app/crew-upgrades.html`) centred over the workspace: the hub's pages cannot carry it (they
  are Rerun Cloud's), and Crew Cubed's other windows (Crew HQ, the Crew bar) work the same way. Its main
  process calls the service as the pins do, with the hub's session token from the main window's cookies.
  Checkout and Billing open in a **payment window inside the app** (Jason, 2026-12-16: "pop this up over
  the workspace … a smoother process"), in a session of its own kept in memory (never the hub's cookies).
  It loads the pay page with `?go=1`, which the service answers with a 303 straight to Stripe's checkout, so
  the desktop shows no extra step. Stripe's pages (`*.stripe.com`, 3-D Secure included) stay in it; when
  Stripe sends the person back to the return address, the window closes itself and Upgrades reads again.
  Links Stripe opens in a new window (terms, privacy) go to the browser.
  Every window that opens over the app is `fullscreenable: false`: over a full-screen app, macOS would give
  it the whole screen and leave the app without its window buttons once it closed (Jason, 2026-12-30). Files (`apps/desktop-app`):
  `src/main/crew-cubed/upgrades.ts`, `upgrades-model.ts` and `upgrades-nav-script.ts`,
  `src/preload/crew-upgrades.ts`, `src/shared/crew-upgrades/`, `src/renderer/crew-upgrades.html` and
  `src/renderer/src/crew-upgrades/`; tests in `test/crew-cubed-upgrades.test.ts`. Its words are the
  phone's, in English until translated. The phone still pays in its own browser (decision 8).

Both call the same endpoints, so both show the same thing.

## Endpoints

| Endpoint | Who | Answer |
|---|---|---|
| `GET /v1/upgrades` | any member | `UpgradesView`: `forSale`, `offer`, `paid`, `running`, `status` (`none`, `active`, `pastDue`, `settingUp` = paid but the machine is not at that size yet), `renewsAt`, `endsAtPeriodEnd`, `canChange`, `credits` (`left`, `packs`, `owed`) |
| `POST /v1/upgrades` `{ machineSize, proApps }` | admins | `{ url, view }`: `url` to open for a first purchase, null when charged on file |
| `POST /v1/upgrades/billing` | admins | `{ url }` of Stripe's customer portal; with `plan: true`, the plan's customer first |
| `POST /v1/upgrades/credits` `{ priceId }` | admins | `{ url }` of a one-time Checkout for that pack |
| `GET /v1/pay/<id>` | anyone with the link | Crew Cubed's pay page (HTML): what is bought, a button to Stripe's Checkout; "expired" after 30 minutes |
| `GET /v1/pay` | anyone | a page saying where upgrades live in the apps, for the hub's payment link (below) |
| `POST /v1/upgrades/sweep` | a scheduler, `Authorization: Bearer <CRON_SECRET>` | `{ problems }`: retries refused resizes and credit moves, tells Jason after a day, and tells him once a day when the reserve is below the 20,000-credit buffer (an alert Chief could not pass on is tried again at the next sweep, not a day later) |
| `POST /v1/stripe/webhook` | Stripe | `{ received: true }`; 400 on a bad signature, 503 when not set up |

## Error codes the apps get

| Code | HTTP | When | The app says |
|---|---|---|---|
| `notAdmin` | 403 | a member tries a change | Only an admin of your workspace can do this |
| `notForSale` | 409 | a size with no price or no owner key; any Pro app place; a credit pack not on sale; Billing with no purchase yet | That upgrade is not on sale yet |
| `paymentDeclined` | 402 | the card declined or needs a check | Your card was declined or needs a check. Update it under Billing and try again |
| `machineTooFull` | 409 | a smaller machine would not hold the data | Free some space first, then try again |
| `upgradeInProgress` | 409 | a change is already on its way | Try again in a minute |
| `paymentUnavailable` | 503 | Stripe not set up or not reachable, or a live key without `UPGRADES_LIVE` | Upgrades are not open yet / try again |
| `storeUnavailable` | 503 | Upstash not reachable, or the record unreadable | Try again in a moment |
| `badInput`, `unauthenticated`, `servicePaused`, `hubUnavailable` | as for every endpoint | | their message |

Older app builds do not know the new codes; every error carries its message, which they show.

## Stripe setup (Jason, test mode first, then live)

1. One product, "Crew Cubed machine", two **monthly, per-unit, USD** prices: Medium **$29** and Large
   **$89** (Jason, 2026-12-15; Large lowered from $99 on 2026-12-17, new price `price_1UnaJXCg2wR2dUUtfpO8xQvB`,
   the $99 one archived with no subscription on it).
   No Pro app prices in v1. For credits: one product, "Crew Cubed AI credits", one **one-time** USD price
   per pack, each with metadata `crewCubedCredits` = its credits: 500 credits **$10**, 1,000 **$20**,
   2,000 **$40**, 3,000 **$60**, 5,000 **$100**, 10,000 **$200**: twice Rerun's cost, $1 = 50 credits
   (Jason, 2026-12-17, replacing 1,000 $15, 5,000 $65 and 20,000 $240 of 2026-12-15, now archived).
   Doubled so a store's fee (15%, or even 30%) never makes a pack lose money.
2. Statement descriptor and public business name: Praesepe AI / Crew Cubed, never Rerun.
3. A **restricted key** with: Checkout Sessions write (its read finds the plan's Checkout), Subscriptions write, Prices read, Customer portal
   write. Nothing else.
4. **Customer portal**: invoices and payment methods on; **subscription updates and plan switching off**
   (they would skip the admin check and the shrink-first check); cancel off (back to Small is done on our
   screen) or, if on, "at period end".
5. Webhook endpoint `https://service.crewcubed.com/v1/stripe/webhook` with: `checkout.session.completed`,
   `checkout.session.async_payment_succeeded`, `invoice.paid` (its subscription is read from `parent.subscription_details` since API 2025-03-31), `customer.subscription.created`, `.updated`,
   `.deleted`.
6. Smart Retries and "cancel the subscription when all retries fail" in the dunning settings
   (`pastDue` relies on it).
7. Tax: Stripe Tax off (Jason, 2026-12-15).

The balance (`credits.left`, the workspace's unspent credit) is a card at the top of Upgrades on the phone and
the desktop: "AI credits left", the number, and "Credits you buy never expire." (or the credits still on the
way). The desktop window says "Loading your upgrades…" until the service answers.

The same number shows in **AI Providers**, under the Crew Cubed row, while the workspace runs on our included AI
credits (Jason, 2026-12-18): "N AI credits left". On the phone, `CrewCubedCreditsLeft.tsx` (the hook) and
`CrewCubedCreditsLeftLine.tsx` (the line) under the Included row of `ProvidersList.tsx`. On the desktop, the hub's
AI providers panel is Rerun's hosted page: `drawCreditsLine()` in `upgrades-nav-script.ts` adds the line under
the Crew Cubed row at the foot of the panel's menu, from `window.crewCubedPage.creditsLeft()`, asked of the
service at most once a minute.

## Settings (Vercel, set by Jason)

`ORG_KEY_BILLING` (owner key, reaches only `BILLING_OPERATIONS` in `lib/hub.ts`: resize, the credit calls, and
`listCoworkers` with `runWorkspaceTool` to reach Chief),
`STRIPE_UPGRADES_KEY`, `STRIPE_UPGRADES_WEBHOOK_SECRET`, `UPGRADE_PRICE_MEDIUM`, `UPGRADE_PRICE_LARGE`,
`UPGRADE_CREDIT_PRICES` (comma-separated price ids of the credit packs), `UPGRADES_ALERT_WORKSPACE` (Jason's
own workspace, where Chief tells him of a paid upgrade the hub refused), `CRON_SECRET` (what a scheduler
sends to the sweep), `SERVICE_ORIGIN` (default `https://service.crewcubed.com`, where the pay page lives),
`UPGRADES_RETURN_URL` (default `<SERVICE_ORIGIN>/v1/returned`, the service's own "Payment done" / "No payment made" page, with a Back to Crew Cubed button (`crewcubed://settings/upgrades`) on a phone; Jason, 2026-12-16; a URL set here keeps its own query string), `UPGRADES_LIVE`.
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
| Paid, but the hub refuses the resize or credit move | Retried by the sweep; after a day Jason is told through Chief and fixes or refunds (question 9) |
| A cancelled or smaller workspace the hub will not shrink keeps costing Jason | Same: retried, then told after a day; Jason frees space or keeps it |
| The sweep's schedule is not on | Nothing is retried; the screen still says "Being set up". It is Vercel Cron, every 15 minutes (`apps/crew-cubed-service/vercel.json`, GET with `CRON_SECRET`), on from the deploy that carries it |
| Chief cannot be reached | The alert is logged (`UPGRADES NEEDS JASON`) and tried again by the next sweep |
| Rerun's console changes a size without our subscription | The view shows the running size beside the paid one; no automatic correction |
| A missed webhook | The next event, change or Checkout completion rereads Stripe; drift accepted for v1 |
| The owner key leaks | Used only by `resizeWorkspace`; stored only in Vercel; rotate in Rerun's console, then Vercel |
| App stores refuse a link to an outside payment | Jason chose link-out (question 8); US App Store link-outs are allowed, other regions unknown. Publishing waits on his go |

## Alternatives considered

- **Our own card form in the apps**: a billing system of our own and app-store risk. Rejected.
- **Sell by hand** (a Stripe invoice, Jason resizes): no code, does not scale. Kept as the fallback.
- **Pro app places fulfilled by hand** from a list the service keeps: built, then removed after review:
  paid items with no automatic delivery and no promised turnaround (question 5).
- **Rerun bills the end customers**: may show Rerun's name; out of our hands.
- **Authorise, capture after the hub confirms**: needs a 7-day hold and still no Pro app write path.

## Decisions (Jason, 2026-12-15)

| # | Question | Decision |
|---|---|---|
| 1 | Is his "Rerun Lifetime" plan charged for bigger machines? | **Yes:** +$20 a month for each Medium, +$70 for each Large, charged by Rerun at once and prorated |
| 2 | Our monthly price for Medium and Large | **Medium $29/month, Large $89/month** (Large was $99 until 2026-12-17). Rerun charges him +$20 and +$70 a month, so he keeps $9 and $19 a month before Stripe's fees |
| 3 | Proration when a customer upgrades mid-month | Charge the prorated difference **at once** |
| 4 | Smaller size or back to Small | **No refund.** The machine stays as it is until the period ends, then gets smaller |
| 6 | Failed payment | Stripe retries; when it gives up, **back to Small** |
| 7 | Sales tax | **Off** (no Stripe Tax) |
| 8 | Buying on the phone | **Link out** to Crew Cubed's own web page in the browser. No Stripe inside the app, no Apple or Google in-app purchase |
| 9 | Paid, but the hub refuses the resize or the credit move | **Retry for a day, then alert Jason** (phone notification through Chief); he decides fix or refund |
| 11 | Yearly prices | **Monthly only** |
| 12 | Credit packs and our prices | **500 credits $10, 1,000 $20, 2,000 $40, 3,000 $60, 5,000 $100, 10,000 $200** (2026-12-17; were 1,000 $15, 5,000 $65, 20,000 $240). Rerun's cost: half |
| 14 | The reserve | **Start with $100**; add an automatic top-up once live. Finding: Rerun has none for the organization's reserve, and no route the service may call to buy reserve credit (below) |
| 16 | The hub's own "buy credit" buttons | Replace them with ours (below) |
| 5 | Pro app places (WhatsApp, LinkedIn, Slack Pro) | Recommendation below: **not automated yet**; Jason sets places by hand after a paid order, until Rerun adds an organization operation |

### Still open (Jason's own steps)

| # | What | Default meanwhile |
|---|---|---|
| 10 | Make the owner key `ORG_KEY_BILLING` in Rerun's console and put it in Vercel | Machines and credits stay "Not on sale yet" |
| 13 | Confirm Rerun's credit price on his invoice ($1 = 100 credits) | As in `billing.ts` |
| 15 | Refunds on credits | No refund for customers to ask in the app. Jason refunds by hand in Stripe when he chooses; the unspent share comes back to the reserve on its own (`charge.refunded`, 2026-12-17) |
| — | Create the Stripe prices and the webhook (Stripe setup above), test mode first | Nothing for sale |
| — | Set `UPGRADES_ALERT_WORKSPACE` (his own workspace id) and `CRON_SECRET`, and deploy the service with its cron (every 15 minutes) | No retries and no alerts: refused upgrades stay "Being set up" |
| — | Set the organization brand's **Payment page** (`billingUrl`) to `https://service.crewcubed.com/v1/pay` | The hub's Billing and "Pay" buttons in a managed workspace point wherever they point now |

### The hub's own payment buttons (question 16)

Checked in the hub's code: a customer in a **managed** workspace (every Crew Cubed workspace) is never offered Rerun's
credit. Where they would be:

- Out of credit (`BudgetExhaustedNotice` → `ManagedNotice`): "Ask <organization>" with a button that emails the
  organization's support address. Nothing to replace; the support address is the brand's.
- **Settings → Billing** and the machine overlay's **Pay** button open the organization brand's **Payment page**
  (`billingUrl`, set in Rerun's console or `updateOrganizationBrand`). Setting it to `/v1/pay` sends both to a
  Crew Cubed page that says where Upgrades are. That is Jason's change to production settings, not done here.
  On the desktop the brand's link never leaves the app (Jason, 2026-12-23): `openBillingLink` (`upgrades.ts`) opens
  the payment window on the customer portal of the workspace's plan (`POST /v1/upgrades/billing` with `plan: true`:
  the Checkout in the workspace's `externalId`, then the upgrades' customer), or on Stripe's sign-in by email when
  neither is known. It answers only Crew Cubed's own billing links (`isBillingLink`); a new one is added there.
- The phone's chat "Add credits" button (a coworker short of credit for paid data) opened the hub's web page. It
  now opens Settings → Upgrades (`apps/mobile/src/components/chat/hitl/SpendWidget.tsx`, marked).

### Filling the reserve (question 14)

Checked in the hub's code: the organization's reserve is bought only with `buyOrganizationCreditAction`, a
Stripe Checkout at Rerun that a person pays in the console ($20 to $10,000). There is **no automatic recharge**
for the reserve (the workspace "top-up" budget is a different thing), and **no organization API operation** to
buy reserve credit. So the service cannot top it up. What it does instead: packs stay on sale, a pack that cannot move is owed and
told to Jason at once, and the sweep tells him at most once a day when the reserve is below the 20,000-credit
buffer. An automatic top-up needs Rerun to add one; ask through Zoe.

### Pro app places (question 5)

Jason asked whether a paid order could buy the places itself, through a connection or through Chief. Checked in
the hub's code:

- **The console action** `saveWorkspaceProAppsAction(workspaceId, slots, requestId)` requires an **organization
  owner's signed-in session** (`requireActiveOrganization('owner')`). The connectors' option (b) calls a server
  action with the *customer's* session, which is not an owner of Jason's organization, so the same trick does not
  reach it. The service would have to hold Jason's own login session to call it: that is handling his password
  or token, which the team rules forbid, and a session expires.
- **What it charges:** when the organization has a Rerun subscription, it charges **Jason's** organization at
  once, prorated, **$9 a month per WhatsApp Pro place, $9 per LinkedIn Pro place, $3 per Slack Pro place**
  (`organization-pro-apps.service.ts`, `setOrganizationItems(..., { charge: true })`). With no subscription (maybe
  his Lifetime plan) it writes the places without charging. It refuses fewer places than accounts already
  connected (`proAppsBelowAccounts`).
- **Chief** acts inside the customer's workspace with that workspace's rights. It has no organization owner
  rights, so it cannot set places either; the organization API has no Pro app operation for it to call.

**Recommendation:** do not automate it now. Until Rerun adds a `setWorkspaceProApps` organization operation (ask
through Zoe; the service would call it with the owner key, as it calls `resizeWorkspace`), keep Pro apps "Not on
sale yet". If Jason wants to sell them sooner, the safe form is semi-manual: the paid Stripe event tells Jason
through Chief, he sets the places in Rerun's console, and the screen says "on its way". That needs his yes on a
promised turnaround, so it is not built here.

## Tests

`apps/crew-cubed-service/lib/upgrades.test.ts` (fake hub, fake Stripe, fake Upstash): signature check and
form encoding; offer from Stripe prices, no owner key, an unknown price id, the live-key guard; `notAdmin`;
Pro app places refused; one Checkout per workspace; bigger charged then resized; decline then retry with a
new key; smaller cheaper from the next invoice, the machine kept until the period ends then made smaller; back to Small as a cancel at period end and undone; the
lock; the plan's end stopping the machine, undone when the plan is kept; webhook while paused; cancel brings back Small, a refused shrink still answers 200; a second
subscription ignored; another brand ignored; credit packs always listed (an empty reserve too), one-time Checkout
for admins only, paid credits moved once however often Stripe says so, owed credits moved on the next look; the pay page (what it charges, expired links, no framing); the sweep
(scheduler secret, retries, credits that cannot move told at once and again after a day, a reserve under the buffer told once a day, and tried again at the next sweep when Chief could not pass it on).
Phone: `UpgradesScreen.test.tsx` (pays in the phone's browser, notice for a smaller size). Desktop: the
window's model test (only the pay page and Stripe's pages open in the payment window, the pay page with
`?go=1`; leaving Stripe closes it; windows centred over the workspace).

## Not in v1

Selling Pro app places, machine-use charts, storage packs, yearly prices, our own card form, in-app
purchase, a drift alarm.
