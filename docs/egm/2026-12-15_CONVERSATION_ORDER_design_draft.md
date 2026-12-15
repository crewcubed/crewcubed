# [CREW-CUBED] Conversation list: Recent order and pins that follow the person — design draft

Status: draft rev 2, 2026-12-15, after one Goldfish review (design, readiness:
`2026-12-15_CONVERSATION_ORDER_review_report.md`). Nothing built. Decisions marked **Jason** are his
(2026-12-15). Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
Supersedes `docs/crew-cubed/two-views.md` D5 ("pins per device") for pins.

## Goal

1. On the desktop app's Conversation view, at normal width, the list of Crew Members can be shown
   **Recent** (one row per Crew Member, newest conversation first, **Jason**) or by **Dept.** (today's
   list). The switch sits at the top of the list.
2. A person can pin Crew Members to the top. **Pins belong to the person** (**Jason**), per workspace,
   and **follow the person across devices** (**Jason**). Jason: build pins only on that condition.
3. The phone keeps its Recent / Dept. switch; its pins move to the shared store.

## Out of scope

- The conversations inside one Crew Member's chat.
- Sharing the Recent / Dept. choice across devices (it stays per device).

## Where things are drawn today

- Desktop, normal width: Rerun's hosted page, `SimpleSidebar.tsx`: `nav[aria-label] > div` holding
  Rerun's Chief of Staff tile, then the Dept. sections (`SidebarBoxList`). We cannot change it; we add to
  it with `hosted-page-script.ts`.
- Desktop, narrow width: Rerun's Home (`SimplePhoneHome.tsx`), with its own Recent switch and pins in
  the page's storage (`rerun:simple-pins:<ws>`); `chief-pin.ts` writes Chief first there.
- Phone: `HomeScreen.tsx`; Recent via `byRecency` on the hub's `GET /api/v1/agents/conversations`; pins
  in a file on the phone (`usePinnedAgents.ts`); Chief first (`config/crew-cubed-chief.ts`).

## A. Desktop Recent list (step 1, no new store)

**Switch.** The page script draws **Recent | Dept.** at the top of the wide list. The choice is kept
in the page's localStorage (`crew-cubed:list-order:<workspace>`, default `dept`, so nothing changes
until a person picks Recent).

**Our list, not Rerun's rows reordered.** Rerun's rows carry no id, sit in separate Dept. sections and
a folded Dept. draws none. In Recent the script draws its own list and hides Rerun's Dept. sections
(CSS on a marker attribute). Rerun's Chief of Staff tile stays where it is.

**Finding the list.** One function finds the wide list (`nav[aria-label] > div` that holds the Dept.
sections). Rerun's sections are hidden only after our list has drawn. If the finder misses (Rerun
reshaped the page), the switch is not drawn and the Dept. list stays: never a blank sidebar. Width is
decided by which layout the page drew, not by the window width (the Crew HQ split narrows the page).
The hosted-page e2e checks the finder, as it checks the pins key today.

**Data, from the main process only** (new `crew-cubed/recent-order.ts`):
- Who is listed: the dock state the main window publishes (`latestDockState()`), entry
  `chief-of-staff` dropped. Only the main window's publish is used. When it goes null, the last list
  of the same workspace is kept; with none, the switch is hidden.
- Newest time: `GET /api/v1/agents/conversations` with the window's session cookie
  (`hubGet(hubSessionFetch(origin), …)`, as Crew HQ does), parsed with `readOverview`
  (`crew-blocks/handoffs.ts`). The reader moves into one shared module
  (`crew-cubed/conversations-overview.ts`) used by Crew HQ and this list.
- Refresh: on each dock change (at most once per 30 s) and every 30 s while the main window is
  visible and Recent is picked. On failure or 401: keep the last order. A workspace change resets it.
- Order (pure function `recentOrder(coworkers, overviewRows, chiefId)`): Chief first (`chiefFirst`,
  `packages/contracts/src/crew-cubed-chief.ts`), then newest `latest.updatedAt` first (`byRecency`),
  then Crew Members with no conversation, all ties in dock order (which is the page's Dept. order).
- Each row: the cube picture (the cube index already given to the page, `coworkerCubes()`), the name,
  a short time (`now`, `5m`, `2h`, `3d`, `4w`), and the waiting count from the overview's `pending`
  (sessions waiting on the person). The main process sends the page one ready list.

**Click.** A new bridge in our existing preload hook (`preload/crew-shell`):
`crewCubedPage.open(agentId)`. The main process accepts it only from the main window's webContents,
then sends `IPC_EVENTS.coworkerDockOpen`, as Crew HQ does. That opens like the dock: an urgent
question or approval first, else the newest unseen run, else the chat.

**Accepted differences from Rerun's rows (for Jason).** Recent rows keep Rerun's row menu on right click
(Jason asked for it after the build: the page's own menu opens for the hidden row), have no preview line, and open like the dock (urgent question first). The
open Crew Member is highlighted from the page URL.

**Strings.** English, from `shared/crew-blocks/strings.ts`: `listRecent` "Recent", `listDept` "Dept."
(the page script is English-only today; the phone's translations are not reachable from it).

**Files.** New: `crew-cubed/recent-order.ts`, `crew-cubed/recent-list-script.ts`,
`crew-cubed/conversations-overview.ts`. Edited (ours): `hosted-page-script.ts`, `hosted-page.ts`,
`shared/crew-blocks/strings.ts`, `crew-blocks/register.ts` (uses the shared reader),
`preload/crew-shell`. No new Rerun file hooked.

**Tests.** Unit: `recentOrder` (Chief first, newest first, no conversation last, ties keep dock order,
`chief-of-staff` dropped), the time format, the bridge's sender check. In the app (`verify-in-app`):
switch both ways, a folded Dept.'s Crew Member still listed in Recent, a click opens the right chat,
reload keeps the choice, the Crew HQ split narrows the page without breaking the list.

## B. Pins store in the Crew Cubed service (step 2)

**Spike first (blocking).** The desktop must call the service as the person. The hub session is a
cookie on the hub's origin, which the service's origin never receives. Spike: the main process reads
the access token from the hub partition's session cookie (`session.cookies.get`), sends it as
`Authorization: Bearer`, and re-reads it after a 401 (the page refreshes it). Proved against #86's
`callerOf`. If it cannot be proved, stop and tell Jason: desktop pins could then not follow the person.

**Contract** (`packages/contracts/src/crew-cubed-service.ts`, `/v1`):
- `GET /v1/pins` → `{ pins: string[], version: number }`.
- `PUT /v1/pins` with `{ pins: string[], version: number }` → the saved list and new version, or 409
  `pinsChanged` when the version moved; the client re-reads and re-applies its one change.
- Ids are agent ids only. Chief and Rerun's Chief of Staff (`foreman`, `chief-of-staff`) are never
  stored: Chief is added first at draw time on every device. Unknown ids are kept, never cleaned (an id
  one device does not know may be valid on another). At most 50 ids of at most 64 characters.
- Keyed by hub user id + workspace id: `callerOf` gains `userId` (`me.user.id`). Any member writes
  their own pins.

**Store.** One small key-value store in the service's Vercel project (Upstash Redis or Neon, free
tier). **Jason creates the account and store**; the service reads its URL and token from Vercel
settings. `SERVICE_PAUSED=writes` pauses pin writes too. Service tests run against a fake store.

## C. Phone pins through the service (step 3)

- `usePinnedAgents` reads and writes through the service; the file on the phone stays as the cache
  shown at launch and offline.
- Changes made offline are queued on the phone and replayed (as single add/remove/move) on reconnect.
- First run after the update: union, the store's order first, then the phone's extra ids.
- Phone builds that predate this keep their local pins (the store does not break them).

## D. Desktop pins (step 4)

- Pinned Crew Members drawn above the list in both Recent and Dept., in the person's order. "Pin to
  top" / "Unpin" added to Rerun's row menu (as the face menu adds items) and to our Recent rows' menu.
- The main process reads and writes through the service (token from B's spike), caches per server
  on this computer, queues changes made offline, tells the page script.
- Narrow layout: store pins are written into `rerun:simple-pins:<ws>` (Chief first; the reload rule of
  `chief-pin.ts` stays), and edits there are sent up to the store. The first move is a union with
  that key.

## Order of work (one PR each, stacked)

The service stack (#85 ← #86 ← #87) is open and not ours to change; steps 2-4 pile on top of it.

1. Desktop Recent / Dept. switch and our Recent list. Base `dev`.
2. Spike, then contract + service pins with a version, `userId` on the caller. Base #87's branch.
3. Phone pins through the service. Base step 2.
4. Desktop pins and the narrow layout's mirror. Base step 3.
5. Fixes found reviewing the whole stack, on top.

Docs: `docs/crew-cubed/conversation-order.md` (new, as built), `desktop-app.md`, `mobile-app.md`,
`two-views.md` (D5 superseded), `patch-surface.md`, the service README.

## What Jason must do

- Steps 2-4 need the Crew Cubed service deployed (already pending) and the store created in its
  Vercel project.
- GO for every merge, release or OTA.

## Open questions

1. Chief: always first (today's rule, kept by this draft), or can a person move Chief?
