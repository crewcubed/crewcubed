<!-- [CREW-CUBED] Design and running notes. Draft 1, 2026-12-17, Claude Code/MBP. -->

# Help Center and the Crew Cubed App Guide

## Why

Asked "what is the new call feature?" or "what's your email?", Chief answered that it could not find anything
(2026-12-17). Two causes, both in Rerun's hub, which we do not run:

1. A Crew Member looks up how the app works with `rerun_hub_search_docs`. For an organization's workspace the
   hub keeps only a few of Rerun's pages (`apps/ui/lib/brand/docs.ts`, `SHARED_PAGES`) and drops every line
   that names the phone or desktop app (`RERUN_ONLY`). Calls, the call voice, Crew HQ, the library and
   Upgrades are never found.
2. Nothing tells a Crew Member its own email address. The address is its name plus four random letters
   (`apps/ui/lib/email/coworker-address.ts`). It reaches the Crew Member only inside the first mail it
   receives (`to`), and only a person's session can read it (`mobileApi.getAgentEmail`).

Jason, 2026-12-17: we need Help Docs, a "Crew Cubed App Guide" skill shared with every Crew Member, both in
Crew Cubed's words; every Crew Member in every workspace knows its email; the help and the guide stay current
at all times.

## Decisions

Draft 2 (2026-12-17), after a design review that found the sweep could not list workspaces, nothing ran after a
response, a member's partial view would erase lines, two writers raced, and an update left a gap.

| # | Question | Decision |
|---|---|---|
| 1 | One text or two | **One source**, `apps/crew-cubed-service/chief/skills/crew-cubed-app-guide.md`. It replaces Chief's `crew-cubed-help` (never shipped to a customer). The Help Center on crewcubed.com/help is built from it. |
| 2 | Words | Crew Cubed's words only. `chief/words.ts` already fails a text with Rerun, coworker, agent, Box, space, Chief of Staff, web app; the guide is checked the same way. |
| 3 | Language | Written in English. The guide tells the Crew Member to answer in the person's language. A translated Help Center is not in this build. |
| 4 | Where the guide lives | A **Brain skill shared with the whole workspace** (`share_skill_to_brain`, `wholeWorkspace: true`): every Crew Member, Chief and later ones included, loads it when a question is about the app. |
| 5 | Who owns it before the share | Chief (`chiefIdOf`), else any Crew Member; a workspace with none is skipped until it has one. |
| 6 | Updating it | The hub has no tool to rewrite a Brain skill, and sharing refuses a slug the Brain holds. So each version is its own skill, **"Crew Cubed App Guide vN"** (N from `chief/guide-versions.json`): upsert it on the owner, share it, then delete the older version. No moment without a guide. |
| 7 | Reaching every workspace | Its own cron, `/v1/guide/sweep`, hourly. One `listWorkspaces` (paged, added to the app key's operations) and one KV read per workspace (`guide:<id>` = version). Only workspaces whose version differs are written, a few per run, each behind a KV lock. Once a day per workspace, `list_brain_skills` checks the guide is still there and shared with everyone; an admin who deleted it gets it back. |
| 8 | Email addresses | A **Brain page** `crew-email-addresses`, "Crew Member email addresses", one line per Crew Member. The guide tells a Crew Member to read that page by its slug (`get_brain_page`), so a busy Brain index that leaves the title out changes nothing. |
| 9 | Who reads the addresses | The service, as the person, with the session the app sends (`HubSession`): `getAgentEmail` for each Crew Member the person can reach. No change to the apps. |
| 10 | When | On `GET /v1/pins` (every open of the desktop and phone app), after the answer, with `waitUntil` from `@vercel/functions`, at most once an hour per workspace: a KV `SET NX EX 3600` is both the lock and the stamp. The page is read with its hash and written with it; a conflict waits for the next hour. |
| 11 | A member who sees only some Depts. | An admin's open rewrites the page whole. Anyone else's only adds or updates the lines it read and never removes one. |
| 12 | Workspaces nobody opens | Their page waits for the first open: the sweep has no person's session, and the organization API cannot read an address. |
| 13 | Keeping it current | (a) A customer-visible change to our apps or service updates the guide in the same pull request (rule in `docs/crew-cubed/docs/crew-cubed/sync.md` and this repo's notes), and bumps its version; a test fails when the guide's text changed without a new version. (b) The hourly Rerun follow job lists Rerun changes to `apps/docs` pages about the apps in its report. (c) The Help Center is rebuilt from the guide by `site/help/build.py` in the site's folder. |
| 14 | First rollout | `GUIDE_ROLLOUT_WORKSPACES` (Vercel, production) lists the workspaces the guide sweep and the email page reach while it is set: our own first, then it is removed for every workspace (Jason, 2026-12-17). |
| 15 | Live | Service deploy, the first sweep over customers' workspaces and crewcubed.com each wait for Jason's go. |

## Not in this build

- The phone's email settings (Also Allowed, Anyone Else): skipped by Jason, 2026-12-17. The service could
  run the hub's `updateCoworkerEmailAction` as the person the way `lib/hub-actions.ts` already runs others.
- A Help Center in the 17 other languages.

## Open

- Live test: a new workspace, a renamed Crew Member, a guide update reaching an existing workspace.
