# Drift report: Crew HQ (2026-12-15)

Branch `feat/crew-hq-2d` at 6716a7640. Three fresh read-only checkers, one per doc group, against
`packages/contracts/src/crew-cubed-hq*.ts`, `apps/desktop-app/src/renderer/src/crew-blocks/hq/`,
`apps/mobile/src/components/hq/` and `apps/mobile/src/components/templates/`. Docs fixed in place; code
untouched. No builds or tests were run (another process was running checks).

## crew-hq.md

Code-side drift (open, needs code or Jason's call):

- **Phone list missing** (answer 8). The phone has no list (search, Needs you, pending count), and the
  as-built notes do not say it was dropped. Build it, or Jason confirms Home's Conversation view stands in.
- **Guest rank ignores pinned Crew Members** (answer 7). `guestsByRank` ranks Executive Suite, then
  `workedAt`, then desk order; `HqDirectorInput` has no pinned field and the phone stage passes no pins.
- **Chief's Dept. not called "Chief's Office" on the phone** (answer 3). `HqScreen.tsx` labels use
  `signOf(room)` and the Dept. sheet title uses the hub name; Home's sections are not relabelled.
- **No Chief of Staff: web app opens at the root**, not at that Dept. (answer 9), `openWebApp` in
  `HqScreen.tsx`.
- **Art size**: Goal 10 says under 300 KB; desktop art is 444,933 bytes and `hq-art.test.ts` allows
  450 KB. Jason's call. The doc's check row now says 450 and marks this open.
- **No phone driver test** for transform/opacity-only and reduced motion. Doc now says so; add a test
  if wanted.

Fixed in the doc:

- Phone new hires are built (`Stage.ts` runs `hqNewHires`): removed "no new-hire walk-in" (header,
  Deferred, the accepted differences), the Good read cell, `hqNewHires` "on both apps", New hire "both apps".
- 21 to 20 ambient scenes; phone art 556 KB to about 430 KB; "about nineteen" to 27 poses.
- Anchor-id test replaced with what `hq-art.test.ts` checks; desktop draws every character (only the
  phone skips off-screen ones).
- Added: any structure change (`planeKey`) ends every scene with no walk-back; hire drop and 2-minute
  expiry; the elevator car as an extra; bystanders must be on screen; ambient pick order.
- Stale names: `hasChiefOfStaff` to `chiefOfStaff`, `events` to `handoffs`, `react-native-svg` now only
  sky and decor, SVG art row marked superseded.

## crew-hq-numbers.md

- `--view 3d` and `motion.ts` were removed with the 3D town: marked as history. Fixed.

## two-views.md

- Phone wide-window layout has no switch and no Crew HQ (D3 and "Wide windows"): fixed.
- "Rising chat" WebView plan marked deferred.
- Patch list: `electron.vite.config.ts` unchanged, `HomeScreen.tsx` has several `Crew HQ` lines, only
  `packages/contracts/src/index.ts` was newly hooked: fixed.
- `register.ts:271` line number dropped.
- Not changed (plan text): `ViewsFile` lists `pins`; today it holds `view` and `divider` (20 servers,
  400-char keys). Pins come with step 3.

## patch-surface.md

- Counts recounted with the doc's own command: `origin/dev` 117 (was 118), this branch 118 (was 119).
  Fixed.
- Table missing 4 modified files: `packages/contracts/src/index.ts`, `apps/mobile/jest.resolver.js`,
  `WidgetSync.tsx`, `WidgetSync.test.tsx` (052643262). Rows added.
- `HomeScreen.tsx` row now names the Crew HQ switch and body; `_layout.tsx` has two marked lines;
  `coworker-dock.ts` row no longer carries the menu.ts/index.ts sentence. Fixed.

## mobile-app.md

- `.maestro/` does not exist (stale from Rerun's README, also in `apps/mobile/README.md:84`): reworded.
- `react-native-worklets` named; Template library section added pointing to
  `phone-template-library.md`.

## phone-template-library.md

- "One marked line per hook" to two per hooked file. Fixed.
- Pictures and per-worker tools apply to any template, not only Core Crew; the prefix strip is on the
  card only. Doc now says what the code does. UNSURE whether the detail header should also strip the
  prefix (web parity).
- Category chips ordering and hiding; the read's file and its two rules; the library is kept in memory
  per app run (no refetch until restart unless an error). Documented. UNSURE whether the stale library
  is intended.

## Code fixes (2026-12-15, after the report)

Jason's answers applied in code, with tests; docs updated to match.

- **Phone list built.** `apps/mobile/src/components/hq/HqList.tsx` and `list.ts`: a list button beside
  the chip swaps the building for search, New Dept., "Needs you" with the pending count (Home's inbox
  count), Dept. actions on each heading and a row per Crew Member. The filter and "Needs you" rules moved
  from the desktop's `list.ts` into `packages/contracts/src/crew-cubed-hq-list.ts` (`hqNeedsYou`,
  `hqFilterList`), used by `CampusList.tsx` and the phone. Tests: `crew-cubed-hq-list.test.ts`,
  `list.test.ts`, the list case of `HqScreen.test.tsx`.
- **Pinned guests.** `HqDirectorInput.pinned`; `guestsByRank` ranks Executive Suite, recent work, pinned,
  desk order. The phone passes Home's pins; the desktop has none to pass. Test in
  `crew-cubed-hq-director.test.ts`.
- **"Chief's Office" on the phone.** Signs, character labels, the Dept. action sheet and Home's by-Dept.
  sections (`hqDeptWords`, `withChiefsOffice`); the instruction to the Chief of Staff keeps the hub name.
- **No Chief of Staff.** The web app has no Box address and the hosted app cannot change, so Rename and
  Delete open it on the Dept.'s first Crew Member (`?agent=`, `deptWebAppQuery`); New Dept. and an empty
  Dept. open its start. Documented as the nearest the hub allows.
- **Phone driver test.** `driver.test.tsx`: only `transform` and `opacity` are animated, and reduced
  motion moves no one. It caught the hand-held prop animating `top`; now `translateY`.
- **Art.** Goal 10 now says under 450 KB (444,933 B), Jason having asked for awe-level art. No art cut.
- **Templates.** The detail header drops `Core Crew ·` (`templateTitle`); the list has pull-to-refresh.

Checks: contracts build and `crew-cubed-hq` vitest (97), desktop ts-check and tests (233), campus tsc and
vitest (99), sync `--check`, mobile tsc, mobile Jest (only the 6 known `chat-pages.test.tsx` failures),
desktop build: all pass. `e2e/crew-blocks.mjs` fails on one line twice in a row: after `minimize` the
page reports `paused: false` (no timer, no animation, no mover). This change touches no pause code; it
needs a look on its own.
