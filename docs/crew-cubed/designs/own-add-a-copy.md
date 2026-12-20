# [CREW-CUBED] Our own "add a copy" screen — plan (draft 3, approved 2026-12-19)

Status: **approved by Jason (2026-12-19): build on Rerun's share links.** Built as a stack of PRs.

## Goal

When someone shares a Crew Member, the person who opens the link sees **our** page and **our** app screen:
the Crew Member's real picture (Scott's red robot, not Rerun's cube), its apps, our words (Crew Member,
Dept.), and adds the copy to a Dept. they pick. No "Rerun", "coworker", "Box" or "board" anywhere.

Done means: Share on the phone or desktop hands out `crewcubed.com/s/<code>`; opening it on a phone with
the app, on a phone without it, or on a computer lands on a Crew Cubed screen; "Add to Dept." creates a
working copy that wears the same picture; the database, files and memories travel only if the sharer
switched them on.

## Why share links, not templates

The organization API's templates are the documented route, but `createTemplate` cannot leave anything out:
a copy would carry the Crew Member's private database (`data/agent.db`) and workspace files
(`defaultExcludedPaths` keeps only memories and flagged files out; apps/engine/src/agents/archive.ts:327).
Rerun's share links leave all three out unless the sharer switches them on (the desktop's Share dialog), and
the phone's Share already makes them (PR 192). Their cost: they are steps of Rerun's web app, not a promised
API. Guarded below; Rerun is asked on Discord for a documented share API, to move to once it exists.

Checked live on 2026-12-19: `createAgentShareAction`, `getSharedAgentAction`, `installSharedAgentAction` and
`revokeAgentShareAction` are all referenced in the hub's public scripts, and `getSharedAgentAction` answers
without a session (a fake token answers `null`).

## How it works behind the scenes

```
Share (phone: service makes the link, all switches off; desktop: later, its own Share through the service)
  └─▶ Crew Cubed service  POST /v1/crew-members/{id}/share
        hub createAgentShareAction (person's session) → Rerun token
        the picture: org API listCoworkers → look.image
        store (Redis): code (32 random characters) → { token, picture, workspace, made by }, 30-day TTL
        answers https://crewcubed.com/s/<code>

Someone opens crewcubed.com/s/<code>
  └─▶ crewcubed.com forwards /s/* to the service, which reads the card live (hub getSharedAgentAction, no
        session), so a link revoked in Rerun stops showing at once. Rate limited per address.

They tap Add to Dept. in our app
  └─▶ service  POST /v1/shares/<code>/add { deptId }
        hub installSharedAgentAction({ token, spaceId: deptId }) with the person's session: Rerun checks
        they may add Crew Members there and that their plan is active
        org API updateCoworker { imageId } puts the picture back (library pictures only)
        refusals said in our words (codes mapped, never "Box" or "coworker")

Revoke / expiry
  └─▶ hub revokeAgentShareAction; the code answers "This link no longer works"
```

## What the customer sees, and where

1. **Sharing**: Share on a Crew Member, phone or desktop: the share menu with `crewcubed.com/s/<code>`.
2. **Phone with Crew Cubed**: our web page, **Open in Crew Cubed**, then the **Add a Crew Member** screen:
   picture, name, description, "Comes with" (skills, schedules), apps' icons ("You connect these with your
   own accounts"), a Dept. picker, **Add to Dept.**; then the new Crew Member opens.
3. **Phone without the app**: the same page with App Store, Google Play and **What is Crew Cubed?**
4. **Computer**: the same page with **Open in the desktop app**; the desktop shows the same screen.
5. **A link that is gone**: "This link no longer works. Ask whoever sent it for a new one."

## Steps (one PR each, merged bottom up)

1. **Service: make our link and read its card.** Code store, `POST /v1/crew-members/{id}/share`,
   `GET /v1/shares/<code>` (no sign-in, rate limited). Hub actions may be called without a session.
2. **Service: add and revoke.** `POST /v1/shares/<code>/add`, `DELETE /v1/shares/<code>`.
3. **The page** at `crewcubed.com/s/<code>`, served by the service; the site forwards `/s/*` (deployed on
   Jason's go). No new domain.
4. **Phone**: Add a Crew Member screen on `crewcubed://share/<code>`, held through sign-in; Share hands out
   the new link (phone update).
5. **Desktop**: the same screen on `crew-cubed://open/share/<code>`; its Share hands out our link.

Every step: the live check (`HUB_LIVE_CHECK`) lists each hub action used; a daily run of it.

## Known limits

- A photo uploaded for one Crew Member cannot be set on a copy (the API takes library pictures only): that
  copy wears the default cube.
- The copy is a snapshot from when the link was made.
- Old `app.crewcubed.com/?share=` links keep working, on Rerun's page.
