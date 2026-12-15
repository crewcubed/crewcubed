# [CREW-CUBED] Drift report: Crew HQ seasonal hats (2026-12-15)

A fresh reviewer compared `docs/crew-cubed/crew-hq.md` ("Seasonal hats") and the patch-surface row
with the code on `feat/crew-hq-seasons`.

## Fixed

| # | Finding | Fix |
|---|---|---|
| 1 | Bug: the desktop read the switch on any page of the main window; a sign-in page has no choice stored, so hats came back on for a customer who had switched them off. | Read only while the main window is on the web app's own pages. |
| 2 | Bug: before the first read the desktop assumed "on", so a customer who chose off saw hats until the read. | `seasonalThemes` is null until read; null wears no hat. |
| 3 | The doc did not say a switch flipped beside Crew HQ shows only at the next window change. | Said. |
| 4 | The desktop hint rewrite and the Title Case label were undocumented. | Documented. |
| 5 | `HQ_SEASON_HATS` also holds the art's aspect. | Documented. |
| 6 | Desktop `?season=` works in any build. | Documented (as `?hour=`). |
| 7 | The phone's demo season stayed set after leaving the demo. | Reset when the demo closes. |
| 8 | The desktop re-read the date only on a sky phase change. | Re-read at midnight (one timer, none while hidden) and on show. |

The conflict resolutions (`ForemanOrb.tsx`, `WidgetSync.tsx`, `_layout.tsx`, `AgentBuddy.tsx`) match the
patch-surface row. The reviewer could not diff commit 081c43e55 itself (no shell); the files were
checked as they are now.

## Result

Contracts 135, desktop Crew Campus 103, phone hq + settings 78 tests pass; type checks clean on all
three. In the running desktop app (dev build, fake hub, today a winter day): 46 of 46 characters wear the
Santa hat, 0 with the web app's switch off, 46 again when on.
