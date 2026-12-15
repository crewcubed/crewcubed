# [CREW-CUBED] Pinned-face menu (desktop right-click, phone long press)

Status: built 2026-12-14 after two fresh reviews (design, readiness; `docs/egm/2026-12-14_FACE_MENU_REVIEW.md`).
Jason chose "Menu now, strip later": the menu goes on the faces the page already draws; the desktop pinned
strip (D4) is a later step. Code: `src/main/crew-cubed/face-menu-script.ts`; phone: `PinnedGrid.tsx`. Decision D11 of `two-views.md`: "Right-click on a pinned face
(desktop) opens a menu: Open, and Unpin except on Chief; the phone's long-press menu drops Unpin on
Chief." Jason said "Yes, start it" on 2026-12-14. Stack: 4/4 on `feat/template-cubes` (PR 63).

## Where the pinned faces are

- **Desktop.** The faces are the "Pinned" grid of the hosted Home (`SimplePhoneHome.tsx`, Rerun
  Cloud's page, a `ul` of `PinnedDisc` buttons). That Home is drawn only while the page is narrower
  than 768 px (`HomeContent.tsx:85-87`, `FOREMAN_COLUMN_QUERY`): in practice in Crew HQ view, where
  the chat part is narrowed, or a narrow window. In Conversation view at normal width the page shows
  `SimpleWorkspace`, which has no pinned faces at all, so there is nothing to right-click there (the
  pinned strip of D4 would be the answer, not this step). We cannot change that code; the
  desktop app adds to the page through `hosted-page-script.ts`. A disc has no menu today: a click opens
  the chat, and pins are changed only from a coworker's row menu (`CoworkerTile` `actions.pin`), which a
  pinned coworker does not have (it is drawn as a disc, not as a row). The pins live in the page's
  `localStorage` (`rerun:simple-pins:<workspace>`), read once into React state.
- **Phone.** `PinnedGrid.tsx` (Rerun's) already has a long-press menu: Unpin, Details (not on the
  Foreman), Edit. `HomeScreen.tsx` re-pins Chief first on every render (`withChiefPinned`, ours), so
  "Unpin" on Chief does nothing visible: the item is a dead end.

## Decisions

| # | Decision |
|---|---|
| M1 | Desktop: right-click (or the Menu key / Shift+F10 on a focused disc) on a pinned disc opens a small menu: **Open**, then **Unpin** except on Chief. |
| M2 | Phone: the long-press menu on Chief has no Unpin; Details and Edit stay as they are. Other coworkers keep all three. |
| M3 | Unpin on desktop takes effect at once when it can (A), else after a reload the person is told about (B). |
| M4 | New English keys `faceMenuOpen`, `faceMenuUnpin`, `faceMenuUnpinNextLoad` in `crew-blocks/strings.ts`, inlined into the script like `HQ`; `blocksStrings` is English only, so the menu is English on a page in another language. No new phone string. |
| M5 | Until the page script knows Chief (`__crewCubedPinChief` not yet called, `chief` null), the menu shows Open only. |

## Desktop design

The page script gets a `faceMenu` part (a new `face-menu-script.ts` beside `template-cards-script.ts`,
injected the same way):

- **Finding the face.** No label: the grid's `aria-label` is Rerun's translated `phone.pinned`, so a
  label match would miss in 16 languages. A `contextmenu` listener on `document` (capture, registered
  when the script runs, `faceMenuScript()` interpolated next to `${templateCardsScript()}`) takes the
  closest `button` to the target and walks its fiber up at most 4 levels to a fiber whose
  `memoizedProps` hold `agent.id`, `onOpen` and `unseen` (`PinnedDisc`). Found: `preventDefault()` (so
  Electron's own menu, `native.ts:216`, does not open too) and our menu. Not found: nothing changes.
- **The menu.** Drawn by the script, `position: fixed` at the pointer and kept inside the window (down
  to 375 px), styled with the page's tokens (`--popover`, `--popover-foreground`, `--border`), `role="menu"`
  with an `aria-label` of the coworker's name and `role="menuitem"` buttons with a roving `tabindex`.
  Arrows, Home and End move; Enter and Space pick; Escape, Tab, a click elsewhere, scroll, `blur`, or the
  disc leaving the page (checked on each `update()`, `keepFaceMenu`) close it; Escape and Tab give the
  focus back to the disc. The Menu key and Shift+F10 on a focused disc open it at the disc: the script
  handles those keys itself, because macOS sends no `contextmenu` for them.
- **Open.** Clicks the disc's own button, so it opens exactly as a click does (`open()` of the page,
  with its newest-conversation rule).
- **Unpin.** Offered when `chief` is known and the face is not Chief (M5). The workspace comes from the
  page, not the dock: the owner fiber's own pins key is unknown, so the script reads every
  `rerun:simple-pins:<n>` key in `localStorage` and keeps the one whose list equals the pins state found
  below (one match, else B is refused and the menu shows Open only).
  - **A:** walk up from the disc (at most 20 fibers) to the first fiber with no `agent` prop whose hook
    list (`memoizedState`, then `.next`) has a hook with a `queue.dispatch` and a `memoizedState` that
    is a string array equal to that stored pins list and containing this id (`collapsed` is also a
    string array; equality with storage tells them apart). Write storage first (`changePins` is not
    reachable), then `dispatch(next)`. On the next frame, check that the disc is gone; if it is still
    there two frames later, go to B. Every fiber without an `agent` prop up to 20 levels is looked at,
    not only the first. If no such hook is found when Unpin is picked (storage changed since the menu
    opened), the note of B shows.
  - **B:** storage is written already; reload the page with its own session key
    (`crew-cubed:face-menu-reload`), never over a half-typed message, and not within 30 s of its last one. When a reload is not allowed, the
    disc gets a short line "Unpinned, next time the page loads" (`faceMenuUnpinNextLoad`) so nothing
    happens silently.

## Phone design

`PinnedGrid` takes one `onUnpin` for every face, so hiding the item on Chief alone has to happen inside
it. `PinnedGrid.tsx` (Rerun's) gets a new optional prop `chiefId` and wraps its Unpin item in
`coworker.id === chiefId ? null : …`; `HomeScreen.tsx` (already hooked for Chief) passes `chiefId`. Each
changed line carries `// [CREW-CUBED] Chief`. `PinnedGrid.tsx` is newly hooked, so `patch-surface.md`
gets a row and the count row "After face menu | **112** (`PinnedGrid.tsx` newly hooked)".

Known gaps, accepted: while the board loads, `chiefIdOf([])` is null, so Unpin can show on Chief for a
moment (harmless: `withChiefPinned` puts it back); reorder mode (`SortableGrid`) can still drag Chief
out of first place until the next render.

## Tests

- Desktop e2e (`crew-cubed-local-shell.mjs`), page at 700 px wide. The fake page gets a `ul > li >
  button` grid, `__reactFiber$e2e` on each button with `memoizedProps` `{ agent, onOpen, unseen }`, an
  owner fiber whose hook chain holds a `collapsed` string array and the pins state with a
  `queue.dispatch` that re-renders the fake grid, and `rerun:simple-pins:42` seeded with Chief first (so
  `keepChiefFirst` does not reload). Checks: before Chief is known, Open only; then Chief shows Open only;
  another shows Open and Unpin; Unpin removes it from storage and the grid with no reload; a stale
  dispatch (does nothing) falls back to B; Open fires the disc's click; Escape and a click elsewhere
  close; Shift+F10 opens it (the Menu key takes the same path) and Escape gives the focus back; a
  second ignored change within 30 s shows the "next time" note instead of reloading; no menu on a
  button that is not a disc.
- Phone jest: new `apps/mobile/src/components/home/PinnedGrid.test.tsx`, mocking
  `@/components/ui/NativeMenu` as `ChatHeader.test.tsx:15-23` does, plus `AgentBuddy` and `CoworkerAvatar`
  (the jest setup provides the pane size and the strings): with `chiefId`, no Unpin in Chief's menu and
  Unpin in the others'; without it, Unpin everywhere.
- Page script parse test already covers the new part.

## The list rows (2026-12-14, Jason: "Yes, add it")

- **Desktop.** Nothing to add: a coworker row of the hosted list (`CoworkerTile`) already opens Rerun's
  own menu on right-click (`TileMenu`: New conversation, Coworker card, Rename, Share, Duplicate, Save
  as template, Move to Building, Delete), the same as its "⋯" button. Checked live on app.crewcubed.com.
- **Phone.** A long press on a coworker row of Home's list opens a sheet, as the inbox rows do
  (`InboxRow`, `showActionSheet`). Until 2026-12-15 it held only Pin and Details; Jason then asked for the
  desktop's menu ("We need these same options added to mobile for long press"). It now reads, in the
  desktop's order: **New Conversation** (a new thread of that Crew Member), **Crew Member Card**, **Pin to
  top** (or **Unpin**; Chief gets no Unpin, M2), **Rename**, **Move to Dept.** (the workspace's other
  Depts.), **Save as Template** (only for people on the organization's own team, as on the desktop),
  **Delete** (in red, after a confirmation), Cancel. Chief's sheet stops after Pin. Rename and Delete call
  the hub (`renameAgent`, `deleteAgent`); Move to Dept. and Save as Template go through the Crew Cubed
  service (`apps/crew-cubed-service`), whose organization key reaches what the phone's own routes do not.
  Move is for admins; anyone else reads "Only an admin of your workspace can do this." **Duplicate** and
  **Share** are not on the phone: the hub has no route for either that the phone or the service can call
  (the web app does both in server actions), so they stay on the desktop. The menu is
  `crew-cubed-member-menu.ts`; `HomeScreen.tsx` calls it from `rowMenu`, and `CoworkerRow.tsx` (Rerun's)
  only gains an `onLongPress` prop. Swiping the row left still pins or unpins it.
- **Phone, pinned cubes** (Jason, 2026-12-15: "We also need the long press to work the same way for the
  pinned cubes"). A long press on a pinned cube shows the same menu, as the system's context menu with
  icons: New Conversation (plus), Crew Member Card (info), **Unpin** (pin.slash) in place of Pin, **Edit
  Pins** (up and down arrows, to reorder, only with two pins or more), Rename (pencil), Move to Dept.
  (building, a submenu of the workspace's other Depts. for an admin), Save as Template (layers, team only),
  Delete (trash, in red). Chief's cube has no Unpin. `PinnedGrid.tsx` (Rerun's) gains one marked `items`
  prop that Home fills from `crew-cubed-member-menu.tsx`. On iPhone a row of the list opens the same
  menu (Jason, 2026-12-15: "I would much rather prefer" it): the menu takes the row's touches, so a tap
  opens the chat through it and Pin to Top in the menu replaces the swipe. Android keeps the action sheet.

## Not in this step

Drag to reorder on desktop, the desktop pinned strip of D4.
