# Cubes instead of initials in the hosted page [CREW-CUBED]

Status: design, 2026-12-14. Follows two-views.md D13 ("a coworker without a picture wears a cube, never
"?" or initials") and template-cards.md (cube by coworker name).

## What Jason saw

Three places of the desktop app still show Rerun's look: the template library's "Use cases" (each
card's small circle, and the big picture at the top of a use case), New coworker ("What's my name?":
the big "?" and the "?" over each idea under "Or start from one picked for you"), and "Name your new
Building" (a "CS" circle). All three are the hosted web app (`app.crewcubed.com`), which the desktop
shows; the phone has none of them (no template library, no ideas, no Building creation; its New
coworker screen already shows the cube picker, two-views.md D14).

## Why they look like that

In a white label workspace, Rerun draws a coworker that has no picture as `CoworkerPortrait`
(`packages/ui/src/inbox/CoworkerPortrait.tsx`): a brand-coloured disc with its initials
(`PortraitFace`, a `span.bg-brand.font-semibold`, no `img`). It is reached through `AgentBuddy`
(any coworker), and through `Orb` for the Chief of Staff (`ChiefOfStaffPortrait`, initials "CS"). A
coworker that does not exist yet has no name, so its initials are "?". The use case's big picture is
`TemplateDetailMedia`, an `aspect-video` frame holding `TemplateBoardPreview`, which the template
card script (only `aspect-[1200/630]` frames) does not reach.

## Decisions (Jason, 2026-12-14)

| # | Decision |
|---|---|
| P1 | Every initials disc of the hosted page shows a cube instead, in the desktop app (the rules below). |
| P2 | New coworker: the cube follows the name typed (the template cards' matcher on that one name); before any name, a cube drawn from the dialog's preview id. Each "picked for you" idea shows the cube of its name. |
| P3 | A coworker created in the desktop's New coworker dialog keeps that cube: saved in its look as a pick, so the mini's checker gives it the matching picture and every screen agrees. |
| P4 | The use case's big picture is the same Crew badge as the template cards. |

## Which cube (P1)

The page script (`portrait-cubes-script.ts`, a part of `hosted-page-script.ts`) finds each disc
(`span.bg-brand.font-semibold.absolute.inset-0` with no `img` of Rerun's) and asks React's tree for
the props above it, one walk (up to 30 levels) per rule, in this order; the first rule that answers wins:

1. Props with an `identity` holding `name` and `imageUrl` (Rerun's Chief of Staff portrait, whatever its
   `state`) → the Chief cube (`resources/crew-cubed/chief.png`, the phone's and Crew HQ's Chief).
2. `useCase` with `template.agents` and `agent.name` → `cubesForTemplate(names of the template's agents)`
   for that name: the cube its template card shows.
3. `suggestion` with `name` and `kickoff` (a "picked for you" idea) → the cube of that name (P2).
4. The nearest buddy (`agentId` and `size`). If it is given a `look`, no `name`, is not a coworker of the
   workspace and sits in a dialog with a text field, it is the New coworker preview: the cube of the
   name in the field, else hashed from its preview id (P2). The cube stays when a later step hides
   the field.
5. A coworker of the workspace (`agentId` in the map the main process sends, from the dock state's
   looks: `window.__crewCubedCoworkerCubes`) → the cube the dock shows (picked, else hashed from the id, D14).
6. A buddy under a template with that name among its agents → the template's cube for it.
7. A buddy with a name → the cube of that name. With nothing to go on, the disc stays.

Portraits drawn without a buddy (the look editors of Rerun: `BuddyCustomizer`, `CoworkerImagePicker`,
whose "initials" choice must stay initials) are not touched: rules 4 to 7 need a buddy.

"The cube of a name" is `cubesForNames([name], CUBE_WORDS_BY_INDEX)[name]`, the template cards' rule.
The cube is an `img` laid in the disc, which turns transparent, marked `data-crew-cubed-cube` with the
index it shows and redrawn only when that index changes; Rerun's ring around it stays.

## Keeping the cube after New coworker (P3)

The page keeps the names typed in the New coworker dialog for 10 minutes (`window.__crewCubedDialogNames`).
The desktop's writer (`template-cubes.ts`, a minute after the dock first sees a coworker) also asks
`dialogCubesToWear` (contracts): a fresh coworker with no template and no picked cube, whose name was
typed in that dialog, is saved wearing the cube of its name, as a pick. It is saved even if the mini's
checker already gave it a random library picture: the checker then swaps that picture for the picked
cube's (its picked-cube rule), and never touches a picture that is not a cube.

Coworkers made anywhere else (the phone, Chief, a template, another desktop) keep today's rules: the
phone's pick, the template's cube, or the checker's random cube with the id-hashed cube until then (D14).
The mini's checker is unchanged.

## A picked cube over a library picture (Jason, 2026-12-17)

A coworker can carry both a picked cube (its look's `knit` material with eyes and mouth) and a library
picture (`look.image`, which only the hub writes and which every look save keeps). Chief got a library
picture at install, so the cube the phone picked for him was saved but never shown.
`pickHidesPicture` (`packages/contracts/src/crew-cubed-cubes.ts`) is the one rule: a picked cube shows over
a library picture, and only a photo uploaded for that coworker alone (`look.upload` worn) wins over a pick.
The phone (`CoworkerLooks.tsx`, its Crew HQ `adapt.ts`) and desktop Crew HQ (`register.ts`, body, arms and
legs from the same cube) follow it. The other way round, a library picture worn from the hub's picture editor
in the desktop app drops the pick (`look-picture-script.ts` watches the editor's answer, then
`forgetCubePick` in `template-cubes.ts` saves the look without its pick), so the mini's checker does not
put the picked cube's picture back over it.

## The use case picture (P4)

`drawTemplateCards` also covers an `aspect-video` frame whose props reach a template (the use case and
template detail banner, `TemplateDetailMedia`): the same badge, under the banner's status badge.

## Not in this step

The phone (none of these screens exist there). Building's own picture (a Building has none).

## Checks

- Contracts: `dialogCubesToWear` keeps the typed name's cube, also over a checker picture, never over a
  pick or for a template coworker.
- Desktop unit: the script's rule order on fake fibers (Chief, use case, template, suggestion, workspace
  id, preview id with and without a name, name only, nothing).
- Desktop e2e (local shell mock hub): a disc of each kind becomes the expected cube; the typed name
  changes the New coworker cube; a disc with an `img` is untouched.
- Captures of the three screens in the desktop app against app.crewcubed.com, and the phone's New
  coworker for comparison.
