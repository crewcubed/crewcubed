# Drift report: cube faces (D8, D14)

Run 2026-12-13 23:51 PST against the uncommitted tree on `feat/cube-faces` (HEAD 78aa54b55). Read only;
this file is the only write.

## Summary

The docs and the code agree on the rule: a picked cube is saved in the look as `material: 'knit'` plus
eyes + 17 × mouth, the hashed cube (FNV, salt 7, same 40 names in the same order) stays the default, a
picture wins, the phone picks (New coworker, cube sheet), the desktop shows the same cube in the dock,
the island, the pinned faces and Crew Campus. The patch-surface count (111, none newly hooked) is right.

Twelve drift items: four doc statements the code does not match (function names, `hashUnit` move,
"pictures.ts does not change", "newly hooked"), one behaviour gap (Crew Campus still draws Rerun's buddy
while a picture loads), two stale doc lines outside the cube section, one stale user doc, and four
smaller wording or omission items.

## Drift found

1. **`docs/crew-cubed/two-views.md:305`**, function name and signature.
   Doc says `cubeIndexOf(look, agentId)`. Code (`packages/contracts/src/crew-cubed-cubes.ts:33`) is
   `cubeIndexOf(look, idHash)`: the caller hashes the id with `hashUnit(agentId, CUBE_SALT)`.
   The doc also omits the exported `pickedCubeIndex` (line 23) and `CUBE_SALT` (line 17).
   Fix: doc.

2. **`docs/crew-cubed/two-views.md:307`**, function name.
   Doc says `lookWearing(look, index)`. Code exports `lookWearingCube` (`crew-cubed-cubes.ts:39`), which
   also clamps the index to 0–39.
   Fix: doc.

3. **`docs/crew-cubed/two-views.md:325`**, `hashUnit` move not done.
   Doc says the FNV `hashUnit` moves to `@rerun/contracts` and both old places re-export it. Code: it
   still lives in `packages/ui/src/iso-grid/iso.ts:117` and `apps/mobile/src/components/buddy/look.ts:28`;
   contracts has none. `src/main/crew-cubed/cubes.ts` imports it from `@rerun/ui/iso-grid/iso`, the
   phone's `cubes.ts` from `./look`. Two copies remain.
   Fix: doc (drop the bullet, or say "two copies, kept in step by salt 7"), or code if the single copy is
   still wanted (it would touch two Rerun files and add hooks).

4. **`docs/crew-cubed/two-views.md:334`**, "pictures.ts do not change".
   Code: `apps/desktop-app/src/main/crew-blocks/pictures.ts` gains `pictureFailed(address)` (used by
   `forWindow`), and a comment change.
   Fix: doc.

5. **`docs/crew-cubed/two-views.md:336`**, "a newly hooked file in patch-surface.md".
   `electron-builder.config.ts` already carried Crew Cubed lines at HEAD (15 marks), and
   `patch-surface.md:23` rightly says "none newly hooked".
   Fix: doc (two-views; patch-surface is right).

6. **`docs/crew-cubed/two-views.md:331-333`** with `desktop-app.md:162-163` ("Crew Campus does the
   same", "never Rerun's buddy"), loading behaviour in `forWindow`.
   Doc says an agent without a loaded picture becomes kind `cutout` with its cube. Code
   (`crew-blocks/register.ts:147-150`): an agent whose picture address is set but still loading gets
   `pictureUrl: null`, kind `buddy`, so Crew Campus draws Rerun's buddy (`campus/model.ts:59` skips
   `buddy` tiles) until the picture arrives. Only no-address and failed pictures get the cube. The
   comment at line 140 says so; the docs do not.
   Fix: code (give the cube while loading too, then swap to the picture) if "never Rerun's buddy" is the
   rule; else doc.

7. **`docs/crew-cubed/two-views.md:331`**, `crewPictures()` scope.
   Doc: cube "for coworkers with no picture address". Code (`local-shell/register.ts:68-71`): any
   coworker whose picture did not load (no address, failed, or timed out after 15 s) wears its cube.
   Fix: doc.

8. **`docs/crew-cubed/two-views.md:183`**, stale outside the cube section.
   "Pinned strip: faces (picture or initials, ...)". Pinned faces come from `crewPictures`, which now
   always gives a cube.
   Fix: doc ("picture or cube").

9. **`docs/crew-cubed/patch-surface.md:42`**, stale message key.
   Row says the packs gain the cube hint and "Open on the web". Code
   (`apps/mobile/src/config/crew-cubed-messages.ts`): `openWeb` is gone; the texts are `cubeHint`
   (reworded), `pickCube` and `saveFailed`.
   Fix: doc.

10. **`docs/crew-cubed/desktop-docs.md:33`** (the Crew Cubed user page for the desktop app), stale.
    "one buddy per coworker, wearing the look you gave it on the board". On Crew Cubed the dock shows
    the coworker's picture or its cube, never a buddy.
    Fix: doc (pre-existing wording, now plainly wrong).

11. **Smaller wording / omissions in `two-views.md`:**
    - `:87` D14 says the cube "is picked in the apps"; only the phone picks (desktop picking is out of
      this step, as `:337` says). Fix: doc ("on the phone").
    - `:317` "a row of cubes": `CubePicker.tsx:15` wraps all 40 into rows (a grid, like the sheet).
      Fix: doc.
    - `:320` cube sheet: the code first reads the saved look (`fetchSavedCoworkerLook`, falling back to
      `hashedLook`) and saves `lookWearingCube` of that, so colour, sticker and pictures are kept
      (`CoworkerCubeSheet.tsx:47`). Not in the doc. Fix: doc.
    - `:324` says `AgentBuddy` and `CubeFace` call `cubeIndexOf(look, id)`; they call the phone's
      `cubeOf(agentId, look)` (`cubes.ts`), which wraps it. Fix: doc.

12. **`docs/crew-cubed/two-views.md:313`** "A saved picture still wins over the cube everywhere", one
    exception. `AgentBuddy.tsx:77` takes the picture from a `look` prop when one is passed; the cube
    sheet passes `triedCube(...)` (no picture) while saving (`CoworkerCubeSheet.tsx:73`), so a coworker
    with a library picture briefly shows the tried cube in the sheet's preview, then its picture again.
    The picker is also offered to such a coworker though the pick will not show (the hint says so).
    Fix: code (keep `worn.picture` when the tried look has none) or doc (note the preview).

## Clean

- Encoding: `material: 'knit'`, index = eyes + 17 × mouth; 17 eyes × 5 mouths verified in
  `coworker-look.ts`; out-of-range and unmarked looks fall back to the hash (contracts test covers
  round trip, colour and sticker kept, hash fallback, past-the-last).
- Same hashed cube as before: salt 7 and the 40 names in the phone's old order, so existing coworkers
  keep their cube (`cubes.test.ts` checks the hashed fallback and the preview).
- New coworker: random first pick (`new-coworker.tsx:67`), sent in the create request's `look`
  (`:98`), preview by `triedCube` so the cube does not change after create.
- Cube sheet: no web browser any more, saves with `setCoworkerLook` then reloads the board; error alert
  on failure.
- Chief: the look entry (`coworker/[id]/index.tsx:161`) is not gated, so Crew Cubed's Chief can wear a
  picked cube, as the doc says; the dock/island/pinned Chief goes through the same `crewPictures` rule.
- Desktop dock, island, pinned faces: `crewPictures` adds the cube from `src/main/crew-cubed/cubes.ts`
  (bundled PNGs as `data:` URLs, CSP-safe); `local-shell-pages.md:117-123` and `desktop-app.md:162`
  match.
- Crew Campus: no-picture and failed-picture agents become kind `cutout` with the cube (apart from
  item 6).
- `electron-builder.config.ts` packs `resources/crew-cubed/cubes/*.png`; the 40 PNGs are present.
- e2e (`crew-cubed-local-shell.mjs`): Max wears Atlas (round + smile = 1 + 17 = 18 = Atlas), Ava
  wears a hashed cube, the island shows a cube, no buddy drawn; the old initials checks are gone.
- `patch-surface.md:23`: 111, none newly hooked; the four Rerun files touched already carried marks.
- "What still shows initials" (`two-views.md:340-344`): Rerun's hosted page only; accurate.

## Resolution (2026-12-14)

- 1–5, 7, 8, 11: design doc corrected (function names, `idHash`, `hashUnit` stays where it is in each app, `pictureFailed`, electron-builder already hooked, failed pictures, pinned strip, grid, saved look read first, `cubeOf`).
- 6: kept in code on purpose (a picture still loading keeps Campus's placeholder instead of flashing a cube); the doc now says so.
- 9: patch-surface word note updated.
- 10: `docs/crew-cubed/desktop-docs.md` now describes faces as picture or cube.
- 12: fixed in code: the cube sheet's preview keeps a library picture while saving.
