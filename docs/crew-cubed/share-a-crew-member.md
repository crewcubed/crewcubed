# Sharing a Crew Member (2026-12-19)

[CREW-CUBED] Share on a Crew Member hands over a **copy link**, on the phone as on the desktop:
`https://app.crewcubed.com/?share=<token>`.

## What the link does

- Whoever opens it signed in to Crew Cubed, in a workspace with an active plan, sees a card for the Crew
  Member and may add a copy to one of their Depts. Without a Crew Cubed account it stops at the sign-in page.
- The copy carries the Crew Member's instructions, skills, schedules, webhooks and the list of its apps.
  It never carries keys or app sign-ins: the card counts them, and the new owner connects their own.
- Memories, the Crew Member's database and its files travel only if the sharer ticked them. The desktop's
  dialog offers the three switches; the phone always leaves all three off.
- The link is a snapshot taken when it was made, revocable from the desktop's share links. Sharing again an
  unchanged Crew Member with the same answers hands back the same link.

## How the phone makes it

Rerun's phone API has no route that makes a copy link, so the phone asks the Crew Cubed service
(`POST /v1/crew-members/{crewMemberId}/copy-link`), which calls the hub's own `createAgentShareAction` with the
person's session (`apps/crew-cubed-service/lib/copy-link.ts`, through `lib/hub-actions.ts`). The action checks
the person may share this Crew Member and that their plan has share links; its refusal reaches the phone in
its own words. A first link takes a snapshot off the machine, so the service waits up to two minutes.

## Why not Rerun's share cards

Rerun's phone Share made picture cards and a public "Meet <name>" page. Drawn by Rerun's server, the cards
say "Yours is waiting on Rerun" (the render page fills its texts with the host's brand, not the workspace's)
and draw Rerun's cube in place of the Crew Member's picture; the page says "coworker" and sends visitors to a
sign-in they cannot use. The phone no longer opens that sheet. Asked of Rerun on Discord.

## Known gaps

- The card the link opens is Rerun's web app: it says "coworker", "Box" and "Add to my board", and draws the
  cube look, not the Crew Member's picture. Asked of Rerun.
- The link opens in the browser: the apps do not catch `?share=` links yet.
