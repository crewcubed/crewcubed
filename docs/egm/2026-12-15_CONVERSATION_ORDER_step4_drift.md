# Drift check, step 4 (desktop pins), 2026-12-15

Fresh reviewer, docs (`conversation-order.md`, `two-views.md` D4/D5, `desktop-docs.md`) against the code of step 4.

Fixed:
- A failed save while offline left the unsaved pin drawn: `load()` now redraws even when its read fails.
- A slow read could replace a newer saved list: a read is kept only when its version is not older.
- Pin to Top could act for the row of an earlier right-click (the "…" menu opened by keyboard) and could be added
  to unrelated dropdowns: the row is now also taken from the keyboard, cleared when no menu is open, and the item
  goes only into a context menu or the dropdown of a row's "…" button.
- Alt+Up / Alt+Down lost focus after the first move: the moved row gets focus back after the redraw.
- D4 still described a strip across the window: now says how it was built. desktop-docs gives the 50-pin limit.
- conversation-order.md now names the cases the reviewer found missing (first read fails, 51st pin, workspace
  switch drops waiting changes).

Left (nits): drag marks flicker between a row and its button; `orderPins` takes any array length (at most 50 pins
are kept); `CREW_CUBED_SERVICE_URL` is not checked for https (a developer setting only); a Crew Member renamed
"Chief" after being pinned stays in the stored list. No tests for the save queue in `desktop-pins.ts` (Electron
main process); it was checked in the running app instead.

All fixes checked again in the running app: keyboard "…" menu pins the right row, two Alt moves in a row, no item
in the workspace menu, no failed save in the log.
