# [CREW-CUBED] Drift report: Conversation list order, step 1 (Recent | Dept.)

Date: 2026-12-15. Reviewer: fresh subagent, read-only. Scope: step 1 claims in
`docs/crew-cubed/conversation-order.md`, the bullet in `desktop-app.md`, the user bullet in
`desktop-docs.md`, `two-views.md` D5, and design draft section A, against the code of
`apps/desktop-app` (paths below are relative to it unless they start with `apps/` or `packages/`).

## Findings

| # | Doc claim | Verdict | Evidence |
|---|---|---|---|
| 1 | The wide list is Rerun's `SimpleSidebar.tsx`, grouped by Dept. | MATCH | `apps/ui/components/workspace-view/SimpleSidebar.tsx:98-183`, `SidebarBoxSection.tsx:40-44` |
| 2 | Switch drawn after the list's heading ("Crew") | MATCH | `recent-list-script.ts:143` (`heading.after`); heading is `t('label')` = "Coworkers", renamed "Crew" by `packages/contracts/src/crew-cubed-building.ts:26` |
| 3 | Choice in `localStorage` under `crew-cubed:list-order:<workspace>`, default `dept` | MATCH | `recent-list-script.ts:28,57-60,64` |
| 4 | Dept. sections hidden by CSS `[data-crew-cubed-order="recent"] [data-crew-cubed-dept]` | MATCH | `recent-list-script.ts:5,156-157` |
| 5 | Row: cube picture, name, waiting count of the overview, age `now/5m/2h/3d/4w` | MATCH | `recent-list-script.ts:102-131`; `recent-order-model.ts:18,31-40`; `recent-order.ts:41` |
| 6 | A Crew Member in a folded Dept. is listed too | MATCH | rows come from the dock state (`recent-order.ts:80`), built from `sidebarSections(...)` regardless of fold (`apps/ui/components/desktop-shell/CoworkerDockPublisher.tsx:51`) |
| 7 | Order: Chief first, newest first, then none; ties keep dock order; `chief-of-staff` not listed | MATCH | `recent-order-model.ts:12-23`; `byRecency` (`packages/contracts/src/coworker-line.ts:44`) with stable sort; tests `test/crew-cubed-recent-order.test.ts:15-46` |
| 8 | Click opens like the dock (`IPC_EVENTS.coworkerDockOpen`) | MATCH | `recent-order.ts:90-93` -> `coworker-dock.ts:308-311` |
| 9 | No row menu, no preview line, no row highlighted | MATCH (with dead code) | nothing sets `aria-current`; the CSS rule for it remains, `recent-list-script.ts:12` |
| 10 | Finder: `aside > nav[aria-label]`, `h2` in the row above, labelled Dept. sections with fold button; nothing drawn otherwise | MATCH | `recent-list-script.ts:46-55,133-135` |
| 11 | Narrow Home under 768 px draws nothing of ours | MATCH | under `md` the page renders `SimplePhoneHome`, not `SimpleSidebar` (`apps/ui/components/layout/HomeContent.tsx:83-87,172-178`), so the finder misses |
| 12 | The test reads Rerun's sidebar source to catch a reshaping sync | MATCH | `test/crew-cubed-recent-order.test.ts:69-81` |
| 13 | Only the main process reads the hub | MATCH | `recent-order.ts:50-60`, `conversations-overview.ts:16-22` |
| 14 | Who is listed: the dock state the main window publishes (`onDockState`), the last per workspace | MATCH | `recent-order.ts:77-83`; `crew-blocks/data.ts:149-180` |
| 15 | `GET /api/v1/agents/conversations` with the window's session, through `conversations-overview.ts`, the same read Crew HQ uses | MATCH | `conversations-overview.ts:16-17` (`hubSessionFetch`); `crew-blocks/register.ts:17,228` |
| 16 | "so either one's answer updates both" | **DRIFT** | Crew HQ never subscribes: the only `onConversationsOverview` listener is `recent-order.ts:85`. A Recent read does not update Crew HQ's waiting count or hand-offs (`crew-blocks/register.ts:225-238` uses only its own call's answer). Same false claim in the code comment `conversations-overview.ts:3-4` |
| 17 | Read on a dock change once the last read is 30 s old | MATCH (see note B) | `recent-order.ts:22,62-64,82` |
| 18 | Every 30 s while visible, not minimized, and Recent picked | MATCH (see note C) | `recent-order.ts:66-75,95-99` |
| 19 | A failed read keeps the last order | MATCH | `recent-order.ts:55-58`; `overview` only replaced on success (`:85-88`) |
| 20 | Rows go to the page as `window.__crewCubedRecent({ workspace, rows })` | MATCH | `recent-order.ts:44-48`; `recent-list-script.ts:38-41` |
| 21 | Page answers through `window.crewCubedPage`: `open(agentId)`, `listOrder(order)` | MATCH | `preload/crew-shell.ts:70-75`; `shared/crew-shell/channels.ts:100-112` |
| 22 | Main answers only the main window's page on the server's own origin | MATCH | `recent-order.ts:30-34,91,96` (sender is the main webContents and its URL is same-origin as `serverOrigin()`); see note D |
| 23 | Page script draws on the next animation frame | MATCH | `hosted-page-script.ts:171,181-186` |
| 24 | Files list; strings `listOrder`, `listRecent`, `listDept`, `listWaiting`; no Rerun file touched | MATCH | `shared/crew-blocks/strings.ts:16-19`; `hosted-page.ts:8,28`; `hosted-page-script.ts:6,91,163,171` |
| 25 | Running-app check (11 members, reload, 420 px) | UNVERIFIABLE | not re-run here |
| 26 | desktop-app.md: every Crew Member once, Chief first, newest, waiting count, per workspace | MATCH | as rows 3, 5, 7 |
| 27 | desktop-docs.md: "pick Recent to list them all, Chief first ... how long ago and how many things each has waiting" | MATCH, imprecise | "them all" excludes Rerun's Chief of Staff, which keeps its own tile above; the bullet does not say the switch only shows in a wide window (not in the narrow Home) |
| 28 | two-views.md D5: pins per device and workspace, "no column, no route" | MATCH | `apps/mobile/src/components/home/usePinnedAgents.ts:7` |
| 29 | Design A: open Crew Member highlighted from the page URL | Deliberate difference | code and conversation-order.md say no highlight (row 9) |
| 30 | Design A: `recentOrder(coworkers, overviewRows, chiefId)` with `chiefFirst` | Deliberate difference | code takes two arguments and finds Chief itself with `chiefIdOf` (`recent-order-model.ts:12-15`); same result |
| 31 | Design A: "hosted-page e2e checks the finder" | Deliberate difference | replaced by the source-regex unit test (row 12); `e2e/crew-cubed-hosted-page.mjs` has no Recent check |
| 32 | Design A tests: unit test of the bridge's sender check | Not built | no test covers `fromMainPage` (`recent-order.ts:30-34`) |
| 33 | Design A: when dock state goes null, keep the last list of the same workspace | MATCH | `recent-order.ts:78` ignores null |

## Notes

**A. Drift to fix (row 16).** Either make Crew HQ listen to `onConversationsOverview` (then the doc
is right), or change conversation-order.md:44-46 and the comment in `conversations-overview.ts:3-4` to
say only that Crew HQ's reads also update the Recent list.

**B. Reads in Dept. mode and on failure.** The dock-change read (`recent-order.ts:82`) runs whatever
the order, so the hub is read even for people who never pick Recent. And since `readAt` moves only on
success, after a failed or signed-out read every dock publication triggers another read with no 30 s
throttle (`stale()` stays true). The dock publishes on activity and inbox changes, so a signed-out or
unreachable hub can be hit often. Docs omit both.

**C. The 30 s timer can run with nothing drawn.** `order` in the main process changes only when the
page calls `listOrder` (`recent-list-script.ts:69-73`), and the page calls it only while it finds the
wide list. When the list disappears (window narrowed under 768 px, another route, a page that never
finds it after a reload), `order` stays `recent` and the timer keeps reading every 30 s while visible.
The doc's "while ... Recent is picked" holds literally, but the reads serve nothing. "Visible" is
`isVisible()`, true for a window covered by others; the page then gets rows but draws only once frames
come back, as the doc says.

**D. Sender check.** `event.sender === main` plus `isSameOrigin(main.getURL(), serverOrigin())` holds
the claim. It does not check `event.senderFrame`; this is safe only because the preload runs in the
top frame (no `nodeIntegrationInSubFrames` anywhere in `src/main`). `crewCubedPage` itself is exposed
to every http(s) page of every window using the preload (`preload/crew-shell.ts:75`); only the main
window's is answered. In the other direction, `tellPageRecent` (`recent-order.ts:44-48`) runs
`executeJavaScript` on the main window with no origin check, so Crew Member names reach whatever page
the main window shows if it defines `__crewCubedRecent`. Low risk, but the origin check is one-way.

**E. Small omissions a reader would want.** The age is computed when rows are sent, so it can lag up
to 30 s, more while minimized. A workspace change clears the cached overview (`recent-order.ts:79`).
A dock state with no coworkers (null) leaves the last workspace's rows in place.

## Result

One DRIFT (row 16), plus bugs/risks in notes B, C, D. Everything else in step 1 matches the code.
