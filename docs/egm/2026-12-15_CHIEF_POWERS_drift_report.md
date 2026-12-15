# EGM drift check: `chief-powers.md` against the built stack

Date: 2026-12-15. Reviewer: fresh `egm-codebase-details` subagent, read-only, after PRs 2-4 were built.
Verdict before fixes: 14 drift items (5 major, 9 nit), one real bug, no way found for a token or a dollar
figure to reach Chief.

| # | Finding | Fixed in |
|---|---|---|
| 1 | `crew_list_templates` answer shape differs from the table. | Doc (table now matches the code). |
| 2 | "One EVAL per call" for limits; code uses one per window set, `INCRBY`. | Doc. |
| 3 | Word test skipped every code span and HTML comment. | Code (PR 2): only tool and skill names are skipped, comments read, all spans skipped only in the generated trades list. |
| 4 | Soul's money rule allowed repeating a tool's price. | Code (PR 2): "Never give dollars, prices or the credit left." Block hash updated. |
| 5 | **Bug:** a refused install (hub 4xx/404) kept its marker a day, so Chief could later switch off members an admin installed from the app. | Code (PR 3): `HubFailed` carries the status; the marker stays only after a timeout, lost connection or 5xx. Tests for timeout and refusal. |
| 6 | Doc said one marked soul line; there are two. | Doc. |
| 7 | Rule 9 in the soul missed "answer paused". | Code (PR 2). |
| 8 | Tool answer texts were not all word-checked. | Code (PR 3): every sentence the tool tests produce is checked. Doc says where. |
| 9 | Body parsed before the token lookup. | Doc (kept: the `id` is needed for -32603). |
| 10 | Store down while counting is a tool refusal, not -32603. | Doc. |
| 11 | Table missed `getWorkspace` per call and `listCoworkers` on a partial install. | Doc. |
| 12 | "Tested with a fixed clock" for pace. | Doc ("table-tested"). |
| 13 | Chief's not-active wording differs from the phone's. | Doc names both. |
| 14 | Log lines listed incompletely. | Doc lists all three. |

Open: the Lua `COUNT_SCRIPT` runs only against a JavaScript imitation in tests (no Redis or Lua on this
machine); check it once against Upstash during spike S2.
