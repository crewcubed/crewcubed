# [CREW-CUBED] Order of the Conversation list (Recent | Dept.) and pins that follow the person

Design: `docs/egm/2026-12-15_CONVERSATION_ORDER_design_draft.md` (revision 2), reviewed in
`docs/egm/2026-12-15_CONVERSATION_ORDER_review_report.md`. Jason (2026-12-15): one row per Crew Member,
newest first; pins belong to each person, per workspace, and follow them across devices.

| Step | What | Status |
|---|---|---|
| 1 | Desktop: **Recent \| Dept.** switch on the wide Conversation list | merged (#92) |
| 2 | Crew Cubed service (service.crewcubed.com): `/v1/pins` per person and workspace | merged (#94), deployed |
| 3 | Phone: pins through the service | planned |
| 4 | Desktop: pinned strip, Pin / Unpin, reorder, through the service | built |

On the desktop's wide list, pins follow the person (step 4). The phone, and the desktop's narrow
layout (Rerun's own Home pins), still keep their pins per device until step 3 and a later mirror.

## Step 4: pins on the desktop

- A **Pinned** strip sits at the top of the wide list, in both Recent and Dept.: Chief first, always,
  then the person's pins in their order, drawn as round faces like the phone's (Jason, 2026-12-15): a
  muted disc with a thin ring around the cube and the name below, wrapping onto more lines (four fit
  across the sidebar). A click opens the chat; a right-click (or the Menu key) on a face opens the page's
  own row menu, with Unpin in it. Chief is never stored as a pin; a pin of a Crew Member this
  workspace no longer lists stays stored and is not drawn.
- Each face, and each row of the Recent list, wears the picture the Crew Member wears in the page's own
  rows: its look's picture (`look.image`, from the picture library or uploaded), else its cube. Before
  2026-12-15 they wore the cube picked from the look's eyes and mouth, so a Crew Member with a library
  picture showed another colour in its pin than in its row (Jason's report).
- **Pin to Top** / **Unpin** is added to the page's own row menus (right-click and the "…" button),
  after Crew Member Card. Not on Chief nor the Chief of Staff.
- Editing in the strip: drag a face sideways to reorder, **Alt with an arrow key** on a focused face moves
  it, the round **×** on a face's corner on hover (always shown on touch screens) unpins. Chief has no ×,
  no drag and no Unpin.
- In a narrow window the page shows its phone layout, where Rerun's own round pins apply (per device);
  the strip is not drawn there.
- The main process (`desktop-pins.ts`) reads `/v1/pins` when the workspace is first shown and each time
  the main window gets focus, then tells the page what to draw. A change shows at once and saves in
  order; on 409 it reads the newer list and applies the change on top of it, up to 3 tries; on any
  other failure it reads the stored list again and shows that.
- The service is reached as the person: the hub's Supabase access token, read from the main window's
  `sb-<project>-auth-token` cookie (`accessTokenOf`), sent as Bearer with `x-workspace-id`. The service
  answers only for `app.crewcubed.com` (or `CREW_CUBED_SERVICE_URL` when set); on another hub, no strip.
- A read never replaces a newer saved list (it is kept only when its version is not older). When the
  first read fails (offline, signed out), there is no strip and no Pin to Top until a later read works.
  A 51st pin is ignored (`PINS_MAX` is 50). Changes still waiting when the workspace switches are dropped.
- Pin to Top goes only into the menu of the row it was opened for: a right-click, or the row's "…"
  button by pointer or keyboard; never into another dropdown of the page.
- Not built: no offline queue (a save made offline is dropped and the stored list shows again), and no
  mirror with the narrow layout's `rerun:simple-pins:<ws>`.

Files: `pins-model.ts` (change, rows, token, service address), `desktop-pins.ts` (main process),
`pins-script.ts` (strip and menu item in the page script), IPC `crew-cubed:page:{pin,unpin,order-pins}`.
Tests: `apps/desktop-app/test/crew-cubed-pins.test.ts`.

Checked in the running app (2026-12-15, Jason's workspace): Pin to Top from the right-click menu
(Scott) and from the "…" menu (Aaron); after a restart of the app the pins came back from the service
(the first real saves through the store's compare-and-set); Alt+Up, drag and × all saved; the test
pins were then removed, leaving Chief only.

## Step 2: pins in the Crew Cubed service

- `GET /v1/pins` answers `{ pins, version }` (`{ pins: [], version: 0 }` before the first save).
  `PUT /v1/pins` takes `{ pins, version }`, where `version` is the one the device read, and answers the
  saved list with `version + 1`. When another device saved since, it answers 409 `pinsChanged` and
  stores nothing: the device reads again and applies its one change on top.
- Any member of the workspace reads and writes their own list; the caller is checked with the hub as for
  every call (`callerOf`, its `userId` and `workspaceId`), and a workspace that is not Crew Cubed's is
  refused.
- A save keeps each id once, in its order, and drops `foreman` and `chief-of-staff` (`cleanPins`).
  At most 50 ids of at most 64 characters. Chief is not stored by the clients: each device puts Chief
  first when it draws the pins.
- The store is the Upstash Redis of the service's Vercel project (free plan, `iad1`, added by Jason on
  2026-12-15), key `pins:v1:<workspaceId>:<userId>`. A save is one compare-and-set script on the store,
  so two devices saving at once cannot both win. When the store does not answer: 503
  `storeUnavailable`. `SERVICE_PAUSED=writes` pauses saves.
- The desktop calls the service with the same Supabase access token the phone sends: the hub's
  `sb-<project>-auth-token` cookie (in two parts) in the window's session holds it. Checked by cookie
  name on 2026-12-15; step 4 proves the call from the app.

## Step 1: Recent | Dept. on the desktop

The wide list of the main window (Conversation view at normal width) is Rerun's hosted sidebar
(`SimpleSidebar.tsx`), grouped by Dept. only. We cannot change that code, so the desktop app adds to it:

- A switch **Recent | Dept.** after the list's heading ("Crew"). The choice is kept in the page's
  `localStorage` under `crew-cubed:list-order:<workspace>`; the default is `dept`, the page as it is.
- In Recent, our own list sits in place of the Dept. sections, which are hidden by CSS
  (`[data-crew-cubed-order="recent"] [data-crew-cubed-dept]`). One row per Crew Member: cube picture,
  name, the waiting count of the hub's overview, and the age of the newest conversation
  (`now`, `5m`, `2h`, `3d`, `4w`). A Crew Member in a folded Dept. is listed too.
- Order (`recentOrder`, `recent-order-model.ts`): Chief first, then the newest conversation first, then
  those with none; equal times keep the dock's order. Rerun's Chief of Staff (`chief-of-staff`) keeps
  its own tile and is not listed.
- A click opens the Crew Member the way the coworker dock does (`IPC_EVENTS.coworkerDockOpen`), so a
  waiting question comes first. Our rows have no preview line, and no row is highlighted: the page's
  address does not say which chat is open.
- A right click on a row (or the Menu key, Shift+F10) opens the page's own row menu at the pointer: New
  Conversation, Crew Member Card, Rename, Share, Duplicate, Save as Template, Move to Dept., Delete
  (Jason, 2026-12-15: "Do not lose these options on right click"). The script finds the page's hidden
  row for that Crew Member through React's props (`agent.id`, read with `fiberOf` of the face menu) and
  gives it the right click; the actions open the workspace's dialogs, so they work while the row is
  hidden. A Crew Member of a folded Dept. has no row drawn: its Dept. opens for the menu and folds again
  once the menu closes.
- The page draws only what it found: the finder wants `aside > nav[aria-label]` with an `h2` in the row
  above and labelled Dept. sections holding their fold button. When the page drew something else (its
  narrow Home under 768 px, a reshaped sidebar after a Rerun sync), nothing of ours is drawn and the
  Dept. list stays. `test/crew-cubed-recent-order.test.ts` reads Rerun's sidebar source to catch a sync
  that reshapes it.

### Where the data comes from

Only the main process reads the hub (`recent-order.ts`):

- Who is listed: the dock state the main window publishes (`onDockState`), the last one per workspace.
- When they last talked: `GET /api/v1/agents/conversations`, read with the window's session through
  `conversations-overview.ts`, the same read Crew HQ uses (`crew-blocks/register.ts`). The Recent order
  listens to every answer, so Crew HQ's reads keep it fresh; Crew HQ does not listen to the Recent
  order's reads.
- When: only while the page shows Recent (the page says `dept` when it shows the Dept. list or finds no
  wide list), at most once every 30 s, failed reads included: on a dock change, and on a 30 s timer
  while the window is visible and not minimized (a window covered by others counts as visible). A
  failed read keeps the last order.
- The rows go to the page as `window.__crewCubedRecent({ workspace, rows })`; the page answers through
  `window.crewCubedPage` (`preload/crew-shell.ts`): `open(agentId)` and `listOrder(order)`. The main
  process answers only the main window's page on the server's own origin (`isMainPage`), and sends
  rows only to that page.

The page script draws on the next animation frame, as the rest of `hosted-page-script.ts` does: a
window covered by others gets no frames and draws once it is seen again.

### Files

`src/main/crew-cubed/recent-order-model.ts`, `recent-order.ts`, `recent-list-script.ts`,
`conversations-overview.ts`; edits in `hosted-page-script.ts`, `hosted-page.ts`,
`crew-blocks/register.ts`, `preload/crew-shell.ts`, `shared/crew-shell/channels.ts` and
`shared/crew-blocks/strings.ts` (`listOrder`, `listRecent`, `listDept`, `listWaiting`). All of them are
Crew Cubed files: no Rerun file is touched, so `patch-surface.md` is unchanged.

### Checked in the running app (2026-12-15)

On app.crewcubed.com with a dev build: the switch draws; Recent lists the same 11 Crew Members as the
Dept. view, Chief first, then newest first; a folded Dept.'s members stay listed; a click on Scout
opened Scout's chat; Dept. brings the sections back; a reload keeps Recent; at 420 px wide nothing of
ours is drawn; right-clicking Scott's row opened the page's menu (8 items) and Crew Member Card opened
his card; right-clicking Scout, in the folded Marketing Dept., opened the same menu and Marketing folded
again after it.
