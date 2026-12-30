# Sharing a Crew Member (2026-12-19)

[CREW-CUBED] Share on a Crew Member hands over **our own link**: `https://crewcubed.com/s/<code>`, on the phone
and on the desktop. The design and its reasons:
[`designs/own-add-a-copy.md`](designs/own-add-a-copy.md).

## What the link does

- Opened anywhere, it shows a Crew Cubed page with the Crew Member's picture, name, what it comes with and its
  apps, and a button into the phone or desktop app. The page adds nothing itself.
- In the app, signed in (a link opened while signed out waits for the sign-in), the person sees the same card
  and **Add to a Dept.** The copy is made with their own session, so it lands only where they may add Crew
  Members, and only while their workspace's plan is active.
- The copy carries the Crew Member's instructions, skills, schedules, webhooks, the list of its apps and its
  picture. It never carries keys or app sign-ins: the card counts them, and the new owner connects their own.
- Memories, the Crew Member's database and its files never travel from the phone: it leaves all three off. On
  the desktop, Rerun's Share dialog still offers its three switches, and the card says what was ticked.
- The link lasts 30 days. Whoever made it can end it (`DELETE /v1/shares/{code}`); ending it in Rerun's
  share links on the desktop works too, and the page then says the link no longer works.

## How it is made

The phone asks the Crew Cubed service (`POST /v1/crew-members/{crewMemberId}/share`). The service makes
Rerun's share link with the person's session (`createAgentShareAction`, through `lib/hub-actions.ts`), keeps its
token and the Crew Member's picture under a code of its own, and answers our address
(`apps/crew-cubed-service/lib/shares.ts`). The card is read live from Rerun each time
(`getSharedAgentAction`, which needs no session); adding calls `installSharedAgentAction` with the person's
session, then sets the picture back with the organization API.

The desktop's Share is Rerun's own dialog. When it shows the link it made, the desktop's hosted page script
(`apps/desktop-app/src/main/crew-cubed/share-link-script.ts`) asks the service to put that link on our address
(`POST /v1/shares` with Rerun's token: the service finds it in the person's own share links, which say which
Crew Member it copies), writes our link in the dialog and makes its copy button copy ours. If the service does
not answer, Rerun's link stays: it still works. The same Rerun link always gets the same address.

Since 2026-12-29 one Rerun link can carry several coworkers, picked in the desktop's Share dialog. Our page then
names all of them, adds up their skills, routines and apps, and shows no picture. The service reads Rerun's answers
of before and after that change (`lib/shares.ts`), so it does not matter which build the hub runs.

On a computer the page's button opens `crew-cubed://open/share/<code>`: the desktop app shows the same card in
a window of its own over the workspace (`apps/desktop-app/src/main/crew-cubed/shared-copy.ts`), with the
workspace's Depts. to pick from and Add.

crewcubed.com forwards `/s/*` to the service, which serves the page (`lib/share-page.ts`).

## Why not Rerun's share cards

Rerun's phone Share made picture cards and a public "Meet <name>" page. Drawn by Rerun's server, the cards
say "Yours is waiting on Rerun" and draw Rerun's cube in place of the Crew Member's picture; the page says
"coworker" and sends visitors to a sign-in they cannot use. Rerun's own share link opens Rerun's web app,
which says "coworker", "Box" and "Add to my board" and drops the picture. Our link avoids all of it.

## Known gaps

- The phone opens our page's button (`crewcubed://share/<code>`), not the `https://crewcubed.com/s/` address
  itself: catching the address directly needs associated domains, a later step.
- The shared texts are English in every language until a translation pass.
