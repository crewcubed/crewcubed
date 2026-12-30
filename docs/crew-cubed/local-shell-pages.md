# [CREW-CUBED] Local shell pages: Quick Ask, notch island, coworker dock

Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.

## The problem

The desktop app opens three small windows from pages on the hub: `/quick-ask`, `/notch-island` and
`/coworker-dock`. The hub answers 404 for all three on an organization's domain
(`RERUN_ONLY_PATHS` in `apps/ui/lib/brand/host-paths.ts`), and app.crewcubed.com is one. So on
Crew Cubed today the shortcut opens a 404, the island never shows (its page never asks for its view)
and the dock never shows (its page is not at `/coworker-dock`). We cannot change the hub: it is
Rerun Cloud's server.

## The answer

On an organization's server the three windows load pages the app carries itself, from
`rerun-shell://app/` (the shell's own origin, like Crew HQ), instead of the hub's pages.

- What to show needs no hub call. The main window (the hub's web app) already publishes the dock's
  state over IPC (`coworkerDock.publish`): coworkers, moods, pending counts, looks, activity lines,
  notes and the workspace key. `coworker-dock.ts` keeps it; `coworkerDockState()` reads it.
- Clicks that open something go to the main window through the events Rerun's pages already use
  (`coworkerDockOpen`, `coworkerDockOpenNote`, `coworkerDockOpenChat`, `coworkerDockMarkRead`).
  The main window's `CoworkerDockPublisher` handles them as it does for Rerun's own dock.
- Three things need a write to the hub. They go from the main process with the main window's
  session cookie, to routes the hub serves on every domain, and nowhere else:
  - Quick Ask: `POST /api/chat` with `{ agentId, text }` to the coworker named Chief (Crew Cubed's
    install has no Rerun Chief of Staff: `hasChiefOfStaff` is false on a white label). The answer's
    `X-Session-Id` names the new conversation; the body is not read (the run goes on on the engine).
    The main window then opens it (`coworkerDockOpenChat`).
  - The island's Approve / Deny and one-choice answers:
    `POST /api/v1/conversations/{id}/reply`, with the `toolCallId` of the pending request read from
    `GET /api/v1/conversations/{id}/messages` (`findPendingHitl` from `@rerun/contracts`). Anything
    else (several questions, a secret, a spend, an unreadable request) opens in the app.
  - Nothing else. The write helper accepts these two path shapes, POST only, and refuses anything
    else by construction. Campus's `hubGet` stays GET-only. Details below.

## When the local pages are used

When the server is under an organization's brand (`underBrand()`, the brand the main window last
saved for this server), or its host is `crewcubed.com` or a subdomain (before any brand was saved).
Rerun's own server and a self-hosted Rerun keep Rerun's pages. `CREW_CUBED_LOCAL_SHELL=1` or `=0`
forces either: a developer override read at run time, not a feature switch.

## How it hooks into Rerun's code

- `src/preload/crew-shell.ts`: `window.crewShell`. Imported by one top-level marked line of Rerun's
  preload (`src/preload/index.ts`), so it lands in the same sandboxed `index.cjs`. `crew-shell.ts`
  itself exposes the bridge only on `rerun-shell://app` and one of the three paths. No session-wide preload: the window's session is the main window's, which
  also shows the hub and Stripe. The main window already serves the local scheme on that session
  (`prepareSession` → `serveLocalPages`).
- `src/main/crew-cubed/local-shell/`: the page choice, the channels, the hub calls.
  - Every channel is `local`-only and checks the sender's main frame is that exact page. The dock and
    island channels then call Rerun's exported `coworkerDockHandlers` / `notchIslandHandlers`, which
    check the sender is their own window, so `pageReady` and every other effect stay Rerun's.
  - Quick Ask channels call Rerun's exported `hideQuickAsk`, `holdQuickAsk`, `takePendingQuickAsk`.
  - Chief's id is found in the main process, in the published dock state: the first coworker whose
    trimmed, lower-cased name is `chief` (the rule of `chiefSeatOf`), never the Chief of Staff entry.
    No dock state yet (the main window is not on a workspace): the window says to open the app.
- Hub calls (`hub-calls.ts`), with the main window's session (`session.fetch`, its cookie), a 15 s
  timeout, `x-workspace-id` from the dock state's `workspaceKey` when it is a workspace id:
  - `POST /api/chat` `{ agentId, text }`. 200 with `X-Session-Id`: the body is cancelled without being
    awaited and the main window opens the conversation (`coworkerDockOpenChat`). 401: signed out.
    409: Chief is busy. Anything else: failed. The window keeps the text on any failure.
  - `GET /api/v1/conversations/{id}/messages` then `findPendingHitl`. A note without `sessionId`,
    an id that is not a UUID, or a pending kind other than `approval` or one single-choice question
    with 1 to 4 options: the island shows "Open" only.
  - `POST /api/v1/conversations/{id}/reply`: `{ action: 'approve' | 'deny', toolCallId }` or
    `{ action: 'reply', toolCallId, text: <option label> }`. The label must be one the main process
    read; the `toolCallId` is the one it read, never one from the page. 409: already answered.
  - Ids are checked as UUIDs and encoded; the write helper allows those two POST shapes only.
- `src/renderer/{quick-ask,notch-island,coworker-dock}.html`, `src/renderer/src/crew-shell/`:
  React pages mounted through `mount.tsx`. Each coworker is drawn as its picture (a `data:` URL from
  the main process: the local CSP allows `self` and `data:` only) or its cube, see Faces. Words in
  `src/shared/crew-shell/strings.ts`, English only, like Crew HQ's.
- Marked lines in Rerun files (listed in `patch-surface.md`):
  - `quick-ask.ts`, `notch-island.ts`, `coworker-dock.ts`: the `loadURL` line picks the local page.
  - `coworker-dock.ts`: the reveal check also accepts the local dock page.
  - `preload/index.ts`: the import.
  - `electron.vite.config.ts`: the three pages as renderer inputs.
  - `index.ts`: `registerCrewShell()` next to `registerCrewBlocks()`.
  - `coworker-dock-state.ts`: `cleanLook` keeps the coworker's picture (`lookPictureOf`), and its import.

### The island's alert

`island-queue.ts` decides it. The page outlives a switch of workspace: on one the queue starts empty, only what was said since
opens it, and never for somebody who is not in the crew shown. An answer to a Crew Collab room (`[room …]`) shows in the
room, not here, and that tag is taken off every title.

A note opens the island when it arrives or changes (`id@updatedAt` not seen before) and its status
is `awaiting_approval`, `awaiting_question` or `done`. Requests first, then finished runs, one at a
time; a request leaves once it no longer waits. Notes already there when the page opens never open
it. A finished run folds away after 7 s unless the pointer is on the island; dismissing or opening
it marks it read. A dismissed request stays waiting in the app.

## What v1 does and does not do

- Quick Ask: a text field. Enter asks Chief in a new conversation and opens it; Esc closes. The text
  is trimmed and cut at 4,000 characters; empty text sends nothing. The voice
  shortcut opens the same field (no recording in v1: a local page has no microphone grant). No Chief
  on the workspace: the window says so and offers to open the app.
- Notch island (Mac): drawn as Rerun's island (`apps/ui/components/desktop-shell/notch-island`),
  with CSS springs in place of `motion`. At rest, the wings beside the notch: up to three faces of the
  crew at work, waiting or stopped on the left, and the count of who waits (or a dot while someone
  works) on the right. Under the pointer: one line per coworker (up to three, whoever waits first) with
  what they are doing and for how long, and an "Ask Chief" field with the Quick Ask shortcut. A new
  request or a finished run opens it on its own. An approval gets Deny (⌘N) / Allow (⌘Y), a
  one-choice question its options (⌘1–⌘4), anything else "Open in Crew Cubed"; Esc or × folds it
  away and the request stays waiting in the app. The shortcuts work only while the pointer is over
  the request.
- Coworker dock: glued to the screen edge, as Rerun's rail. A grip on top drags it along the edge
  (Rerun's `coworkerDock.resize`, its height kept) and a double click folds it to a tab with the count
  of what waits and an arrow. Under the grip, the inbox ("All notifications", the same count), then
  each coworker with its mood and pending badge, then "+" (New coworker; hidden when the workspace
  says why it cannot add one, `createBlockedReason`). The inbox opens Rerun's "All coworkers" card,
  drawn with the kit's own `InboxRow`: a click opens the note in the main window, "Open in Crew
  Cubed" opens the first note's coworker. The right-click menu (hide this coworker, show in dock,
  collapse, move to the other edge, hide dock) is Rerun's own native menu.
  Not in v1: the chat card inside the dock, drag to reorder, drag across to the other edge, resize,
  the "N need you above / below" markers. Those stay Rerun's only.
- Faces: on Crew Cubed a coworker wears its picture, or else its cube agent, never Rerun's buddy nor
  initials. The cube is the one saved in its look (picked on the phone, or set from its template card), else the one hashed from
  its id, the same as the phone's (`crew-cubed-cubes.ts`; the PNGs in `resources/crew-cubed/cubes/`,
  read by `src/main/crew-cubed/cubes.ts`, also used by Crew HQ). The dock and the island sit under `CoworkerPortraitsProvider`; the main
  process fetches each picture the web app published (`look.image`, kept in the dock state by one
  marked line in `coworker-dock-state.ts`) through the main window's session and hands it over as a
  128 px `data:` URL, cached with Crew HQ's (`crew-blocks/pictures.ts`).

## Checks

- `pnpm --filter rerun-desktop ts-check`, `test`, `build`; `node scripts/crew-cubed-sync.mjs --check`.
- Unit tests: page choice (brand, `crewcubed.com`, `evilcrewcubed.com`, `rerun.build`, override);
  the write helper refuses other paths, non-UUID ids and `..`; the pending-request reading (none,
  approval, one question, several, a secret); the Chief rule; the sender check refuses another page.
- A dev run against app.crewcubed.com with a separate data folder: the three windows show.
