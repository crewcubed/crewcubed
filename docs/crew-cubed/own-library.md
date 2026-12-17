# [CREW-CUBED] Our own template library (draft)

Jason, 2026-12-16: "We need to find a way to install templates, crew members and use cases on mobile.
Even if that means copying the templates from ReRun so we have our own library."

Status: reviewed (EGM implementation-readiness review, 2026-12-16; its findings are folded in). Brainstorm: `docs/egm/2026-12-16_own-library-brainstorm-notes.md`.

## Decisions (Jason, 2026-12-16)

- **L1.** Copy Rerun's library templates into the Crew Cubed organization. Jason checked that this is
  allowed.
- **L2.** The copies are made in **Template Studio**, the organization's workspace where the Core Crews are
  made, inside a Dept. of their own, **Library Copies**, so the Core Crew source Crew Members are never
  touched.
- **L3.** Claude drives the installs in Jason's Chrome (he is signed in), in batches of about 10.
- **L4.** On the desktop, Rerun's original is hidden where we have a copy.

## Why copies install from the phone

The phone already installs any template the organization owns with reach `all`: the service lists them
(`listTemplates`), installs them with the organization key (`installTemplates`, `POST /v1/templates/install`),
and the phone's Add to My Crew / Add to a Dept. call it. Rerun's own library cannot go that way: the hub
keeps its library tools from organization keys. A copy is an organization template, so it installs with no
new install path.

## How a copy is made (no code, no key in anyone's hands)

For each batch of about 10 Rerun templates, in Jason's Chrome:

1. In Template Studio, install each template from the library into the **Library Copies** Dept.
2. Right away, before anyone opens its chat (so no setup answers or memory about us are captured), make an
   organization template of that template's Crew Members in the organization console (Organization →
   Templates): Rerun's title (a title over 50 characters is shortened by hand, never to a name another
   template already has), Rerun's tagline as the description (it is the card's line on the desktop), reach
   **our team only** (`internal`).
3. Add `"<our template id>": "<rerun slug>"` to `LIBRARY_COPIES` in
   `packages/contracts/src/crew-cubed-library-copies.ts`.
4. Delete the Crew Members of the Library Copies Dept. (only that Dept.; Jason approved removing these
   staging installs).

While a copy is `internal` no customer sees it: `coreTemplates` and the library list both take reach `all`
only. Once the service that knows `catalog/library.ts` is deployed, each copy's reach is switched to **every
workspace** (Organization → Templates → the template). Until then shipped phones and Chief cannot list it as
Core Crew by mistake.

All 113 templates of Rerun's library were copied on 2026-12-16 (Library Copies is left empty). A template Rerun adds later is copied the same way: Chief's daily watcher (in the Rerun account) files a hand-off row for each new one; the first, the 5-member E-Commerce AI Agents Starter Pack, was copied the same day.

A copy is a snapshot: when Rerun improves a template, the copy stays as it was. To copy it again, install
the template in Library Copies again, then Capture (Organization → Templates → the template → Capture),
which reads the live Crew Members.

## Service

`LIBRARY_COPIES` (`packages/contracts/src/crew-cubed-library-copies.ts`, re-exported by
`catalog/library.ts`) maps our template id to the Rerun slug it copies. `offeredTemplates(org)` in
`lib/depts.ts` splits the organization's reach-`all` templates into `{ core, library }`:

- `core`: those not in the map (Core Crew). `coreTemplates(org)` returns it alone, and Chief's tools use
  that, so Chief never offers a copy as a trade's Core Crew.
- `library`: those in the map, `{ id, slug }`.

`GET /v1/catalog` returns `{ core, library }`. `POST /v1/templates/install` accepts a template of either
list. Two ids mapped to one slug, or a slug that is not kebab-case, fail the service's tests
(`lib/library.test.ts`).

`packages/contracts/src/crew-cubed-service.ts`: `coreCrewCatalogSchema` gains
`library: z.array(libraryCopySchema).default([])` (`libraryCopySchema` is `{ id, slug }`). Additive: a shipped phone
drops it, and a new phone reading an old service gets `[]` and behaves as today. The catalog is a service
endpoint, not part of `mobileApi`, so the mobile contract snapshot does not change.

## Phone

- `useCoreCrewCatalog` returns, and caches with the items, the library map (Rerun slug → our template id).
- The Core Crew page's buttons and Dept. picker move into one component,
  `components/templates/AddToCrew.tsx` (`templateId`, `name`): Add to My Crew, Add to a Dept., the admin
  hint. The Core Crew page and the Rerun template page both use it.
- A Rerun template page (`templates/[slug].tsx`) whose slug has a copy shows `AddToCrew` with **the copy's
  id** (never the Rerun row's id). Use Template and the desktop hint stay for templates without a copy.
  While the catalog loads, the page shows no install button at all, so an admin never sees Use Template
  flash before Add to My Crew. A failed catalog, or no service, falls back to Use Template or the hint.
- Crew Member and use case rows already open their template's page, so they reach the same buttons: a
  Crew Member or use case installs its whole template, as on the web.
- The cards, Crew Members and use cases still come from Rerun's public `templates` rows, so a copy shows
  where Rerun's library shows (`templateLibraryScope`: `rerunTemplates` on, or the organization's team).
- A copied Rerun template that Rerun keeps out of its library (published, `show_in_library` off: the
  E-Commerce AI Agents Starter Pack) is read by its slug beside the listed ones
  (`data/crew-cubed-templates.ts`, `fetchRerunRows`), so its page and its Add to My Crew show too.

## Desktop

The desktop shows the hosted web library. Where Rerun's templates are in scope (`rerunTemplates` on, or the
organization's team; `apps/ui/lib/templates/library-scope.ts`), it lists the organization's templates
first, then Rerun's, and installs both, so the copies install on the desktop already.

So that a copy does not show twice (Jason, 2026-12-16, L4: hide Rerun's original), the desktop's hosted page
script (`apps/desktop-app/src/main/crew-cubed/template-cards-script.ts`, `hideCopiedOriginals`) hides every
button or link of the library whose template is a Rerun original we copied: its tile (the web's Crew
Members view shows tiles too) and its use case rows. The web's library templates do not say which organization owns them, so the
script goes by slug: our copy has a slug of its own. The list is `LIBRARY_COPIES`
(`packages/contracts/src/crew-cubed-library-copies.ts`), which the service reads too
(`apps/crew-cubed-service/catalog/library.ts` re-exports it). A new copy reaches the desktop with its next
release.

That alone left the library wrong (Jason, 2026-12-16): the hub files every organization template under
"other", so each category held only hidden originals (SaaS 21, an empty page) and every count held both
(Crew Members 328, Use Cases 1235). The desktop now sets the library's list right as it arrives
(`apps/desktop-app/src/main/crew-cubed/library-catalogue.ts`): the hosted page's `fetch` reads the answer of
`listLibraryTemplatesAction` only (its action id is found in the page's scripts), drops every copied
original, and files each copy in its original's category (`UNLISTED_ORIGINAL_CATEGORIES` for an original
Rerun does not list). The Core Crews, which have their own tab, get a category the library does not
know, so no shelf counts them, "Other" included (Jason, 2026-12-16); the tab's search still finds them. The rail, the counts, the category pages, the search and the use cases then all read
the same 215 templates. `hideCopiedOriginals` stays for an original reached any other way.

Each card's credit line is the web's "{brand} team", which our organization's name fills as "Crew Cubed team". On
the desktop it reads "Crew Cubed Team" (Jason, 2026-12-16): one more English label of `labelTexts`
(`apps/desktop-app/src/main/crew-cubed/building-text.ts`). The web app in a browser keeps the lowercase word.

## Known limits

- A workspace that already has Rerun's original installed gets a second set of Crew Members if it adds the
  copy (a different template id, so `alreadyInstalled` does not catch it).
- An organization's client workspace with `rerunTemplates` off sees neither Rerun's library nor the copies
  on the phone (the cards come from Rerun's rows); on the desktop it sees the copies.

## Done when

- One template, one Crew Member row and one use case row each install from the phone in a real
  workspace, seen working.
- This page, `phone-template-library.md` and the service README say what the code does.

## Rollout

1. PR stack: service + contracts, phone, desktop, docs. Merge on Jason's go.
2. Service deploy (Jason's go). Copies made before it stay `internal`, so the order is safe either way.
3. Copy the library in batches (above), then switch the copies to every workspace.
4. Phones get the change by an update built on the released commit, not from `dev` (dev holds the
   unreleased Upgrades). The desktop follows its release train.
