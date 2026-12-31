# [CREW-CUBED] Work and Personal: two workspaces, one plan (Home Base)

Status: locked by Jason 2026-12-27. Built and on `dev`, behind a switch that is off by default
(`PERSONAL_WORKSPACES`). Personal stays unreleased until Jason says. Earlier versions of this plan (a second workspace at +$29 on 2026-12-17, then one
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
| 10 | Collect only what a feature needs. Kids may have accounts (Jason, later the same day, in place of "no kids' accounts in version 1"): see Butler's rules below. |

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
- **Home Base.** Its own view, never Crew HQ's office building with new words: see "The Home Base look" below.

## The Home Crew (approved, Jason 2026-12-27)

Source: `apps/crew-cubed-service/chief/home-crew.json`. Not in the Template Studio until Jason's go.

| Crew Member | Job |
|---|---|
| Butler | Lead, in Home Base. Greets, sends work to the right Crew Member, builds new ones |
| Holly · Calendar & Reminders | Stays on top of the calendar and reminders: adds, removes, reminds and reports |
| Rosie · Meals, Groceries & Recipes | Meal ideas, grocery lists, recipes, and dishes from what is in the kitchen now |
| Penny · Bills & Money | Bills, recurring charges, subscriptions, reminders, credit card payments, paydown and saving strategies |
| Shay · Shopping & Deals | Shops and hunts for an item, deals and pricing, with the size right |
| Roxy · Entertainment | Upcoming movies, shows, concerts and streaming; what is new, trending and hot |

More Personal templates follow (ideas from the GrokBots and elsewhere): Health & Fitness, Travel, Home Upkeep,
Wellness Coach, Parenting Tips, Job Hunt, Tutor, Scam Guard, Pets.

Rules Jason set the same day:

- **Children** may have an account when a parent or guardian in the workspace invites them.
- **Tips on health, money and law** are fine. Every answer holding one ends with the fixed not-advice line for
  its subject (`lib/home-crew.ts` `ADVICE_LINES`). Not yet read by a lawyer.
- **Buying.** A cube may buy, book or pay when the person says yes to that one purchase, through an account
  they connected. Nobody types a card number.
- "Wellness Coach" and "Parenting Tips", never "Therapy" or "Child Care".
- Each ships with routines so the crew acts first (a morning brief, a dinner idea at 4 PM).

## More Personal templates

Ten templates beside the Home Crew, one Crew Member each, for a Personal workspace to add when wanted. Written in
`apps/crew-cubed-service/chief/home-templates.json` with tests, and built in the Template Studio for our own team only
until the release.

| Template | Crew Member | Cube | Wing | Routine |
|---|---|---|---|---|
| Home Crew · Health & Fitness | Finn | Sage | Wellness | Week's plan, Mondays |
| Home Crew · Travel | Marco | Skye | Travel | Trip check, Fridays |
| Home Crew · Home Upkeep | Bo | Rex | Upkeep | Upkeep this month |
| Home Crew · Pets | Daisy | Pip | Pets | Pet week, Mondays |
| Home Crew · Tutor | Nell | Marlowe | Study | Study week, Sundays |
| Home Crew · Job Hunt | Reid | Ace | Career | New openings, Mondays |
| Home Crew · Scam Guard | Knox | Sarge | Safety | Scams going around, Mondays |
| Home Crew · Letters & Paperwork | Jules | Quill | Paperwork | Dates and deadlines, monthly |
| Home Crew · Kids & School | Wren | Nana | Family | School week ahead, Sundays |
| Home Crew · Gifts & Occasions | Gigi | Fizz | Occasions | Coming up, Mondays |

Their rules follow Jason's for the Home Crew: Finn's health tips and Jules's tips on the law end with the not-advice line;
Marco and Gigi book or buy only on a yes to that one; Reid applies only on a yes and never adds to a resume what is not
true; Daisy sends a sick pet to the vet; Knox never calls something safe; Wren and Nell keep only what a job needs about
a child. Each built template would also run its routine inside the Template Studio, on our credits.

To build one: write the build files (`HOME_CREW_OUT=<folder> vitest run chief/home-crews.dump.test.ts`), then
`chief/build_home_crew.py --crew <folder>/<file>.json --apply`, on Jason's go.


**Candidates** (Jason, 2026-12-30): more templates are written in full before he picks. The shortlist is
`designs/template-shortlist.md`; the first eight, for life events, are in `designs/home-life-events.md`
(`chief/home-candidates.json`). A candidate is built nowhere and offered to nobody.

Six of those eight joined the templates on his pick (Moving, New Baby, Wedding, Elder Care, Home Buying, Party & Hosting).
A template whose Crew Member has no library cube brings its own: `template-cubes.md`.

**Real specialists** (Jason, 2026-12-31). Every Personal Crew Member has four skills or more (`skills`: what it does, when, the steps),
installed as real skills when its template is built, so it loads one when the job comes up and the library's Use Cases can
show it. Its instructions only name them. Penny also carries the budget tool: `home-budget.md`.

**One by one.** Each of the Home Crew has a template of one too (`HOME_SINGLES`), captured from the Home Crew's own Crew Member in the
Studio: Holly (Calendar & Reminders), Rosie (Meals, Groceries & Recipes), Penny (Bills & Money), Shay (Shopping & Deals) and
Roxy (Entertainment). The service never adds somebody already in the workspace: with some of the Home Crew here, only the others are added
(`withoutThoseHere`); with all of them, it says so. Butler's tool refuses the same way. An install from the desktop's own
library page goes straight to the hub, so that one can still add a second.

**Where they show.** In a Personal workspace the first tab holds the Home Crew alone. Every "Home Crew · …" template is under
Specialists, by its title, and its skills are under Use Cases. On the phone both come from the service's catalog (a member's `skills`,
from `home-crew.json` and `home-templates.json`); on the desktop from the hub's library, set right by `ownLibraryTemplates`. An older phone
keeps them all in the first tab.

## Help first (Jason, 2026-12-27)

"I want them to help out a little more before saying see a doctor, get legal or financial advice." So on health, money
and the law Butler and the crew answer the question well first: how it usually works, common causes or options, what
people usually do, what to try or check, and what to ask a professional. A professional is named after the help, in the
same answer, when it turns on the person's own facts or cannot wait. Never an answer that is only "see a doctor". Still
off limits: stating a diagnosis as fact, setting a dose or changing a prescribed medicine, picking an investment, and
saying how somebody's own legal matter will come out. The not-advice line still ends every such answer. An emergency is
still said at once. Butler's rules are version 3 with this.

### Help first, for everything

Jason, later the same night: "Same with everything else, let's help and then forward. Same with the tutor and the help,
start helping but teach while doing it." So the rule holds for every Crew Member and every subject: give all the help
you can, do the part that is yours, then say who else to turn to and why, in the same answer. Never only a no or only a
referral. Nell helps with the work itself and teaches while doing it: she shows each step, writes a model or a worked
answer when it helps, and has the learner do the next part. For writing she always gives the outline and one model paragraph in full, then says what makes it work
(Jason: "Have Nell write a model paragraph too"); for a problem, one example worked all the way through. Bo explains what is likely wrong and what is safe to check
before saying a job needs a licensed person. Bo never assumes a country, gives no pressure, size or price from memory, and
for danger such as a gas smell says first to get out and call. Reid says no to an untrue line on a resume, then makes the true record as
strong as it can be. Butler's rules are version 4 with this. The yes before a booking, a purchase or anything sent is
unchanged.

## The Home Base look (Jason, 2026-12-27)

Not Crew HQ's look. Home Base is **a home: a large house or mansion**.

- **The top floor is the family's, and the family is never shown.** The floor is drawn as a landing of closed
  doors (Jason, 2026-12-28): the crew goes up to bring a message, a request, food or a delivery, steps in at a
  door and comes back out, and chats and fools around in the hall.
- **The crew lives and works below it**, as the staff of the house: butlers, maids, chefs, personal shoppers
  and stylists, accountants and the rest.
- **Butler lives on the floor just under the top one.** He is the one who goes up and down the most, between
  the family's floor and downstairs, running around.
- **The very bottom floor is the basement: the crew's living room and their quarters.** The living room has a
  television and a sofa; the quarters have a bed for each. A Crew Member switched off sleeps in their bed; an
  idle one stays at their own furniture. Nobody leaves the house, so the basement has no door outside.
- **Several rooms to a floor**, not one room per floor.
- **The house is alive, like Crew HQ.** The crew talks, plays pranks and does funny things downstairs.
- **Butler is far, far overworked, and acts like it downstairs.** He never shows it upstairs: on his way up he
  is composed, whatever he looked like a moment before.
- **Every part of the house looks different**, by the work done there: a kitchen for meals, a study or counting
  room for money, a dressing room for shopping, a screening room for entertainment, and so on.
- **Every Crew Member looks different by the job they do**: a butler's look, a maid's, a chef's, a personal
  shopper's or stylist's, an accountant's.
- **A Dept. is a Wing in a Personal workspace** (Jason's pick, 2026-12-27): the Kitchen Wing, the Money Wing.
  Never Room. Built in `packages/contracts/src/crew-cubed-home-words.ts`. On the desktop's hosted page
  `home-words-script.ts` says so for our own texts, never for what a person wrote.

Layout as built, top to bottom (Jason's rulings of 2026-12-28; the detail is in `crew-hq.md`, "The Family's Floor
And The Stairs" and "Furniture Of The Mansion"):

| Floor | What it is |
|---|---|
| Top | The family's landing: closed doors along a hall. The elevator reaches it; the stairs stop one floor under |
| Upper floor | Butler's small office (his own, not like Chief's), the rest of his Wing and the tea room |
| Middle floors | The Wings, several to a floor, each with its own wall and furniture: Kitchen, Money, Calendar, Shopping, Entertainment and the rest. A Wing the person makes up gets one of three plain walls |
| Bottom floor | The basement: the crew's living room and their quarters |

A stairwell and an elevator run beside every floor. The roof carries no name sign. The house runs on Crew HQ's
plane engine with a set of its own (`HqSetId` `mansion`): its own floors, art, furniture and scenes, never the
office building with new words.

**The Home Crew's cubes** (Jason, 2026-12-28): 22 named cubes of their own (`HOME_CUBE_NAMES` in
`packages/contracts/src/crew-cubed-cubes.ts`: Butler, Rosie, Basil, Dottie, Fern, Cash, Velvet, Scout, Sage, Skye,
Rex, Pip, Marlowe, Ace, Sarge, Quill, Nana, Fizz, Chip, Tux, Suds, Melody), offered only where Butler leads, and
none wears an ID badge. Holly, Belle and Flick keep theirs. Butler, Rosie and the ten templates' Crew Members wear
twelve of them; Holly, Penny, Shay and Roxy (Flick) keep their Work cubes. A Crew Member gets its cube from the
organization's picture library, by the cube's name (`lib/core-cubes.ts`), so the twelve have to be there. The library
holds 60 pictures in all, so the other ten are only in the apps' own picker.

**Scenes of the house** (`packages/contracts/src/crew-cubed-hq-home.ts`): twelve that play in a home only, on
the landing, in the living room, the tea room and the quarters.

The art was made on Jason's go (2026-12-28).

## Trying it before the release

`PERSONAL_WORKSPACES` in Vercel is `on` for everybody, or a comma-separated list of email addresses: then only those
payers get a Personal workspace, and everybody else signs up as before. The addresses stay in Vercel, never in this
public repository. Somebody taken off the list keeps the workspace they have; one still being made waits.

A Personal workspace is offered the Home Crew templates that are open to all, or opened to that workspace alone (reach
`chosen`). Both the phone's library and the lead's template tool follow that, so a tester sees a Home Crew nobody else can.

## Turning on the other workspace

Built behind the same switch (`PERSONAL_WORKSPACES`), so nobody sees it until Personal is released.

- **Who.** Only the person who pays: an admin of the workspace whose email address is the one on the plan's Stripe
  checkout. Everybody else sees nothing.
- **What.** The other kind, never a second of the same: Personal beside Work, or Work beside Personal. Once per plan.
  Asking again answers with the one that is already there.
- **How it is made.** With the sign-up's own steps (`lib/other-workspace.ts` calls `makeWorkspace` in `lib/signup.ts`):
  the workspace, its lead (Butler in Home Base, or Chief in Crew HQ), a month of the plan's credits, the daily
  check-in, the lead's hello, and last the customer let in as admin. The 15-minute sweep picks up whatever was missed,
  and Jason is told when it is done or stuck.
- **Not when.** The plan has ended, the sign-up is still setting up, or no plan pays for the workspace.
- **A short email.** The apps tell the person when it is ready, and one short email does too. An email that cannot go out
  never holds the workspace back; Jason is told.
- **Where.** Phone: a line under the workspaces in the workspace menu ("Add Personal", Free Upgrade, then "Setting Up
  Personal…"), a confirmation first, and a notice with "Open It" when it is ready. Desktop: the same row
  under the list of workspaces, tagged Free Upgrade (`other-workspace-row-script.ts`, Jason, 2026-12-30), and a line in
  the File menu that turns gray once the plan has both. Once it is made, the notice and the row open it.
  Both offer the opposite of the workspace that is open, for the plan that pays for that one: a second plan has a pair of
  its own, and a workspace somebody was only invited to offers nothing.
- **Service.** `GET /v1/workspaces/other` says what to show (`unavailable`, `none`, `making`, `ready`);
  `POST /v1/workspaces/other` starts it. The new workspace is kept at the hub under the checkout's id with `:personal`
  or `:work` after it, so a second call can never make a second one.
- **In their list.** The hub takes an invitation only when somebody signs in, and this person is signed in already, so a
  reload alone never showed the new workspace (seen on the first real one, 2026-12-29). When `GET` answers `ready`, the
  service has the hub take it, as that person, once (`joinReady`).

- **Its name.** The same question asks what to call it. Left empty, it is "My Home" or "My Business"; a name typed here is cut to 45 characters. Phone: the
  one-field dialog. Desktop: a small window with a form and no scripts (`name-window.ts`), as Electron's dialogs have
  no text field.

## Renaming a workspace

An admin renames a workspace at any time, up to 60 characters: in its settings on the desktop, and on the phone with
Rename Workspace in the workspace menu (`PATCH /v1/workspace`; Jason, 2026-12-28). Work and Personal alike, so this one is
not behind the switch. The service goes out before the phone update. The lead is not told of a new name.

## Build order

Small PRs to `dev`, behind a flag that is off by default. Work workspaces must look and work as they do now,
with tests. Each screen is tested on desktop and phone with screenshots.

1. Service: workspace type, Butler (detection, rules, sign-up), templates by type
2. Apps: Butler's name, star and office wherever Chief's show
3. Home Crew and Personal templates in the Template Studio
4. Turning on the other workspace, from the apps
5. Welcome email, start and welcome pages for Personal and Both (wording approved by Jason 2026-12-28,
   `designs/personal-welcome-drafts.md`)
6. Home Base view: the mansion ("The Home Base look"), as a stack of pull requests of its own

## Later

A big Call button on Home. A Crew Member with its own phone number (a spend). Dressing up and accessorizing a
cube. Price-drop alerts and booking a table (tool checks first). Explaining a letter sent by email. A cheaper
Personal-only price.

## Open

- Jason's approval of the starter Home Crew and the first Personal templates.
- Stores: personal customers weaken the "sold to businesses" exception to Apple's and Google's in-app payment
  rules. Settle how the phone sells Upgrades before a public store submission.
- Rerun's own Chief of Staff stays off, as before.

## Butler has every power of Chief (Jason, 2026-12-28)

"Butler should have all the same powers as Chief", and he is pinned first and starred like Chief. Both come from one code
path: the same tools, link, rules sweep, first pin and star, found by `leadOf`/`chiefIdOf`. What differs is words:

- Cards, outcomes and refusals are written once and said in the words of a home by `apps/crew-cubed-service/lib/home-says.ts`.
  Names people typed stay letter for letter.
- Butler's App Guide is written from Chief's by `chief/butler.mjs` (`butlerGuide`), under a version of its own, so a change to
  it rewrites no Work workspace's guide. A new line that says "business" or "trade" stops the build until it has a home wording.
