# [CREW-CUBED] Work and Personal: two workspaces, one plan (Home Base)

Status: locked by Jason 2026-12-27. Build started the same day on `feat/work-personal-foundation`, behind a
flag that is off by default. Earlier versions of this plan (a second workspace at +$29 on 2026-12-17, then one
workspace with roles and tags) are in git history.

## The decisions (Jason, 2026-12-27)

| # | Decision |
|---|---|
| 1 | **Work and Personal are two different workspaces.** "No way around it." |
| 2 | **$50 a month, one price.** Nothing changes in Stripe. |
| 3 | **One Work and one Personal per payer**, never two of a kind. We set the type; the customer cannot change it. |
| 4 | At sign-up they pick one, or both. **The other is free when they turn it on**, and is made only then. |
| 5 | **500 credits in each workspace.** |
| 6 | **No limits on Personal.** |
| 7 | **Templates are split by type.** Core Crews by trade and business Specialists for Work; a basic Home Crew and Personal templates for Personal. |
| 8 | Work: **Chief**, **Crew HQ**, **Core Crew**. Personal: **Butler**, **Home Base**, **Home Crew**. Owners can rename either lead. |
| 9 | People move between their workspaces with the drop-down the apps already have. No Work \| Personal switch. |
| 10 | No kids' accounts in version 1. Collect only what a feature needs. |

## Why two workspaces

One workspace cannot keep the Personal side private. Every Crew Member of a workspace lives on one machine and
runs as one user, and most have a shell. Tested on 2026-12-27 with a throwaway engine test: one Crew Member's
`shell_exec` read another's memory file (`agents/<id>/memory/*.md`) on the first try. Roles and Dept. access
close the doors in the app, not the folders on the machine. The Brain is also one pool per workspace
(`apps/ui/app/api/_actions/brain.actions.ts`, `apps/engine/src/http/routes/search.ts`).

A workspace of its own has its own machine, Brain, files, people and chats, with no change to Rerun's code.

## The money

Wholesale is $15 a workspace today, falling to a $10 floor at 60 workspaces. 500 credits cost us about $5 when
they are all used. Card fees are about $1.75 on $50.

| Customer has | Pays | Left today | Left at the $10 rate |
|---|---|---|---|
| One workspace | $50 | about $30 | about $35 |
| Both | $50 | about $10 | about $20 |

To check on the invoice: whether the lower rate applies to every workspace or only to those past each step.

## How it works

- **Type.** The Crew Cubed service keeps each workspace's type (`work` or `personal`) and which payer it
  belongs to. Rerun does not know it. A workspace made before this has no record and counts as Work.
- **Sign-up.** crewcubed.com/start/ already asks Business, Personal or Both. Business makes a Work workspace,
  Personal a Personal one, Both makes the two. Each gets its lead, its first Dept. and its 500 credits.
- **Turning on the other.** An admin of a payer's workspace asks for the other type; the service makes it if
  that payer has none of that type. Cancelling the plan ends both.
- **Someone who works for someone else** is a guest in their employer's Work workspace. For a Personal of
  their own they sign up themselves; the employer cannot see into it.
- **Leads.** Chief stays as he is, in the Dept. Crew HQ. Butler is the lead of a Personal workspace, in the
  Dept. Home Base, found by his own description (as Chief is, `packages/contracts/src/crew-cubed-chief.ts`),
  with his own rules block and version list. A workspace has one lead, so the code that expects one lead keeps
  working: it learns "the lead of this workspace".
- **Templates.** The service knows which templates are Personal. The catalog, the install step and the lead's
  template tool answer by workspace type, and an install of the wrong type is refused. The phone's library is
  our code. The desktop's library page is Rerun's: our script hides the wrong cards there (display only).
- **Home Base.** A second set for the Crew HQ view (`docs/crew-cubed/crew-hq.md`): house art and a map of
  rooms. Art generation is a spend and waits for Jason's go.

## The starter Home Crew (proposed, not yet approved)

| Crew Member | Job |
|---|---|
| Butler | Greets, sends the morning brief, sends work to the right Crew Member |
| Calendar | Family schedule, reminders, clashes |
| Meals & Groceries | Dinner ideas, recipes, the shopping list |
| Bills & Money | Due dates, explains a confusing bill or letter, finds cheaper plans. Never pays. |
| Shopping & Deals | Finds the thing, compares, watches for a better price |

More Personal templates follow (ideas from the GrokBots and elsewhere): Health & Fitness, Entertainment,
Travel, Home Upkeep, Wellness Coach, Parenting Tips, Job Hunt, Tutor, Scam Guard, Pets.

- Each ships with routines so the crew acts first (a morning brief, a dinner idea at 4 PM).
- "Wellness Coach" and "Parenting Tips", never "Therapy" or "Child Care". Anything touching health, money or
  law carries a "not medical, financial or legal advice" line, and gets a legal read before launch.

## Build order

Small PRs to `dev`, behind a flag that is off by default. Work workspaces must look and work as they do now,
with tests. Each screen is tested on desktop and phone with screenshots.

1. Service: workspace type, Butler (detection, rules, sign-up), templates by type
2. Apps: Butler's name, star and office wherever Chief's show
3. Home Crew and Personal templates in the Template Studio
4. Turning on the other workspace, from the apps
5. Welcome email, start and welcome pages for Personal and Both (wording needs Jason's yes)
6. Home Base view (art on Jason's go)

## Later

A big Call button on Home. A Crew Member with its own phone number (a spend). Dressing up and accessorizing a
cube. Price-drop alerts and booking a table (tool checks first). Explaining a letter sent by email. A cheaper
Personal-only price.

## Open

- Jason's approval of the starter Home Crew and the first Personal templates.
- Jason's go for art (Butler's cube, Home Base).
- Stores: personal customers weaken the "sold to businesses" exception to Apple's and Google's in-app payment
  rules. Settle how the phone sells Upgrades before a public store submission.
- Rerun's own Chief of Staff stays off, as before.
