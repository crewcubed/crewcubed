# [CREW-CUBED] Chief's gold star, and a Chief a workspace may rename

* **Date:** 2026-12-16. **Status:** built on branch `feat/chief-star`; not merged, not released.
* **Ask (Jason):** "People are asking me if they can change the name and image of Chief. I have no problem
  with that but can we star Chief or something everywhere so he always stands out?"
* **Decided (Jason, 2026-12-16):** a gold star badge on his picture and a star before his name; the apps
  find him by the description the install gives him, then by his name.

## Who Chief is

`packages/contracts/src/crew-cubed-chief.ts` `chiefIdOf(coworkers, knownId?)`:

1. `knownId`, while that Crew Member is still listed (the desktop's learnt id, below);
2. else the first whose description is `CHIEF_DESCRIPTION`, compared trimmed, spaces squeezed, any case. It is
   the text `biz-in-a-box/core-crew/skill/install_chief.py` gives every Chief; the two must stay the same;
3. else the first named "Chief".

A rename keeps 1 and 2. Rewriting his description loses 2: he is then found by name, or not at all.

The phone's agent list carries descriptions, so the phone needs nothing else. The desktop's dock list does
not (it comes from the hosted page), so `apps/desktop-app/src/main/crew-cubed/chief-identity.ts` reads the
hub's `/api/v1/agents` once per workspace, and again when its Crew Members change, and keeps Chief's id
(`knownChiefId`). Crew HQ's own read teaches it too. Pins, Recent, the hosted page's pin, the local shell
pages and the dock use it, and redraw when it is learnt (`onChiefLearnt`). A failed read leaves the name rule.

## The star

`CHIEF_STAR` (★) in `CHIEF_STAR_COLOUR` (#f5b301), white on gold on a picture, gold before a name.

| Where | Desktop | Phone |
|---|---|---|
| Pinned strip / pinned grid | badge + star (`recent-list-script.ts`, `pins-script.ts`) | badge + star (`PinnedGrid.tsx`) |
| Recent list / Home rows | badge + star (`recent-list-script.ts`) | badge + star (`CoworkerRow.tsx`) |
| Crew dock | badge (`crew-shell/coworker-dock.tsx`, `CoworkerDockView.chiefId`) | (no dock) |
| Crew HQ list | badge + star (`CampusList.tsx`) | (no list rows drawn) |
| Crew HQ building | star over his head (`hq/Character.tsx`) | star over his head (`hq/Character.tsx`) |
| Chat header | (Rerun's screen, below) | badge + star (`chat/ChatHeader.tsx`, by `role`, the hub's description) |

The star is drawn only; screen readers hear "Chief" after a name of the workspace's own (phone
`chiefLabel`, desktop `chiefStar` strings). Rerun's Chief of Staff, where a workspace has one, is HQ's Chief
and wears the star in HQ.

Pinned or not, Chief keeps the star: the pinned strip, the pinned grid and its reorder mode all draw it.

## Not covered

- Rerun's own screens inside the desktop's hosted page (its board, its chat header) are Rerun's code: no star.

Rerun files newly touched: `apps/mobile/src/components/chat/ChatHeader.tsx` (and its test), marked lines only.

## Chief's cube, for anyone to pick (Jason, 2026-12-16)

- **The cube list:** `CUBE_NAMES` gains `'Chief'` at index 40, after the 40 cubes.
- **No face changes:** `HASHED_CUBES` (40) keeps the id hash on the first 40, so no undressed Crew Member changes face. Template word matching (`CUBE_WORDS_BY_INDEX`) and the phone's new Crew Member screen keep to those 40 as well, so Chief's cube is only ever picked, never handed out.
- **The art:**
  - It is `chief.png` cut to 256 px.
  - Copies are in `apps/mobile/assets/images/cubes/chief.png` and `apps/desktop-app/resources/crew-cubed/cubes/chief.png`.
  - Its Crew HQ body is the Chief of Staff's, in both `cube-bodies.json` files.
  - Its arms and legs are the existing `chief` ones.
- **Phone:** the cube picker (`CubePicker.tsx`) lists it last.
- **Desktop:** pictures are picked from the organization's library, which already holds a copy of Chief, and Crew HQ draws that copy as Chief (`libraryCubes.ts`).

A Crew Member wearing Chief's cube is not Chief: the gold star still follows the install's description.
