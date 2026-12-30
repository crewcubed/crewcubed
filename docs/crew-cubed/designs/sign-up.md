# [CREW-CUBED] Sign-up made by the service

Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.

Status: built 2026-12-27, switched off (`SIGN_UPS`). Jason, 2026-12-27: 15 minutes is too long at sign-up, no check every minute
where a webhook can do it, and "Yes, build it" to moving the sign-up out of the AI agents.

## The problem

A paid Checkout wakes Wes (an AI agent), who asks Stripe and messages the HQ Chief (an AI agent), who makes the workspace, installs
Chief, invites the customer and sends the email. Each hand-over takes time and AI credit, and can go differently every time.

## How it works

```
Stripe checkout.session.completed (signed) ─▶ read again from Stripe ─▶ row saved ─▶ createWorkspace with Crew HQ + Chief
hub workspace.ready (signed) ─▶ Chief there? ─▶ credits ─▶ his tools and guide ─▶ check-in ─▶ hello ─▶ invitation ─▶ welcome email
own sweep, every 15 minutes: takes up any row an event missed or a failure left
```

- **Chief only.** No Core Crew: Chief recommends one in the first chat ("Setting up a business" in `chief/soul.md`). What the customer
  answered before paying goes into the hello, which asks him to recommend before he adds anybody (rules v15): in the first real sign-up,
  2026-12-27, the trade in it made him ask for the whole Core Crew in Crew HQ at once.
- **Once.** The workspace's `externalId` is the Checkout id, so the hub answers the same workspace again. The row says what is done. The
  email carries an idempotency key. The hello is marked before it is sent: better never than twice.
- **The customer comes last.** Nobody is invited before Chief is there. The credits, tools, check-in and hello never hold the invitation up.
- **Credits** come only from the plan's invoice (`upgrades.md`, "Credits in the plan"), never from `createWorkspace`. No credits in the
  plan means no hello, since it would have nothing to run on.
- **Nothing waits for a yes** (Jason, 2026-12-27: "Our goal is to get a lot of signups"; the limit of one an hour of 2026-12-14 is gone). Stripe has
  confirmed the payment. One email address may pay for several workspaces, each with its own plan and billing; Jason is told when one buys
  again, in case it was a mistake.
- **No customer words to an AI of ours.** What Chief is told, and the logs, name the workspace or the Checkout, never the business name or
  address: whoever signs up types those.
- **Failures.** Three tries, then the sweep. Jason hears at once when something is refused, after 30 minutes when the machine is
  only slow, and again each day it stays open.
- **Personal data.** The name, email address and trade live in the Upstash hash `upgrades:v1:signups` until the email is sent, then go. A
  sha256 of the address stays, to spot one that buys again.

It needs `ORG_KEY_BILLING` and `UPGRADES_ALERT_WORKSPACE` (`upgrades.md`): without them Jason hears nothing.

The code is `lib/signup.ts`, `lib/signup-email.ts` and `signUpDeps` in `lib/router.ts`. How every customer email looks is `lib/email-look.ts`, with its pictures in `public/email`. The welcome email's wording is Jason's (2026-12-27); one line of it follows what the customer picked, and it names the plan's credits only when
`PLAN_MONTHLY_CREDITS` gives them.

## The start page

Every Buy button leads to `crewcubed.com/start/` (Jason, 2026-12-27), since Stripe's own page cannot ask one thing or another by the answer
before. "What do you plan to use Crew Cubed for?" decides the rest:

| Answer | Asked | The workspace |
|---|---|---|
| Business | Business Name, What Kind of Business? | Named after the business |
| Personal | Your Home Crew Name | Named after the home crew |
| Both | All three | Named after the business; home gets its own Dept. with its name |

The page is a static file and stores nothing. It puts the answers in the payment link's `client_reference_id`, which Stripe hands back on the
Checkout: `1`, then `b`, `p` or `a` (both), `-`, then base64url of the UTF-8 text `business\nline\nhome`. Stripe takes at most 200 characters,
so the page holds the three together to 145 bytes. `lib/signup-answers.ts` reads it. What does not read is no answer: the sign-up goes on
under the buyer's own name and Chief asks what the crew is for. The fields that were on Stripe's page are still read, for a Checkout opened
before they went.

The website is not in this repository (`~/Code/biz-in-a-box/site`: `start/start.js` and the last section of `tools/build_pages.py`). A change of
the format is made there and here together, this side first.

## Settings

| Name | What |
|---|---|
| `SIGN_UPS` | `on` starts it. Anything else: the HQ Chief makes sign-ups, as before |
| `RESEND_API_KEY` | Sends the welcome email. Without it the customer is invited and Jason is told no email went out |
| `SIGN_UP_EMAIL_FROM` | `Crew Cubed <chief@crewcubed.com>` unless set; its domain must be verified at Resend |
| `HUB_EVENTS_SECRET` | Signing secret of the organization webhook on `https://service.crewcubed.com/v1/hub/events` with `workspace.ready` and `workspace.setup_failed`. Without it the sweep finishes sign-ups, up to 15 minutes later |

## Switching over

1. Jason: Resend account with crewcubed.com verified, the organization webhook, and both secrets in Vercel.
2. One test on a preview with a Stripe test key: buy, watch, read the email, delete the test workspace on his yes.
3. `SIGN_UPS=on` and deploy, then switch Wes's "Stripe sign-up" trigger off at once: events that come while both are off are lost. In the
   minutes both are on, the HQ Chief finds the workspace already there and stops. Then compare Stripe's Checkouts of that hour with the workspaces.
4. The start page comes after that: this service first, then take the fields off Stripe's payment link, then deploy the website at once.
5. Rollback: put the fields back on the payment link (Business name, `lineofbusiness`, `start`) and the Buy buttons back on it, since the HQ
   Chief does not read the start page's answers. Then Wes's trigger on, then `SIGN_UPS` off. A row under way stays saved and goes on only when it is switched on again: look first.

"Make a workspace for …" said by Jason to the HQ Chief stays as it is.
