# [CREW-CUBED] The Crew Library on the phone (the template library)

Its button and title say **Crew Library** (Jason, 2026-12-17; it said Templates before).

Jason (2026-12-15): "Make sure we also ship the templates, co-workers and use cases on mobile too!"

The phone gets the same library the web and desktop show: Templates, Crew Members and Use Cases, drawn
with the Crew badge cards of `template-cards.md` (decisions T1–T7).

## Where it opens

- **Home header**: a Crew Library button (layout-grid glass button) after the inbox button.
- **Empty board**: an Open Crew Library pill under the empty text, when the workspace has no coworker yet.
- Routes: `/templates` (the library) and `/templates/[slug]` (one template). Both are declared inside the
  signed-in `Stack.Protected` of `src/app/_layout.tsx`, so a signed-out phone never reaches them.

## Who gets it

The phone follows the web's library scope (`apps/ui/lib/templates/library-scope.ts`, `libraryScopeOf`,
`libraryRowsInScope`, `organization-reach.ts`, `templateReaches`). Its copy of that rule is
`templateLibraryScope`, `templateReachesScope` and `templateLibraryRows` in
`packages/contracts/src/crew-cubed-template-scope.ts`; Rerun's files stay untouched, and
`apps/ui/lib/templates/crew-cubed-template-scope.test.ts` holds the copy to the web's answers.

- **Scope** (`fetchTemplateScope` in `apps/mobile/src/data/crew-cubed-templates.ts`): the workspace's
  `organization_id`, the person's own `workspace_members.organization_staff`, and
  `me.workspace.features.rerunTemplates` (absent means on). Rerun's templates show when the workspace has
  no organization, when the person is the organization's team, or when the feature is on.
  `organization_members` is closed to every browser session (revoked from `authenticated`), so an
  organization member who is not marked staff of the workspace counts as a client there; with the feature
  absent (the organization's own workspace), that changes nothing.
- **Core Crew order:** the plain "Core Crew" leads the Core Crew tab, as on the desktop, then the trades
  in the hub's order. The service sorts it (`plainCoreCrewFirst`, `apps/crew-cubed-service/lib/depts.ts`), so
  the phone needs no update for it, and the phone titles it "Core Crew" (not "Core Crew · Core Crew").
- **Entry points** (`useTemplateLibrary().entry`): the Crew Library button and Open Crew Library show once the
  scope holds at least one template. A Chief of Staff is no longer required to browse, so the owner of a
  white-label organization sees the library on the phone as on the web.
- **Screens** (`useTemplateLibrary().screens`): open while the library loads or fails; a scope with no
  template sends the person home.
- **Install** (`useTemplateLibrary().installs`, `me.workspace.chiefOfStaff`): with a Chief of Staff, Use
  Template drafts the request (below). Without one (an organization's workspace) there is no Use Template:
  the hint says to use the template in the Crew Cubed desktop app. Nothing opens the web app (Jason,
  2026-12-15, crew-hq.md answer 17).
  A template the Crew Cubed service offers (it is in `GET /v1/catalog`) needs neither: its page shows
  **Add to My Crew**, which opens its Core Crew page, and its card, Crew Member and use case rows in the
  library open that page directly (`openAny` in `index.tsx`). So the phone adds templates, Crew Members and
  use cases by itself (Jason, 2026-12-15: "How come we can't add templates, crew members and use cases
  yet?"). Rerun's own public library cannot be installed this way: the hub keeps its library tools away
  from organization keys, the only access the service has. So Crew Cubed copies Rerun's templates into its
  own library (`docs/crew-cubed/own-library.md`): the catalog's `library` list maps a Rerun slug to our
  copy, and that Rerun template's page shows **Add to My Crew** and **Add to a Dept.** (`AddToCrew.tsx`,
  the Core Crew page's buttons) for our copy's id, instead of Use Template or the desktop hint. Its Crew
  Member and use case rows open that page, so they install the whole template too.

The library is read again when the person, the workspace or its `rerunTemplates` setting changes.

## Screens

- **Library** (`src/app/templates/index.tsx`): back button and search field, then three tabs:
  Core Crew, **Specialists** and Use Cases (Jason, 2026-12-17: one name on both apps; the tab that listed
  every agent of every template is gone, since it led to the same templates).
  - In a Personal workspace, Specialists and Use Cases hold the Personal templates of one Crew Member, from the service's catalog (`crew-home-plan.md`).
  - *Specialists* (the templates): category chips (All plus the categories present, most used first, Other
    last; hidden when there is only one), one Crew badge card per template, featured first, then the newest
    published, as the web orders it. Search reads a template's title, tagline, its agents' names and roles,
    its tools and tags.
  - *Use Cases*: the skills of the agents, interleaved across templates like the web's
    `TemplateLibraryUseCases.tsx`, each with "By {name}" and the tools.
  - Search runs on all three tabs. Loading shows skeletons; a failed read shows Try Again.
- **Detail** (`src/app/templates/[slug].tsx`): the card, the install buttons (Add to My Crew and Add to a
  Dept. for our copy or a Core Crew template, otherwise Use Template or the desktop hint; none while the
  Core Crew catalog loads), About (with "Ready in about N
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
`selectMany` helper, in the web's order: the organization's templates that reach the workspace first (by
title), then Rerun's listed ones (`published`, `show_in_library`, no organization), newest `published_at`
first, featured ahead. The read is `apps/mobile/src/data/crew-cubed-templates.ts` (`fetchPhoneTemplates`,
`toPhoneTemplates`): an unknown category shows as `other`, and a malformed agent or connector entry is
dropped alone, not the whole template. `useCrewCubedTemplates.ts` keeps the library in memory per person
and workspace; the detail page opens on that copy. A pull on the list, or Try Again after an error, reads
it again.

**Organization templates are not readable from the phone today.** Both template policies of
`supabase/migrations/20261207130000_organization_templates.sql` ("members read listed templates" for
`authenticated`, "anon reads public templates") require `organization_id is null`, and only
`organization_id` of the reach columns is granted to `authenticated` (`organization_reach` and
`organization_workspace_ids` are not). So neither the organization's team nor its clients read an
organization's templates through RLS. The phone still asks for them (published or unlisted, the statuses
`install_template` accepts) and filters them with `templateReachesScope`; the hub refuses the read, the
phone logs it and lists Rerun's templates alone, without calling the library broken. Once the hub serves
them (a members policy plus the column grants, or a route), they appear first with no phone change.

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

`install_template` (`apps/ui/lib/foreman/onboarding-tools.ts`) already accepts everything the phone
lists: it checks the slug against the same scope (`libraryScopeOf` for the member behind the turn,
`isInLibraryScope`, published or unlisted), organization templates included. No change was needed there.

Search's Ask Rerun still sends its question at once (`setPendingAsk`); the library does not use it.

## Core Crew

A Crew Cubed workspace has no Chief of Staff, and its organization's templates cannot be read from the
phone's session. So the Core Crew (the organization's templates offered to every workspace) comes from the
Crew Cubed service (`apps/crew-cubed-service`, `GET /v1/catalog`), read by `useCoreCrewCatalog`
(`src/data/crew-cubed-service.ts`). The **Core Crew** tab comes first and the library opens on it, while
it loads too (Jason, 2026-12-15); only a catalog that comes back empty, or no service, leaves it out. It is
drawn with the same cards (`core-crew-template.ts` shapes each one as a library template).

A card opens `templates/core/[id]`: its Crew Members, **Add to My Crew** and **Add to a Dept.**, for an
admin of the workspace. Add to My Crew installs it at once into the workspace's first Dept., or the one the
hub makes when there is none (`POST /v1/templates/install` with no `deptId`; Jason, 2026-12-15: "they
should also just be allowed to be added"). Add to a Dept. opens the Dept. picker (`DeptPicker.tsx`): the workspace's Depts. (`GET /v1/depts`) and **New Dept.**
(`POST /v1/depts`). Picking one installs the template there (`POST /v1/templates/install`), says so, and
goes back to Home. A member who is not an admin reads "Ask an admin of your workspace to add it."; the
service refuses them anyway.

Which service the phone asks follows its update channel (`src/config/crew-cubed-service.ts`): production
and preview (the Android APK) `service.crewcubed.com`, staging `service-staging.crewcubed.com` (never
deployed), a local build
`EXPO_PUBLIC_CREW_CUBED_SERVICE_URL`. On a server the person picked there is none, and the tab does not show.


English, through `withCrewCubedTexts` (`src/config/crew-cubed-messages.ts`, namespace
`mobileTemplates`), with the Crew Member, Dept. and Title Case words of `crew-dept-words.md`. Every locale
shows the English texts for now; translating them is a follow-up.

## Native code

None. The screens use modules the app already ships (expo-image, react-native-svg, @expo/ui), so the
change reaches phones by an update, without a new store build.

## Rerun files touched

`_layout.tsx` and `HomeHeader.tsx` (newly hooked), `HomeScreen.tsx` (already hooked). Two marked lines per
hooked file (the import and the use; the screen declarations in `_layout.tsx`, three with the Core Crew
page), counted in `patch-surface.md`.
