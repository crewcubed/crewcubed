# Drift report: template cards (2026-12-14)

Fresh reviewer (egm-codebase-details) against `docs/crew-cubed/template-cards.md` and the code of the
step. Design review before it: 4 blockers (dock state has no templateId, a click does not install,
the phone would re-cube old coworkers, desktop and phone could pick different cubes), all resolved in
the design (name-only pick, seen list, writes after a minute from the agent list).

## Found and fixed

- Doc named `cubeForName` and `__reactProps$`; now `cubesForTemplate` / `cubesForNames` and the fiber walk.
- Tie rule, duplicate names, past-40 reuse, zero-coworker templates, per-workspace first sight, the
  minute restarting: written in the doc.
- A picked cube could be overwritten when the list's look failed to parse: both writers now check the
  look read just before saving.
- Long names overlapped the line under them: one line, smaller past 12 characters. The saying is
  capped at two lines; `+N` moved off the second cube; a missing cube picture draws nothing; the badge
  redraws when the coworker names change.
- Stale lines in two-views.md (D13, D14, cube faces), desktop-app.md, local-shell-pages.md and the
  cubes.ts header now name the template cube.

## Kept

- The phone's timer keeps the token it was set with (a minute); not cleared on sign-out.

Checks after the fixes: contracts 14 tests, desktop ts-check clean, 226 + 178 tests, build, e2e
local shell 32 ok (template cards, the writer), crew-blocks e2e, phone tsc and data tests 174.

## Core Crew cards (T6), second pass

Fresh reviewer on the Core Crew step. Fixed: the doc and code now agree on picture addresses
(`https://`, `/coworker-images/`), the four-cube layout (two by two), `+N` moved off the fourth cube,
the card redraws when a worker's picture changes, "no library picture (`look.image`)" is said exactly,
the desktop's unreadable-look case and the e2e path are in the doc, the writers' headers name the
picture skip. A test now parses the whole page script (`test/crew-cubed-hosted-page-script.test.ts`)
after a regex inside the template literal broke every card at once. Checks: contracts 15, desktop
227 + 178, ts clean, build, e2e local shell 33 ok, phone tsc + data 174.
