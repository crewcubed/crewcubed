# [CREW-CUBED] The template library on the phone

Jason (2026-12-15): "Make sure we also ship the templates, co-workers and use cases on mobile too!"

The phone gets the same library the web and desktop show: Templates, Crew Members and Use Cases, drawn
with the Crew badge cards of `template-cards.md` (decisions T1–T7).

## Where it opens

- **Home header**: a Templates button (layout-grid glass button) after the inbox button.
- **Empty board**: a Browse Templates pill under the empty text, when the workspace has no coworker yet.
- Routes: `/templates` (the library) and `/templates/[slug]` (one template). Both are declared inside the
  signed-in `Stack.Protected` of `src/app/_layout.tsx`, so a signed-out phone never reaches them.

## Who gets it

`useTemplateLibrary()` (`template-access.ts`) decides, and both entry points and both screens follow it
(the screens send anyone else home):

- the workspace has a Chief of Staff (`me.workspace.chiefOfStaff`, the same rule as `useChiefOfStaff`):
  the phone installs through the Chief, so an organization's workspace, which has none, gets no library;
- and Rerun's templates are not switched off for it (`me.workspace.features.rerunTemplates`, absent means
  on). That is the setting the web's library scope reads (`libraryScopeOf`) and `install_template`
  refuses by, so the phone never shows a template its hub would then refuse.

## Screens

- **Library** (`src/app/templates/index.tsx`): back button and search field, then three tabs.
  - *Templates*: category chips (All plus the categories present, most used first, Other last; hidden when there is only one), one Crew badge card per template,
    featured first, then the newest published, as the web orders it.
  - *Crew Members*: every agent of every template, its cube on the badge backdrop, name, role, "From
    {template}" when the template holds several, and its tools.
  - *Use Cases*: the skills of the agents, interleaved across templates like the web's
    `TemplateLibraryUseCases.tsx`, each with "By {name}" and the tools.
  - Search runs on all three tabs. Loading shows skeletons; a failed read shows Try Again.
- **Detail** (`src/app/templates/[slug].tsx`): the card, Use Template, About (with "Ready in about N
  min"), Crew Members, Use Cases and Tools.

## Cards follow the web and desktop rules

`CrewCubedTemplateCard.tsx` reuses the shared rules of `@rerun/contracts` rather than copying them:
`cubesForTemplate` picks each worker's cube by name, `toolsSaying` writes the tools line. A worker with its own picture (`look.image`) shows it instead of a
cube, and when the workers carry their own tools each cube shows its tools, on any template (Core Crew
templates, `Core Crew · <trade>`, do both). One worker: a
large cube left of the words. Several: a row of up to four cubes with names, then the words. A Core Crew
title drops its `Core Crew ·` prefix (`templateTitle`) on the card, which adds the Core Crew eyebrow, and
in the detail header; "From {template}" shows the full title.

## Where the templates come from

The web reads the library through server actions (`listLibraryTemplatesAction`), which the phone cannot
call, and Crew Cubed does not run the hub (app.crewcubed.com is Rerun Cloud), so it cannot add a
`/api/v1` route. The phone reads the `templates` table through its own Supabase session with the typed
`selectMany` helper: published rows with `show_in_library`, newest `published_at` first. The "members read listed templates" policy
hands a signed-in person the same rows the web library lists. The read is
`apps/mobile/src/data/crew-cubed-templates.ts` (`fetchPhoneTemplates`, `toPhoneTemplates`): an unknown
category shows as `other`, and a malformed agent or connector entry is dropped alone, not the whole
template. `useCrewCubedTemplates.ts` reads the library once per app run and keeps it in memory; the
detail page opens on that copy. A pull on the list, or Try Again after an error, reads it again.

Not listed this way: templates owned by an organization (a white-label agency's own). The policy only
returns Rerun's public library. When those are needed, the hub has to serve them.

## Use Template

The phone does not install by itself, and does not send anything for the person either. Use Template
types the request ("Please install the "…" template for me (slug).") into the Chief of Staff's General
and opens it; the person reads it and taps send, and the Chief installs it with its `install_template`
tool.

The request is written where the composer keeps its draft (`template-install-draft.ts`): the key the
General's pane reads, `foreman-<General id>`, or `foreman-general` before the General exists, found from
the first page of the Chief's conversations. So it is not lost when the Chief is not ready: during the
onboarding or with the engine down, the draft waits and shows once the General opens. Something the
person was already typing stays, with the request added under it once. If the Chief's conversations
cannot be read, nothing is written and the phone says to try again.

Search's Ask Rerun still sends its question at once (`setPendingAsk`); the library does not use it.

## Texts

English, through `withCrewCubedTexts` (`src/config/crew-cubed-messages.ts`, namespace
`mobileTemplates`), with the Crew Member, Dept. and Title Case words of `crew-dept-words.md`. Every locale
shows the English texts for now; translating them is a follow-up.

## Native code

None. The screens use modules the app already ships (expo-image, react-native-svg, @expo/ui), so the
change reaches phones by an update, without a new store build.

## Rerun files touched

`_layout.tsx` and `HomeHeader.tsx` (newly hooked), `HomeScreen.tsx` (already hooked). Two marked lines per
hooked file (the import and the use; the two screen declarations in `_layout.tsx`), counted in
`patch-surface.md`.
