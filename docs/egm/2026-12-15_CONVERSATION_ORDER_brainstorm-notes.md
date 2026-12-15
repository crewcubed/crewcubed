# [CREW-CUBED] Conversation list: most recent order and pins — brainstorm notes

Status: EGM brainstorm, step 1 (questions to Jason). Nothing built. Added by Crew Cubed to its fork
of Rerun (AGPL-3.0-only); not part of Rerun.

## The ask (Jason, 2026-12-15)

In the desktop app's Conversation view, the list should also be orderable by most recent, not only
grouped by Dept. People should be able to pin the Chief and other Crew Members at the top. The phone
gets the same behaviour.

## What exists today (read from the code on origin/dev, 51d3604d5)

**Phone (`apps/mobile`): most of this already exists.**
- A Recent / Dept. switch (`useGroupMode.ts`, `'recent' | 'box'`), set in the Preferences sheet
  (`PreferencesSheet.tsx`). Recent orders the coworkers by their newest conversation
  (`recentCoworkers` in `components/home/board.ts`).
- Pins: a "Pin" action on each row, pinned coworkers in a grid at the top (`PinnedGrid.tsx`), kept in
  a file on the phone, per workspace (`usePinnedAgents.ts`), and reorderable. Chief is pinned first by
  our rule (`config/crew-cubed-chief.ts`).

**Desktop, narrow window (Rerun's "Home" layout, `SimplePhoneHome.tsx`):** the same Recent / Box
switch and pins, kept in the page's own storage (`rerun:simple-pins:<workspace>`,
`rerun:simple-grouping:<workspace>`). `chief-pin.ts` already writes Chief first there.

**Desktop, normal window (Rerun's sidebar, `SimpleSidebar.tsx`):** grouped by Box (Dept.) only, in
the order the Dept.s were made, no Recent order, no pins. This is the gap.

**The constraint.** That sidebar is Rerun's hosted page: we cannot change its code, only add to it
with our page script (`hosted-page-script.ts`), as we already do for "Crew HQ first" (CSS `order`)
and the face menu. Each row shows a short time ("3m", "2h", "4d") of its newest conversation; that
is the only recency the page shows us without reaching into its data.

## Weak points found so far

1. Recency on desktop is coarse if read from the row's time label: two cubes both at "2d" cannot be
   ordered against each other from the label alone. Reading the page's own data (its Supabase call)
   would be exact but breaks the day Rerun changes it.
2. Pins are per device today: the phone keeps its own, the desktop page keeps its own. "Pin on the
   desktop, see it on the phone" needs a store both can reach; Rerun has none for pins, so it would be
   ours (the Crew Cubed service now in review, PRs 85-87, is the only candidate).
3. A pinned strip drawn by our script inside Rerun's sidebar breaks when Rerun reshapes the sidebar;
   the hosted-page e2e only catches it after a sync.
4. "Conversations" may mean the cubes (one row each) or the conversations inside a cube. The code
   today lists cubes; the conversations of one cube are listed in its chat.

## Open questions for Jason

See the session; answers are written back here.

## Answers (Jason, 2026-12-15)

- **Q1 "Conversations":** one row per Crew Member, newest first. Not the conversations inside a cube.
- **Q3 Pins across devices:** yes, a pin made on the desktop shows on the phone. Jason: build this only
  if pins follow the person across devices.
- Q2 (phone as it is) and Q4 (Chief unpinnable or not): not answered yet.

## What the cross-device condition costs (checked 2026-12-15)

- Rerun keeps no per-person setting we can write: its `/api/v1` has no preferences route, and the
  hosted page keeps pins in the browser only. The phone keeps them in a file on the phone.
- Our Crew Cubed service (PRs 85-87) has no storage: it checks the caller with the hub and calls the
  hub's organization API. It is not deployed (Vercel project, key and DNS wait on Jason).
- So shared pins need: (1) the service deployed, and (2) a small store added to it, keyed by
  person + workspace. A new store is a new account or resource, so it is Jason's call (fence).
- **Pins belong to each person** (Jason, 2026-12-15): one person's pins never change what a teammate
  sees. Stored per person + workspace.
