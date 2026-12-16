# [CREW-CUBED] Our own template library: brainstorm notes (2026-12-16)

Goal (Jason, 2026-12-16): install templates, Crew Members and use cases from the phone, "even if that
means copying the templates from ReRun so we have our own library". The desktop offers the same.

## Facts found

1. **What already installs from the phone.** The Core Crew: templates of the Crew Cubed organization
   with `reach.kind === 'all'` (`coreTemplates`, `apps/crew-cubed-service/lib/depts.ts`). The service
   lists them (`listTemplates`) and installs them (`installTemplates`) with the organization key.
   `POST /v1/templates/install` and the phone's Add to My Crew / Add to a Dept. already do this.
2. **So "our own library" needs no new install path.** A template the organization owns, with reach
   `all`, installs from the phone today. Copying a Rerun template means making it an organization
   template.
3. **How an organization template is made.** `createTemplate` of the organization API
   (`packages/contracts/src/organization-api.ts`) captures coworkers of one of the organization's
   workspaces (soul, skills, files, schedules, tools; no secrets). It cannot take a template's content
   directly. So a copy is: install the Rerun template in a staging workspace of the organization
   (desktop library, where it installs today), then `createTemplate` from those coworkers with reach
   `all`. The second half can be a script; the first half is one desktop install per template.
4. **Size.** Rerun's library holds 113 templates (`search_template_library`, 2026-12-16).
5. **Where Rerun's library content lives.** Not in the AGPL repository: the rows and archives are in
   Rerun Cloud's database and storage. `apps/docs/templates/create.mdx`: "The templates of the library
   are made and signed by the Rerun team." The `templates` table has `pricing_model`,
   `price_amount_cents` and `stripe_price_id`, so some templates may be paid. No public terms for
   rerun.build were found that say whether a customer may copy library templates and hand them on to
   its own clients. **Whether copying is allowed is Jason's call, not the code's** (the AGPL covers the
   code, not this content).
6. **Telling Core Crew from library copies.** Core Crew titles start with `Core Crew · `. The catalog can
   split on that, or on a title prefix of our own for library copies.

## Options

- **A. Copy Rerun's library** (staging workspace + capture). Covers all 113, but rests on the licence
  question and needs about 113 desktop installs plus captures, and recopies to follow Rerun's updates.
- **B. Write our own library** from Crew Cubed's trades (101 trades in `chief/trades.json`) and our own
  Crew Members, captured the same way. No licence question; slower.
- **C. A + B**: start with free Rerun templates only if allowed, add our own over time.

In every option the phone and desktop code change is small: the catalog splits Core Crew from the rest
and the library shows our copies where it now shows Rerun's (install via the existing Core Crew page).

## Open question for Jason (asked first)

Q1. May we copy Rerun's library templates into our organization and offer them to our clients?
