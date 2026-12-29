# Custom cubes: review of the design, 2026-12-29

Five reviewers with no knowledge of the conversation read `docs/crew-cubed/designs/custom-cubes.md` (scope, comprehension,
design, code, readiness). Verdict of all five: the drawing is sound, the saving was not ready. What they found, and what
became of it:

| Finding | By | Answer |
|---|---|---|
| Picking one of our cubes did not end a custom one: an uploaded picture wins | 4 of 5 | The service takes the picture off first |
| `callHubAction` cannot send a picture | 4 | It learns to, with a test |
| The code did not say which picture it belongs to | 4 | Filed under the picture's id |
| Picture saved and code lost, or two people saving, leave two truths | 3 | The picture worn decides; codes are never changed |
| Any member could read the codes of Depts. they cannot open | 1 | Read by picture id only |
| No limits on size or number of uploads | 1 | The app sends no picture: the service draws it. 20 saves in ten minutes |
| How to tint was not said; metal and light would take the color | 2 | Two pictures per part, `tint` and `over` |
| 512 pixels differs by phone | 1 | Gone: the service draws |
| Both `adapt.ts` stop at "uploaded photo" before they look for a cube | 3 | The code is looked at first |
| Limbs are drawn as they are, with no color | 2 | Limbs become a stack |
| New Crew Member has no id to save to | 4 | Made first, then dressed |
| The desktop editor had no home in Rerun's page | 2 | A window of our own, a button in the page |
| "Older apps show the right cube" was too broad | 3 | Said as it is, in the table |
| Shares, duplicates and templates were not mentioned | 1 | They start without it |
| A store of finished pictures came before any need | 1 | Dropped |
| An unknown part drew a half cube | 2 | The picture is shown instead |

Left open: an upload with a real sign-in.
