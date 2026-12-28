# [CREW-CUBED] Work and Personal in one workspace (Home Base)

Status: plan rewritten 2026-12-27 from Jason's decisions in session. Not built. No code starts before his go.
This replaces the 2026-12-17 plan (a second workspace at +$29). That plan is kept in git history.

Every line under "Read from the code" was read, not run. "To test before building" lists what must be proven first.

## The decisions (Jason, 2026-12-27)

| # | Decision |
|---|---|
| 1 | **One subscription, one workspace.** No second paid workspace: "I don't think someone wants to pay a Crew Cubed subscription twice." |
| 2 | The two sides are called **Work** and **Personal**. One Work \| Personal switch. |
| 3 | Views: **Crew HQ** (Work) and **Home Base** (Personal). A person with both sides sees both; with one side, only that view. |
| 4 | Crews: **Core Crew** (Work) and **Home Crew** (Personal). The name "Crew Home" is dropped. |
| 5 | **Two leads.** Chief runs Work from Crew HQ. **Butler** runs Personal from Home Base. Owners can rename either. "Keeper" is dropped. |
| 6 | Privacy: **roles + Dept. tags + Home Crew memory**. Family facts never go in the Brain. The owner is the only Admin by default. |
| 7 | Roles: **Owner, Crew HQ Manager, Crew HQ Member, Home Base Manager, Home Base Member.** |
| 8 | Price: **Personal is included in the $50 plan.** No extra charge, no Stripe change. |
| 9 | Preferences has a **Work / Personal / Both** choice (Owner only). A side can be added later. Removing a side deletes nothing. |
| 10 | No kids' accounts in version 1. Collect only what a feature needs. |

## Names at a glance

| | Work | Personal |
|---|---|---|
| Lead | Chief | Butler |
| View | Crew HQ | Home Base |
| Crew | Core Crew | Home Crew |
| Roles | Crew HQ Manager, Crew HQ Member | Home Base Manager, Home Base Member |

## Why one workspace now works

The 2026-12-17 plan chose a second workspace because a Dept. hides nothing by itself. Roles change that.

Read from the code (`origin/dev` 30444d5a5):

- `packages/contracts/src/permissions.ts`: every member holds one role, a role is a set of permissions, and
  "the role says what, the Box says where". Only Admin holds everything. A role without `boxes.seeAll` and
  `boxes.manageAll` reaches only the Depts. it is given.
- Brain rights are `brain.read`, `brain.edit`, `brain.approve`. `ENGINE_TOOL_PERMISSIONS` removes a Crew
  Member's Brain tools from a chat when the person behind it lacks the right.
- A run nobody is behind (a routine, a trigger) keeps its Brain tools.
- `apps/ui/app/api/_services/roles.service.ts`: roles written by the organization go to every workspace and
  are locked there. Nobody can give a permission they do not hold.
- Filing a Brain page in a Dept. is a label, not a wall (`apps/ui/app/api/_actions/brain.actions.ts`,
  `apps/engine/src/http/routes/search.ts`). The Brain is one pool: a role reads all of it or none.
- The app ships four default roles. Default **Manager** holds `boxes.seeAll` and `boxes.manageAll`; default
  **Viewer** reads the Brain.

## How each leak is sealed

| Leak | Sealed by |
|---|---|
| Staff opening Personal Depts. and chats | Dept. tags: access is given by side |
| Managers seeing everything | Manager roles sit below Admin, without "see all Depts." |
| Family facts in the Brain | Home Crew keeps them in its own memory; its rules forbid Brain writes |
| Family reading business knowledge | Home Base roles have the Brain off |
| Staff asking a lead about the other side | Two leads, each with tools limited to its own side |
| A second Admin | Owner is the only Admin by default; a plain warning before adding another |
| Default Manager and Viewer roles | Only our five roles are offered; default Manager is trimmed (to prove) |

Known gap: a Home Crew routine keeps its Brain tools. Its rules must forbid Brain writes, and that is tested.

## The pieces

### 1. Dept. tag (the base everything else uses)

Each Dept. is Work or Personal. The tag lives in the Crew Cubed service, never in Rerun, so Rerun updates
cannot remove it. An untagged Dept. shows on both sides for the Owner until tagged. A new Dept. takes the side
of the person who made it; the Owner picks.

### 2. Work | Personal switch

Above Recent | Dept. in the conversation list. Owners with both sides see it. Everyone else sees only their
side and no switch. Phone: our own list code. Desktop: our injected list layer, which is the part most exposed
to Rerun updates; if it fails, the list shows what the person may open anyway (the wall is the Depts., not
the switch).

### 3. Roles and access by side

| Ability | Owner | Crew HQ Manager | Crew HQ Member | Home Base Manager | Home Base Member |
|---|---|---|---|---|---|
| Chat with Crew Members in their Depts. | Yes | Yes | Yes | Yes | Yes |
| See every Dept., both sides | Yes | No | No | No | No |
| Add, edit, remove Crew Members | Yes | Their Depts. | No | Their Depts. | No |
| Create a Dept. | Yes | Work only | No | Personal only | No |
| Invite people | Yes | To Work | No | To Personal | No |
| Connect apps | Yes | Their Depts. | No | Their Depts. | No |
| Read the Brain | Yes | Yes | Yes | No | No |
| Edit the Brain | Yes | Yes | Suggest only | No | No |
| Billing, settings, roles, AI plan | Yes | No | No | No | No |
| Switch Work or Personal on or off | Yes | No | No | No | No |

- The five roles are written once for the organization, so every workspace gets them.
- An invite picks a role and a side ("all of Work") or a side plus Depts. ("Personal + Kitchen"). This builds
  on the live invite-with-Depts. feature (`docs/crew-cubed/invite-depts.md`). A new Dept. on a side is given
  to everyone who holds all of that side.
- "Work only" and "Personal only" for new Depts. and invites is our layer, not the role system.
- Someone on both sides (a partner who also works in the business) holds a Work role plus the Personal Depts.
  the Owner picks.

### 4. Two leads

- Chief stays as he is, in the Dept. Crew HQ (Work).
- Butler is a regular Crew Member in the Dept. Home Base (Personal), found the way Chief is found
  (`packages/contracts/src/crew-cubed-chief.ts`), with his own description, his own rules block and version
  list, and his own cube look.
- Each lead's tools act only on its own side. This is needed for Chief too.
- About 20 places in the phone app, the desktop app and the service assume one Chief by name. Each learns
  "the lead of this side". Renaming must work everywhere the name shows.
- The switch decides which lead is pinned for an Owner with both sides.
- Places that assume Chief is the only lead (listed by the onboarding session at dev 65e3f8a09, not checked
  here): `lib/signup.ts` (createWorkspace makes only Chief; `chiefOf()`, `homeDept()`, `greeting()`),
  `lib/signup-email.ts` `firstChat()`, `lib/chief-members.ts` `refuseSecondChief()`, `chiefIdOf()` in
  `packages/contracts`, the "finish the business first" line in `chief/soul.md`, and the /start/ and /welcome/
  pages of the website. Any change to the welcome email wording needs Jason's yes.

### 5. Home Base view

A second set for the Crew HQ view: house art plus a map of rooms, on desktop and phone. The Crew HQ design
already allows another set (`docs/crew-cubed/crew-hq.md`). Art generation is a spend and waits for Jason's go.

### 6. Home Crew templates

Written fresh for home life. Proposed starter crew, not yet approved:

| Crew Member | Job |
|---|---|
| Butler | Greets, sends the morning brief, sends work to the right Crew Member |
| Calendar | Family schedule, reminders, clashes |
| Meals & Groceries | Dinner ideas, recipes, the shopping list |
| Bills & Money | Due dates, explains a confusing bill or letter, finds cheaper plans. Never pays. |
| Shopping & Deals | Finds the thing, compares, watches for a better price |

Add-ons later: Health & Fitness, Entertainment, Travel, Home Upkeep, Wellness Coach, Parenting Tips, Job Hunt,
Tutor, Scam Guard, Pets.

- Each ships with routines so the crew acts first (a morning brief, a dinner idea at 4 PM).
- "Wellness Coach" and "Parenting Tips", never "Therapy" or "Child Care". Anything touching health, money or
  law carries a "not medical, financial or legal advice" line, and gets a legal read before launch.
- How a crew reaches Chief's list today (from the onboarding session, not checked here): job descriptions come
  from Template Studio, a crew is added to `chief/trades.json`, and new names need a line in
  `lib/core-cubes.ts`.

### 7. Sign-up and Preferences

- Sign-up already asks Business, Personal or Both (crewcubed.com/start/, from the onboarding session, not
  checked here).
- Preferences: Work / Personal / Both, Owner only. Adding a side sets up its lead and starter Depts. after a
  confirmation. Removing a side switches its crew off and hides it; turning it back on returns the crew and
  chats.

## Version 1 and later

| Version 1 | Later | Dropped |
|---|---|---|
| Dept. tag, switch, five roles, access by side | A big Call button on Home | A second workspace |
| Butler, with rename | A Crew Member with its own phone number (a spend) | Reading iMessage |
| Home Base view | Dress and share your cube | Kids' accounts |
| Starter Home Crew with routines | Price-drop alerts, booking a table (tool checks first) | |
| Explain a bill or letter from a photo or file | The same by email | |

## Build order (after Jason's go)

Small PRs to `dev`, behind a flag that is off by default. Business workspaces must look and work as they do
now, with tests. Each screen is tested on desktop and phone with screenshots.

1. Dept. tag in the service
2. Roles: the five organization roles, default roles handled
3. Access by side on invites and new Depts.
4. Butler: detection, rules, tools limited by side (Chief's too)
5. Work | Personal switch, phone then desktop
6. Home Crew templates and routines
7. Preferences Work / Personal / Both, and adding a side later
8. Home Base view (art last, on Jason's go)

## To test before building

With two test accounts and one role that has the Brain off:

- A Crew HQ Member cannot open a Personal Dept., its chats, or a Home Crew member's memory.
- A Home Base Member cannot read the Brain, in the Brain screen or through a Crew Member.
- Butler can pass a family fact to another Home Crew member without the Brain.
- A Home Crew routine does not write to the Brain.
- Organization roles reach our workspaces, and what we can do about the default Manager and Viewer roles.
- Whether an Owner can be stopped from, or only warned about, adding a second Admin.
- Whether our service can give a Dept. to every holder of a side when it is created.

## Open

- Jason's approval of the starter Home Crew.
- Jason's go for art (Butler's cube, Home Base).
- Stores: personal customers weaken the "sold to businesses" exception to Apple's and Google's in-app payment
  rules. Settle how the phone sells Upgrades before a public store submission.
- Rerun's own Chief of Staff stays off, as before.
