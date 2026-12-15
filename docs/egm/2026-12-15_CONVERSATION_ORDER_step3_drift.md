# Drift check, step 3 (phone pins), 2026-12-15

Fresh reviewer, docs (`conversation-order.md` step 3, `two-views.md` D5, `desktop-docs.md`, `patch-surface.md`)
against the code of step 3.

Fixed:
- A read landing while a change was on its way wrote the old list back over the phone's (the change looked undone
  until the next read): the engine now keeps the changes in flight and shows them on top of any read.
- After an offline change, the phone's whole list was saved over the stored one, dropping pins this phone does not
  list (a reorder on the phone only names the Crew Members it shows): the phone now keeps the unsaved changes
  themselves (at most 200, in the mark file) and replays them on top of the saved list.
- An unpin made before the first read was lost at the first merge: unsaved changes are replayed after the merge.
- Marks were per workspace while the service keeps pins per person: on a shared phone one person's unsaved changes
  could land on another's list. Marks, engines and the sign-in they use are now per person and workspace.
- Chief's own id could be saved as a pin from a phone file older than the Chief lock: `useServicePins` leaves it out.
- Pinning the Chief of Staff sent a save that changed nothing (and bumped the version): no-op changes send nothing.
- The sync ran again on every token refresh: it now runs on sign-in, on opening Home and on coming back to the front.

Left (nits): after a save the phone's list is not refreshed from the answer (documented); `live.set` runs during
render (harmless, idempotent).

Tests: `apps/mobile/src/data/crew-cubed-pins-sync.test.ts`, 8 cases (first merge, Chief of Staff kept on the phone,
409 replay, offline replay keeping unknown pins, changes before the first read, a change during a read, no-op save,
nothing to save).

Not checked in the running app: the iOS development build fails on this Mac (Swift concurrency error inside
`expo-modules-jsi`, after the dev script's scheme name `crewcubed` was patched by hand to `CrewCubed`; both are
outside this change). Three build failures in a row, so stopped per the repo's rule.
