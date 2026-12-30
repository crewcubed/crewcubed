# Template cards with our cubes [CREW-CUBED]

Status: built, 2026-12-14. Stacked on cube faces (`feat/cube-faces`, PR 62).

## Decisions (Jason, 2026-12-14)

| # | Decision |
|---|---|
| T1 | The card is the **Crew badge** (option B): our purple, the cube large on the left, the template's name, one line about the job, its tools as tilted badges. Samples: `mocks/template-card-badge-lead-scout.png`, `mocks/template-card-badge-bookkeeper.png`, `mocks/template-card-badge-sales-team.png`. |
| T2 | The cube is picked by **what it holds**, matched to the coworker's name, which says its job (Dash's magnifier for a lead scout, Leo's calculator for a bookkeeper). See "Only the name counts". With 100+ templates a cube shows on many cards; inside one template each coworker gets a different cube. |
| T3 | A coworker made from a template **wears that template's cube** (saved in its look, as a phone pick is, once per new coworker). |
| T5 | A template with several coworkers shows several cubes on its card, one per coworker, each matched to that coworker's name (Jason, 2026-12-14). |
| T6 | Core Crew cards show **the real cubes**: each worker drawn in the picture it wears from the library (`worker-images.json` of the Core Crew build), not a cube matched by name (Jason, 2026-12-14). |
| T7 | Each worker of a Core Crew shows **its own tools** under its cube and name (Jason, 2026-12-14). |
| T4 | No "Works with": the tools line is one of several sayings ("Studied and mastered …", "Has a degree in …", "Certified in …"), the same one every time for a given template. |

## Where the cards are

The template library is Rerun's hosted page (`TemplateTile`, `TemplateFeaturedCard`,
`TemplateCardThumbnail`); its code is not ours. The phone has no gallery (templates come through the
Chief in chat). So the card is drawn by the desktop's page script
(`apps/desktop-app/src/main/crew-cubed/hosted-page-script.ts`), only in our app.

The script reads each card's template from React's own tree: from the frame's `__reactFiber$…` key
it walks up (at most 15 levels) to the first component with a `template` prop (`TemplateTile`,
`TemplateFeaturedCard`), and reads its
`id`, `title`, `tagline`, `agents` (names) and `connectors` (names and icons). If that ever stops
working, it leaves the card as Rerun draws it. The saying names every tool of `connectors`; the
badges are copies of the footer's logos (the first four, the ones Rerun shows), so the featured card,
whose footer has no logos, shows the saying without badges. The script
(`apps/desktop-app/src/main/crew-cubed/template-cards-script.ts`, run inside `hosted-page-script.ts`):

- finds each card's thumbnail (the `aspect-[1200/630]` frame of a tile, a button or a div) and lays the badge
  over it, drawn in HTML at 1200 × 630 and scaled to the frame, the way `TemplateCardBoard` scales the
  live board, above the hover board and the border beam (a `z-index` over theirs, so nothing has to
  follow the hover board mounting and unmounting);
- draws one cube per coworker: one large; two to four stand in a row, each with its name under it;
  more than four shows four and a `+N`. When the template's workers carry their own tools
  (`agents[].connectorSlugs`, as every Core Crew worker does, T7), each name has a row of up to three
  tool chips under it (the tool's logo from `connectors[].icon`, else the logo the card's footer drew,
  else its first letter; `+N` past three) and the shared logo row on the right is dropped; otherwise
  the card keeps that row. A worker whose template entry wears a picture (`agents[].look.image.url`,
  an `https://` or `/coworker-images/` address) is drawn in that picture: that is how a Core Crew card
  shows its real cubes (T6); the others wear the cube their name calls for. The name line is the
  coworker's name for one, the template's title for several; a title `Core Crew · <trade>` shows the
  trade, under the eyebrow "Crew Cubed · Core Crew" (`coreCrewEyebrow`);
- works for any template, old or new, with nothing pre-rendered;
- takes the 40 cube pictures from the main process as `data:` URLs (the same PNGs as cube faces), sent
  to the main window's page once it has loaded (`window.__crewCubedCubes`, from `hosted-page.ts`);
- carries the matcher as source (`cubesForNames` and `toolsSaying` are self-contained for that), and
  the eyebrow line from `src/shared/crew-blocks/strings.ts` (`templateEyebrow`);
- leaves the footer's small tool logos as they are.

## Picking the cube (T2)

`packages/contracts/src/crew-cubed-cube-props.ts`: what each of the 40 cubes holds, with the words it
answers to (Milo's envelope: email, inbox, newsletter; Holly's calendar: calendar, schedule, booking;
Chase's phone: call, sms, text; Roger's walkie-talkie: slack, team, dispatch; Goldie's trophy: sales,
deals, crm; Leo's calculator: accounting, invoice, bookkeeping, xero; Dash's magnifier: research,
leads, seo, scout; …).

- `cubesForTemplate(names)` (`cubesForNames(names, CUBE_WORDS_BY_INDEX)`): one cube per coworker
  name, the names taken in alphabetical order. For each, among the cubes not yet taken in this
  template, the one whose words the name says most; several tied, or no word at all, the one of those
  hashed from the name. Two coworkers with the same name share their cube (the same template
  installed twice); past 40 names, cubes come round again.
- A template with no coworker shows the cube of its title, its title and its tagline.

**Only the name counts.** An installed coworker keeps its name and its `templateId`, and nothing else
of the card (not its role, not the template's tools: the hub's agent list carries no connectors). So
the card and the installed coworker can only agree on a cube computed from the coworker names. The
tools still show on the card, as badges and in the saying.

## Wearing it after install (T3)

Clicking a card does not install (it opens the detail panel; the install is its footer button), and
the Chief installs templates from chat with no card at all. So nothing is remembered from the card:
the cube is computed again from the installed coworkers.

- **Who writes**: the desktop main process (`src/main/crew-cubed/template-cubes.ts`): a new id in the
  dock state starts the minute, then it reads `/api/v1/agents` (`readAgents` in
  `src/main/crew-blocks/data.ts`, which has `templateId`; the dock state does not); and the phone
  (`apps/mobile/src/data/useTemplateCubes.ts`, called from `CoworkerLooks.tsx`), from its board agents.
  The shared rule is `packages/contracts/src/crew-cubed-template-cubes.ts` (`noteSeenCoworkers`,
  `templateCubesToWear`). Both compute the same cube, so two writers write the same value.
- **Which coworkers**: one with a `templateId`, no library picture in its look (`look.image`: a Core
  Crew worker already wears its cube from the library; an uploaded picture alone does not count), no picked cube in its look (`pickedCubeIndex` null in
  the list, and again in the look read just before saving), that this device first saw at least one
  minute ago (each newcomer restarts the minute for all of them) (so a template's other coworkers have been
  created too) and that was not there at the first run of this build. Each device keeps the ids it
  has seen (desktop: a file in `userData`; phone: its local storage); the first run only records
  them, so a coworker installed before this ships keeps the cube it has (two-views.md D14). The list
  is per workspace: the first time a device sees a workspace, all of its coworkers are only recorded.
  On desktop, a look the list cannot read is read again just before saving; one that still does not
  parse is left as it is. Desktop:
  `crew-cubed-seen-coworkers.json` in `userData`, by workspace; phone: `crew-cubed-seen-coworkers/<id>.json`
  in the documents folder. A coworker goes on the list only once it has been looked up, so one the app
  closed on is looked up at the next start. The desktop e2e shortens the minute with
  `CREW_CUBED_TEMPLATE_SETTLE_MS`.
- **Which cube**: the coworker's templateId groups it with the others of the same template;
  `cubesForTemplate` over their names gives its cube.
- **How**: read the saved look (`GET /api/v1/agents/{id}/look`; none saved: the desktop keeps the
  colour hashed from the id, the phone its `hashedLook`), set the cube with `lookWearingCube`,
  save it (`PATCH /api/v1/agents/{id}`), once: after that the look has a picked cube and is never
  written again. The desktop does it in a module of its own beside the GET-only Campus client
  (`data.ts` stays GET-only).
- A picked cube is never replaced. A pick made in the second between the read and the save can be
  lost; accepted, as it can only happen in the first minutes of a new coworker.
- A coworker renamed before the device sees it gets the cube of its new name.

## Sayings (T4)

English, like the rest of the desktop page script's words (`src/shared/crew-blocks/strings.ts`):
"Studied and mastered {tools}", "Has a degree in {tools}", "Certified in {tools}", "Knows the
following tools: {tools}", "Trained on {tools}", "Fluent in {tools}", "Top of the class in {tools}",
"Years of practice with {tools}". One per template, picked from a hash of its name. The tools are
joined as "A, B and C".

## Core Crews (T6)

The Core Crew templates ("Core Crew · <trade>", four workers each, built by
`~/Code/biz-in-a-box/core-crew/build_templates.py`) are not published yet: `skill/templates.json`
holds no template id. Their workers wear library pictures, so once a template keeps each worker's
picture in its `look` (still to check on the first real line, per the Core Crew README), the card
shows them with nothing more to build. Until then a Core Crew card falls back to cubes matched by
name. Checked on a test card in `apps/desktop-app/e2e/crew-cubed-local-shell.mjs` (four workers in their own pictures).

## Not in this step

New cube pictures holding real tool logos (paid image generation, needs Jason's go); a template
gallery on the phone (since built: docs/crew-cubed/phone-template-library.md); the featured card's wide layout beyond the same badge scaled.

## Words never cut (2026-12-14, Jason: "Can we fix them so the full text is there?")

The eyebrow, heading, tagline, tool logos and tools line stand in one column (`data-crew-cubed-words`) that
wraps instead of ending in "…": the heading takes 72, 60 or 50 px by length and may wrap, the tagline and
tools line wrap freely. `fitWords` then shrinks the heading, tagline and tools line by 8% a round, down to
16 px and for 12 rounds at most, only for a column that still runs past the banner.

Speed: `drawTemplateCards` writes every new banner first, then reads every frame's size, then writes the
transforms, and `fitWords` measures all new banners in one round. Reading a size right after a write made
the page lay itself out once per card: opening the library's Coworkers list (214 cards) froze the page
13 s in 0.13.6; it now takes about 0.4 s of script.

## Core Crews tab

The library's side menu has a **Core Crews** tab between Discover and Crew, with a cube icon like the
other tabs (Jason, 2026-12-15). Rerun's library has no Core Crew view, so the tab
(`src/main/crew-cubed/core-crews-nav-script.ts`) opens Discover and types "Core Crew" into the library's
own search: every Core Crew template is titled "Core Crew" or "Core Crew · <trade>", so the results are
exactly the Core Crews, the general one first. While it shows, the tab is the one lit, the results heading
reads "Core Crews", and any other tab of the menu clears the search. The phone's library has its own Core
Crew tab, first (`phone-template-library.md`). In a Personal workspace the tab reads "Home Crews", and the library
lists the Home Crews only (`library-catalogue.ts`), as on the phone. The tab goes after the menu's first tab, which
the hub may precede with its gliding highlight.
