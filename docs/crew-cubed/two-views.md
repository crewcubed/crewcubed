# [CREW-CUBED] Two views: Conversation and Crew HQ

Superseded in part, 2026-12-14, by `docs/crew-cubed/crew-hq.md` (Crew HQ, the 2D living office): the 3D
town; D2 (the chat as a rising sheet on the phone: deferred); D9 (no list in the view: the list stays);
the Phone section's WebView plan; steps 4 and 5 of the order of work; D12's word "Building" (now
"Dept."). Where the two disagree, crew-hq.md wins. Since Crew HQ step 4 (2026-12-15) the 3D town and
three.js are deleted and the view is called **Crew HQ** everywhere a person reads it; this document
says Crew HQ where it said Crew Campus, and its 3D-only parts are struck or marked as history.

Status: rev 3, 2026-12-13. Step 2 (desktop Crew HQ view, then called Crew Campus view) is built: see "What is built", which wins
where the plan below differs. The rest is a plan, reviewed once by two fresh readers (design,
readiness), their findings folded in. Decisions marked **Jason** were made by Jason on 2026-12-13.
Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.

## Goal

The desktop app and the phone app each offer two views of a workspace, with a switch that is always
visible:

1. **Conversation view**: what exists today (coworker list and chat).
2. **Crew HQ view**: Crew HQ with the selected coworker's chat beside it.

Plus, on desktop, a strip of pinned coworkers like the phone's.

## Why we build it ourselves

Rerun's web app has a board view and a switch (`apps/ui/lib/workspace-view.ts`), but
`resolveWorkspaceView` answers `'simple'` whenever the workspace belongs to an organization
(`context.organization`), and hides the switch: "the board is Rerun's signature, so it never shows
there". Crew Cubed's workspaces are organization workspaces on Rerun Cloud, and that page is served by
Rerun, so we cannot turn it on. Our board is Crew HQ (`apps/desktop-app/src/main/crew-blocks/`,
`src/renderer/src/crew-blocks/`), today a `WebContentsView` laid over the main window's chat area,
with no chat of its own.

## What is built

The second view is called **Crew HQ** on screen (Jason, 2026-12-13: not "Board"); the code still
names it `board` inside (`CrewView`, the views file), as the rest of this design does.

**Step 2, desktop Crew HQ view and the switch (2026-12-13, uncommitted until Jason's GO).** As built,
where it differs from the plan below the plan is wrong and this section is right:

- The switch lives in a bar of its own (`src/main/crew-blocks/bar.ts`, page `crew-bar.html`): a
  256 px view centred in the title-bar band, floating 6 px under the top edge in full screen. It uses
  Crew HQ's preload and channels (`crew-blocks:view`, `:set-view`, `:drag-divider`, event
  `crew-blocks:event:view`), not the crew-shell ones. It shows whenever the main page has published
  its crew. No pinned strip yet.
- Crew HQ view is Crew HQ's view (`crew-blocks/window.ts`) placed right of the chat's part, with the
  main page narrowed by `enableDeviceEmulation` (`narrowMainPage` / `restoreMainPage`), applied again
  on every layout (resize, full screen, page load). The window is never resized by us.
- Both parts have a least width (chat 360 px, Crew HQ 320 px), so the window splits from 680 px
  wide, not 720. Narrower, Crew HQ lies over the chat as before, with its list and "Back to chat".
- **Beside the chat Crew HQ is the building alone (Jason, 2026-12-13): its list panel is not shown**,
  the chat's own list is the list. So there Crew HQ's search, "New Box" and "Requests waiting on
  you" line, and its spoken hand-off announcements, are not available; they are when it lies over
  the chat. (The 3D-era case "where the computer cannot draw 3D" went with the 3D town.)
- A cube click opens the chat beside the building. There is no agent card in any layout (Jason,
  2026-12-15, crew-hq.md answer 15): over the chat a click opens the chat in the main window and Crew
  HQ gives way. "Go to the main window" from a Dept. card goes back to Conversation view.
- The view and the divider are kept per server in `crew-cubed-views.json` (`views-store.ts`, model in
  `src/shared/crew-blocks/views.ts`); Crew HQ view comes back at the next sign-in when the page first
  publishes its crew. The menu item is "Crew HQ", ⌘⇧B.
- In the chat's narrow layout the page lists coworkers by Box in the order the Boxes were made; the
  script we add to the hosted page (`hosted-page-script.ts`, `hqFirst`) draws the Box named Crew HQ
  first (Jason, 2026-12-13). It is drawn with CSS `order`, the page's elements are not moved, so the
  Tab order still follows the page's own. Desktop app only; the phone app's list is unchanged.
- Chief is pinned first on the desktop app's Home as on the phone (Jason, 2026-12-13). The rule (find
  Chief by its name, put it first) moved from the phone into `packages/contracts/src/crew-cubed-chief.ts`.
  The hosted page keeps its pins in its own storage (`rerun:simple-pins:<workspace>`, Rerun's key in
  `apps/ui/lib/workspace-view.ts`) and reads them once: `chief-pin.ts` tells the page script who Chief
  is, and when Chief is not first the script writes the right pins and loads the page again (at most
  once in 30 seconds, never over a half-typed message). So unpinning Chief, or the first sign-in,
  costs one reload. A Rerun sync that renames that key silently stops it: the hosted-page e2e checks it.
- One Rerun file is hooked by this step: `packages/contracts/src/index.ts` (one marked export line).
- Checked with Jason signed in: full screen and back keeps the split; the divider drags; no console
  errors. Not checked yet: page zoom, the offline page, Rerun's in-app browser, Windows and Linux.

## Decisions (Jason, 2026-12-13)

| # | Decision |
|---|---|
| D1 | Desktop Crew HQ view: the **real app chat on the left**, Crew HQ on the right. Not a chat rebuilt by us. |
| D2 | Phone Crew HQ view: Crew HQ fills the screen; tapping a cube raises that coworker's chat as a sheet from the bottom (half height, full height, swipe down to dismiss). |
| D3 | A two-button switch, **always visible** in both views, on desktop and phone (except the phone's wide-window sidebar layout, which has no switch). ⌘⇧B also toggles on desktop. Each device remembers the last view; a new install starts in Conversation view. |
| D4 | Desktop: a **strip of pinned coworkers** across the top of the window, next to the switch, Chief locked first. Click opens that chat in either view; right-click pins or unpins; drag reorders. As built (2026-12-15, [conversation-order.md](conversation-order.md) step 4): the strip sits at the top of the wide Conversation list, not across the window, and Crew HQ shows none. |
| D5 | Pins are per device and per workspace, as on the phone (`usePinnedAgents.ts`: "no column, no route"). Desktop and phone pins do not sync. Jason (2026-12-15) wants pins to follow the person: the phone (step 3) and the desktop's wide list (step 4) do since [conversation-order.md](conversation-order.md); the desktop's narrow layout still keeps its own per device. |
| D6 | Desktop Crew HQ view: when the chat part is narrower than 768 px, Rerun's page showing its phone layout (list and chat as separate screens) is fine. No 768 px minimum. |
| D7 | Phone: pinned faces show in Conversation view only, not over Crew HQ. |
| D8 | A coworker with no saved picture wears a cube, never initials, on desktop as on the phone (asked 2026-12-13; see "Cube when there is no picture"). |
| D9 | Desktop Crew HQ view shows no list panel in Crew HQ: the building alone, the chat's list is the list. |
| D10 | Everything built on desktop is also built on the phone. |
| D11 | Right-click on a pinned face (desktop) opens a menu: Open, and Unpin except on Chief; the phone's long-press menu drops Unpin on Chief. Built: `face-menu.md` (desktop faces exist only on the page's narrow Home). |
| D12 | "Box" becomes "Building" everywhere Crew Cubed controls the words (desktop page, phone, Crew HQ, docs), only where it means a group of coworkers (Jason confirmed the word, 2026-12-13). English first (Jason, 2026-12-14), then the 16 other languages: `building-rename.md`, `building-languages.md`. |
| D13 | Template cards are redrawn with our cubes, tools still shown (the Crew badge, one cube per coworker: template-cards.md); a coworker without a picture wears a cube, never "?" or initials, on desktop and phone. |
| D14 | The cube a coworker wears is picked on the phone (or set from its template card, template-cards.md T3) and saved in its look, as `material: 'knit'` plus the cube's number in eyes and mouth; the hashed cube stays the default (Jason, 2026-12-13: "Save in its look"). |

## Desktop

### Layout

- **Conversation view**: the main page fills the window as today. Crew HQ is hidden.
- **Crew HQ view**: the window is split at a divider. Left: the chat (Rerun's hosted app). Right: the
  Crew HQ view. Crew HQ bounds come from the divider; the sidebar probe (`crew-blocks/window.ts`
  `SIDEBAR_PROBE`) stays for a window too narrow for both, where Crew HQ lies over the chat:
  `x = round(divider × contentWidth)`, `y = top`, `width = contentWidth − x`, `height = contentHeight − top`,
  `divider` a fraction clamped so the chat is at least 360 px and Crew HQ at least 320 px. Under a
  window width of 680 px Crew HQ view shows Crew HQ only and a cube opens the chat in Conversation view
  (today's behaviour). The divider is dragged from a 6 px handle on Crew HQ's left edge.
- **Top strip**: a `WebContentsView` of the local page `crew-bar.html` (`rerun-shell://app/`, on Crew
  Crew HQ's preload and channels, `crew-blocks/bar.ts`) holding the switch, and later the pinned strip.
  Shown whenever the main page has published its crew.

### Where the top strip sits (to prove in the spike)

The title-bar band (`TITLE_BAR_HEIGHT`, 28 px on macOS, 32 px elsewhere, `main-window.ts:20`) is the
page's only window-drag region (`apps/ui/app/globals.css` title strip), holds the traffic lights at
x 12 on macOS and the caption buttons' overlay on Windows and Linux, and is 0 px tall in full screen.
So the strip:

- covers only the middle of the band: it starts after the traffic lights (macOS inset 80 px) and stops
  before the caption overlay (Windows/Linux inset 140 px) and before the page's own top-right buttons;
  everything in it that is not a button is `-webkit-app-region: drag`, so the window still drags there;
- in full screen floats as a 32 px pill at the top centre over the page (the band is gone), so the
  switch stays visible (D3);
- is hidden on the offline page and the server picker, where there is no workspace.

If the band proves too small for a usable pinned strip (faces under 22 px), the fallback is a band of
our own, 40 px, under the title bar, taken from the page by the same mechanism that fits the page
into the left part.

### Fitting the hosted page into the left part (the main risk)

The chat is the `BrowserWindow`'s own `webContents`; it cannot be given smaller bounds than the
window, and the page sizes itself from the viewport (`DETAILS_BESIDE_QUERY`, `maxViewportRatio`,
fixed dialogs), so CSS injected into it cannot narrow it. Crew HQ is a view above the page, so nothing
of the page can ever draw over Crew HQ. Two candidates, tried in this order in a spike **before
anything else is built**:

1. **Emulated viewport**: `webContents.enableDeviceEmulation({ screenPosition: 'desktop',
   viewSize: { width, height }, ... })` on the main page, Crew HQ placed over the freed right part. The
   page sees a narrower viewport and its own responsive layout applies.
2. **A second view of the app**: in Crew HQ view, a second `WebContentsView` in the same session loads
   the hub at real left-part bounds, over the main page. No emulation; costs a second live page, which
   would also publish dock state (the spike measures whether that double publishing is harmless or
   must be muted) and loses the main page's scroll position and draft when switching views.

The spike passes for a candidate when, signed in on app.crewcubed.com, in Crew HQ view:

- composer and messages are fully visible and usable in the left part, and clicks land where drawn;
- the page's menus and dialogs open inside the left part, none cut by Crew HQ;
- it holds through window resize, entering and leaving full screen, page zoom (`attachPageZoom`),
  a page reload, and the offline page coming and going;
- Rerun's in-app browser view (`in-app-browser.ts`, bounds = page rect × zoom) lands in the left part;
- leaving Crew HQ view restores the page exactly (candidate 1: emulation off; candidate 2: the second
  view destroyed, the main page as it was).

**Spike result, 2026-12-13 (candidate 1, signed in on app.crewcubed.com, throwaway script, nothing
merged):** the page took the left part as its viewport at 60 % (1021 px: sidebar and chat) and 42 %
(714 px: phone layout), the composer stayed inside it, nothing overflowed sideways, it followed a
window resize once emulation was applied again, a real click focused the composer, and turning
emulation off restored the full width. Not yet covered: page zoom, full screen, a reload, the offline
page, Rerun's in-app browser. Jason (same day): menus opened fine and
text was sharp; after full screen and back the window was too large. The script widened the window by
160 px (1701 to 1861, wider than his screen) and did not re-apply emulation on full screen, so this
is not yet a finding against emulation: step 2 re-applies on `enter-full-screen` / `leave-full-screen`
and never resizes the window, and full screen and back is a named check there. Candidate 1 is
the working choice; candidate 2 is tried only if one of those fails.

If neither passes, stop and bring Jason the choice: Crew HQ-only view with the chat one click
away (today), or our own chat panel (rejected in D1).

### Selecting a coworker

A click on a cube selects it (the highlight stays) and opens its chat in the left part through
`coworkerDockOpen`. In Crew HQ view `openAgent` (`crew-blocks/register.ts`) no longer calls
`hideCampus()`, and the rule "any click in the main page hides Crew HQ" (`window.ts` `onInput`)
applies only outside Crew HQ view. There is no `AgentCard` (removed 2026-12-15): a Crew Member's
actions are done from the main app's own Crew list.

Crew HQ does **not** follow the page in v1: `CoworkerDockState` (`packages/contracts/src/desktop-shell.ts:202`)
does not name the open coworker and its publisher is Rerun's hosted page. The highlight shows what
was last picked in Crew HQ or in the pinned strip, and clears when the person opens someone else from
the page's own list only if the spike finds a dependable signal (the page's URL on
`did-navigate-in-page`); otherwise it simply stays until the next pick.

### The switch and the pinned strip

- Switch: two segments, "Conversation" and "Crew HQ", the active one filled. Menu: the existing Crew
  Crew HQ item in the Window menu (`menu.ts`, hook already there) becomes "Crew HQ" with ⌘⇧B, a
  check mark when on (not built yet). No new menu hook.
- Pinned strip: faces (picture or cube, `CrewPortraits`, pictures through
  `local-shell/register.ts` `crewPictures`), mood ring and pending pip as in the dock. Chief first and
  not removable. Overflow scrolls sideways. Click opens the chat (`coworkerDockOpen`). Right-click a
  face: Unpin. Pinning: the dock's own page (`crew-shell/coworker-dock.tsx`, ours) gets a "Pin to top"
  entry on a long press / secondary click handled in the page before Rerun's native menu (Crew HQ has
  no agent card to carry a Pin button since 2026-12-15). Rerun's native dock menu (`coworker-dock.ts`) is not touched. Drag to
  reorder within the strip.

### State and storage

One Crew Cubed-only file, `crew-cubed-views.json` in `userData`, written by a new
`src/main/crew-cubed/views-store.ts` (Rerun's `settings.ts` is not touched):

```ts
type ViewsFile = {
    view: Record<string /* server origin */, 'conversation' | 'board'>   // default 'conversation'
    divider: Record<string /* server origin */, number>                  // 0.25–0.75, default 0.42
    pins: Record<string /* arrangementKey(server, workspaceKey) */, string[]>  // ≤ 50 ids, ≤ 20 workspaces
}
```

Cleaning follows `coworker-dock-arrangement.ts` (string ids ≤ 100 chars, deduplicated, capped; oldest
workspace dropped). Ordering is `withPinned` from `@rerun/contracts`.

The "Chief first" rule (find Chief by the install's description, then by his name; put him first) is one file both apps import:
`packages/contracts/src/crew-cubed-chief.ts`, exported from `packages/contracts/src/index.ts` (one
marked line, the hooked Rerun file). The phone, `local-shell/model.ts` and `crew-blocks/data.ts` import it.

IPC as built for the switch: Crew HQ's own channels (`src/shared/crew-blocks/channels.ts`):
`crew-blocks:view`, `:set-view`, `:drag-divider` and the event `crew-blocks:event:view`. The pinned
strip, when built, adds `pin`, `unpin`, `reorder`, `open(agentId)` there. Crew HQ gets `setSelected` and `pin` on its existing bridge (`shared/crew-blocks`).

### Windows and lifecycle

- Crew HQ is a singleton on `getMainWindow()` (`crew-blocks/register.ts`), so Crew HQ view and the strip
  belong to the main window. A window from New Window (`openNewWindow`) is Conversation view only in
  v1 and has no strip.
- At launch the main window opens in the remembered view once the page has loaded and published a
  dock state; before that, Conversation.
- Sign-out, a change of server, the offline page: Crew HQ view is left (the page restored), the strip
  hidden; the remembered view is kept for the next sign-in. A workspace switch keeps the view and
  swaps the pins to that workspace's.

### Data

Nothing new from the hub. The strip reads what the main window already publishes for the dock
(`coworkerDockState()`); Crew HQ keeps its own GET-only reads.

## Phone

- **Switch**: the two segments at the top of the home screen, above the pinned grid in Conversation
  view and floating over the Crew HQ in Crew HQ view (no pinned faces there, D7). Remembered per device in
  `apps/mobile/src/components/home/useHomeView.ts`, the same file-store pattern as
  `usePinnedAgents.ts` (`Paths.document/home-view/<workspaceId>.json`).
- **The 3D town on the phone**: struck (2026-12-15, Crew HQ step 4). The plan was to show the 3D town in
  `react-native-webview` from a single-file build of the desktop renderer; the 3D town and three.js are
  deleted, and the phone gets Crew HQ as a native screen instead (`docs/crew-cubed/crew-hq.md`, steps 5
  to 7).
- **Rising chat** (deferred, see `crew-hq.md` Non-Goals; written for the struck WebView plan): a sheet built with `react-native-reanimated` and `react-native-gesture-handler`
  (both present; no new native module, so it ships over the air). Three stops: hidden, half (Crew HQ
  visible above, `inset` moving the camera so the selected cube stays in view), full. The sheet's drag
  handle and header take the pan gesture; the Crew HQ WebView keeps its own touches above the sheet;
  the message list scrolls inside and only pulls the sheet down from its top.
- **The chat inside the sheet**: Crew Cubed's Chief is an ordinary coworker, so every coworker uses
  `CoworkerChat` (never `ForemanChat`), with `sessionId={null}` opening the coworker's General as the
  home list does. `CoworkerChat` is a routed screen today and needs an embedded mode, the phone's
  biggest Rerun-file change:
  - back (`layout/useChatBack.ts`: `router.back()`) → an `onClose` prop lowers the sheet;
  - a new conversation (`chat/useConversationPages.ts:84`: `router.setParams`) → kept in the sheet's
    own state when embedded;
  - the header's safe-area top padding (`chat/ChatHeader.tsx`) → none when embedded;
  - the keyboard lift (`chat/ConversationPane.tsx`) → the sheet goes to full and the pane lifts by the
    keyboard height only.
  One `embedded` context read by those four places, each a marked line.
- **Wide windows**: struck. The sidebar layout has no switch and no Crew HQ (`crew-hq.md`, Non-Goals).
- The WebGL fallback is gone with the 3D town: Crew HQ draws no WebGL.

## Cube when there is no picture (D8, D14)

### What was wrong (2026-12-13)

The phone's New coworker screen drew a cube from a temporary id (`new-…`); once the coworker existed
its real id hashed to another cube, so the cube changed after it was picked. The cube sheet sent the
person to the web to change it, and the desktop showed initials. Rerun's hub only lets the web set a
coworker's real picture, out of the organization's library (`wearCoworkerImageAction`), so neither app
can save a picture.

### The rule (D14, Jason 2026-12-13: "Save in its look")

The cube a coworker wears is kept in the look the hub already stores for it, written in the three
fields every client gets back unchanged in the agent list: `material: 'knit'` marks a picked cube, and
the cube's number is `eyes` + 17 × `mouth` (17 eyes × 5 mouths = 85 places for 40 cubes).

Why not the sticker (first draft): `GET /api/v1/agents` takes the sticker out for any client without
an `x-rerun-client` header past Rerun's own `MOBILE_*_STICKER_BUILD` (`legacy-client.ts`
`withoutSticker`), which is every desktop request and, depending on Rerun Cloud's settings, our phone
builds too; it also turns a free colour into one of the eight hashed colours. Eyes, mouth and material
reach every client as saved.

Every Crew Cubed workspace is a white label one, where a coworker never shows its buddy, so Rerun's
code never draws those eyes or that mouth. A look the hub hashes for a coworker nobody dressed has no
material, so an undressed coworker is never read as a picked cube. (In a workspace that is not white
label, Rerun's look editor could set `knit`; the coworker would then wear the cube those eyes and mouth
point at, harmless.)

- `packages/contracts/src/crew-cubed-cubes.ts`: `CUBE_NAMES` (the 40 names, in the phone's order),
  `pickedCubeIndex(look)`, `cubeIndexOf(look, idHash)` (the picked cube when the look carries one,
  else `idHash`, which each app computes as `hashUnit(agentId, CUBE_SALT)` with the FNV hash it
  already has (`@rerun/ui/iso-grid/iso` on desktop, `components/buddy/look.ts` on the phone), so existing coworkers keep the cube the
  phone already shows them), and `lookWearingCube(look, index)` (the look to save: eyes, mouth and
  material set, colour and sticker kept; picture fields are the hub's and it keeps them).
- Existing coworkers: the phone shows the same cube as before; the desktop, which shows initials today,
  starts showing that same cube.
- Each app bundles the 40 images itself: the phone in `assets/images/cubes/` (as today), the desktop in
  `resources/crew-cubed/cubes/` (packed beside the tray icons).
- A saved picture still wins over the cube everywhere.

### Phone

- **New coworker**: a grid of the 40 cubes under the name to pick from (a random one picked first); the pick is
  sent inside the `look` of the create request, so the coworker is born with it: no second write, and
  the cube never changes after the pick.
- **Cube sheet** (coworker card → look): the grid of 40 cubes, tap to wear: it reads the saved look first (`fetchSavedCoworkerLook`), sets the cube on it and saves it with the existing
  `PATCH /api/v1/agents/{id}` (`setCoworkerLook`, `apps/mobile/src/api/coworker.ts`), then the board is read again. No more web browser.
  Crew Cubed's Chief is an ordinary coworker, so it can wear a picked cube too (the hub refuses a look
  only on Rerun's own Chief of Staff, kind `foreman`, which Crew Cubed does not show).
- `AgentBuddy`, the widgets' `CubeFace`: `cubeOf(agentId, look)` (`components/buddy/cubes.ts`, over
  `cubeIndexOf`); the phone's `BuddyLook` already carries eyes, mouth and material.

### Desktop

- The main process hands a cube as the picture of every coworker without one, read from the bundled
  PNGs as a data URL (`src/main/crew-cubed/cubes.ts`): in `crewPictures()` (dock, island, pinned
  faces) for coworkers with no picture address or whose picture failed, and in Crew HQ's `forWindow`
  (`crew-blocks/register.ts`): an agent with no picture address, or whose picture failed
  (`pictureFailed` in `pictures.ts`), wears its cube as kind `cutout`, drawn full size with no frame.
  While a picture is still loading, Crew HQ keeps its placeholder rather than flash a cube first. The
  renderer and `data.ts` do not change.
- `electron-builder.config.ts` packs `resources/crew-cubed/cubes/*.png` beside the tray icons (one more
  entry on its `files` line; the file already carried Crew Cubed lines, so nothing newly hooked).
- Picking a cube on desktop is not in this step (the New coworker dialog is Rerun's page); a cube
  picked on the phone shows on desktop at the next agent list. Since template cards, the desktop also
  saves one: the cube of a new coworker's template card (template-cards.md T3).

### What still shows initials

Rerun's hosted page (sidebar, chat header, settings) draws initials for a coworker without a library
picture: its code is not ours. Only a picture from the organization's library, set on the web, shows
there.

## Rerun files touched (patch surface)

Already hooked, reused without a new line where possible: `menu.ts` (the Crew HQ item, re-labelled by
our own code), `index.ts` (`registerCrewBlocks`/`registerCrewShell`), `electron.vite.config.ts` (unchanged: the `crew-bar` page is added by `crewShellPages` in
`crew-cubed-vite-plugins.ts`), `apps/mobile/.../HomeScreen.tsx` (marked `[CREW-CUBED] Crew HQ` lines:
the switch, the choice and the native `HqScreen` body).

As built: only `packages/contracts/src/index.ts` (marked export lines) was newly hooked. The planned
list below was not needed: `packages/contracts/package.json` is unchanged, the embedded-mode hooks wait
for the deferred step 5, and `main-window.ts` needed none. Planned:

Newly hooked, each one marked line `// [CREW-CUBED] two views`, each a new row in `patch-surface.md`:

- `packages/contracts/package.json`: the `./crew-cubed` export.
- `apps/mobile/src/components/layout/useChatBack.ts`, `chat/useConversationPages.ts`,
  `chat/ChatHeader.tsx`, `chat/ConversationPane.tsx`: the embedded mode.
- `apps/desktop-app/src/main/main-window.ts` **only if** the spike's winning candidate needs a hook
  there (emulation applied on the window's own events from our code needs none).

## Words

Desktop: `src/shared/crew-blocks/strings.ts` (English only, like Crew HQ's other words). Phone:
`apps/mobile/src/config/crew-cubed-messages.ts`.

## Order of work (stacked PRs)

1. **Spike** (throwaway branch, not merged): fitting the page into the left part, and where the top
   strip sits. Go / no-go with Jason, signed in.
2. Desktop: views store, top strip with the switch, Crew HQ view split, selection opens chat.
3. Desktop: pinned strip, pin from the dock and from Crew HQ, the shared Chief rule.
4. ~~Phone: Crew HQ bundle in a WebView, the switch, the snapshot adapter.~~ Struck: replaced by Crew HQ's
   phone steps (crew-hq.md, steps 5 to 7).
5. ~~Phone: `CoworkerChat` embedded mode and the rising sheet.~~ Deferred (crew-hq.md, Non-Goals).

Checks per step: unit tests for the pure parts (new `test/crew-cubed-views.test.ts` for bounds,
store cleaning and pins; `test/coworker-dock-arrangement.test.ts` and
`test/crew-cubed-local-shell.test.ts` kept green; `apps/mobile/src/config/crew-cubed-chief.test.ts`
moved with the rule); e2e `e2e/crew-blocks.mjs` (it finds the Crew HQ view by URL) and
`e2e/crew-cubed-local-shell.mjs` extended for Crew HQ view, the strip and pins;
`scripts/crew-cubed-sync.mjs --check`; a signed-in look with Jason; the EGM drift check.

## Not in this work

Syncing pins between devices; pins inside Rerun's own sidebar; Crew HQ following the chat opened from
the page's list (unless the spike finds a dependable signal); Crew HQ view in a second window; editing
the Crew HQ from the phone; a Windows/Linux visual check beyond the shared code paths.

## Open questions

- Q1 (spike): is the title-bar band big enough for the pinned strip, or do we take a 40 px band of our
  own?

**Fix: the switch took no clicks (2026-12-16, 0.13.16).** Jason: "when I click "Crew HQ" nothing happens". The main page's title-bar band is a drag region, and on macOS the drag region of the page under the bar won over the bar's no-drag switch: a click started a window drag and never reached the bar (the bar logged no pointer event at all). "Conversation" only seemed to work because, with Crew HQ open, the click landed on the main page, which closes Crew HQ. The hosted page now carries a no-drag hole as wide as the bar at the top centre (`main/crew-cubed/bar-hole-script.ts`, `BAR_WIDTH` shared in `shared/crew-blocks/views.ts`); it takes no pointer events itself, so the page under it works as before. Checked with real clicks in the dev build: both buttons switch views, and the menu item Window → Crew HQ (⌘⇧B) works as before.
