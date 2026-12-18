# [CREW-CUBED] Crew Home: a second workspace for home (Phase 2)

Status: planned 2026-12-17, not built. Phase 2: it starts once Crew HQ (Phase 1) is done (Jason, 2026-12-17:
"We do Crew Home as Phase 2 after Crew HQ is done, then we tackle Home").

## The decision

A customer's home crew is **a second workspace**, not a section of the work one. To Crew Cubed it is simply
a second workspace; "Work" and "Home" are how it is marketed (Jason: "It doesn't matter if it's work and home
to us, that's just how we market it").

Why not one workspace with a Home Dept.: a Dept. (Rerun's Box) only groups Crew Members. Rerun's own docs
(`apps/docs/teams.mdx`, `apps/docs/brain.mdx`) say a Box hides nothing:

- The Brain, the shared folder and the shared database belong to the whole workspace. A page can be filed
  under a Box, but that only organizes it.
- Everyone who reaches a Box sees its Crew Members' conversations, and an admin reaches every Box. No
  conversation can be made private from an admin.
- Rerun's guidance: data some members must never reach belongs in a workspace of its own.

A second workspace gives each side its own Chief, Brain, files, invites and conversations, with no change to
Rerun's code.

## How it works

- **One login, one drop-down.** The apps already switch workspaces from a drop-down.
- **Work or home, asked at the start.** Creating a workspace asks "Is this for work or for home?". The answer
  picks the building (Crew HQ or Crew Home), the starter crew and the Specialists suggested first. Setup can
  create one or both.
- **The type is our setting.** Stored in the Crew Cubed service, never in Rerun. A switch in Preferences
  changes it at any time; nothing is deleted, the Crew Members stay.
- **Start over** is separate: it wipes the crew and its chats, behind a confirmation.
- **Invites** follow the workspace: someone is invited to the work one, the home one, or both. Inside one
  workspace an invite can already be limited to some Depts.
- **Each workspace has its own Chief** (a regular Crew Member, so the home one can wear another star colour and
  another name, which keeps "Call Chief" unambiguous).

## Price

Cost to us: the wholesale fee per workspace, $15 a month at our tier on 2026-12-17, falling $0.10 for each
workspace past 10 to a floor of $10 at 60 (Jason). The AI is the customer's own plan, so a second workspace
adds no AI cost to us unless they buy our credit packs, which carry their own margin.

| Workspace | Price | Margin at $15 | Margin at the $10 floor |
|---|---|---|---|
| First | $50 a month | $35 | $40 |
| **Second (add-on)** | **+$29 a month** | $14 | $19 |

- The $29 applies only while the first workspace is paid, on the same account. Both: $79 a month.
- Room to move: $25 still clears $10 at today's cost; kept for a launch promotion ("Work + Home for $75").
- To check: whether a lower rate applies to every workspace we run or only to the ones past each step
  (the invoice shows it), and the minimum number of workspaces the white-label terms bill.

## Crew Home itself

- A second building beside Crew HQ, drawn the same way, with home rooms: a kitchen for the chef, a home gym for
  the fitness coach, a garage for the deal finder. It comes alive in the evening, Crew HQ during work hours.
- Cubes dressed up (outfits on top of the cube, as the seasonal hats are drawn).
- A small starter crew (the home Chief and two helpers), then personal Specialists one at a time: every extra
  agent uses more of the customer's AI plan.

## Personal Specialists (first ideas)

Home Life (dinner ideas, recipes, nearby restaurants, groceries), Health & Fitness (workouts, meals, skin
care), Deal Finder / Personal Shopper (price drops), Calendar Keeper (schedule, morning brief), Entertainment
(TV, film, nightlife, releases), Wellness Coach, Parenting Tips, Home Improvement, Gardening, image and meme
design. Ideas also from the top personal templates of grokmarket.io and grok.com's marketplace (not pulled yet).

- Wellness Coach and Parenting Tips, never "Therapy" or "Child Care", and every helper that touches health,
  money or law carries a "not medical, financial or legal advice" line.
- Private helpers: a workspace admin sees every chat, so a helper like Wellness Coach is offered for a
  workspace of one, and its install says that admins can read its chats. A device lock in our apps would only
  hide a chat on that phone, so it is not sold as privacy.
- Parked: reading SMS or iMessage (no app may read iMessages on an iPhone; maybe through the Mac app later);
  image and meme design depends on the AI plan the customer connects.

## For both workspaces (can start before Phase 2)

- **Call Chief**: one button on the phone's Home, using the voice calls Rerun shipped in mobile 1.0.6.
- **Proactive Crew Members**: each Specialist and Core Crew ships with routines already set (a morning brief,
  a price watch, a Friday summary) and triggers where they fit (an email arrives). Routines and triggers are
  Rerun's, so nothing of Rerun changes. To check: whether an install carries its routines, or Chief sets them
  up right after.
- Rerun's own Chief of Staff and its check-ins stay off (the workspace switch `chiefOfStaff`): our Chief is a
  regular Crew Member, and a second chief would confuse.

## Stores

Personal customers weaken the "sold to businesses" exception to Apple's and Google's in-app payment rules.
Settle how the phone sells Upgrades before a public store submission (fallback: no Upgrades row in the store
builds; upgrades on the web or desktop).
