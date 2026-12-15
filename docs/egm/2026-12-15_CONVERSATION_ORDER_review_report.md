# [CREW-CUBED] Conversation order draft rev 1 — Goldfish review (2026-12-15)

Two fresh reviewers (design, implementation readiness) read draft rev 1 against the code. Their
findings and what rev 2 does about each. Added by Crew Cubed to its fork of Rerun; not part of Rerun.

| # | Finding (short) | Sev. | Rev 2 |
|---|---|---|---|
| D1 | Desktop has no credential for the service (cookies stay on the hub origin) | high | Step 2 opens with a spike: main process reads the hub session's access token from its cookie partition, sends it as Bearer, re-reads on 401. If it fails, stop and tell Jason before steps 3-4. |
| D2 | Same Crew Member, different ids per device (`foreman` / `chief-of-staff` / Chief by name) | high | Store holds agent ids only. Chief and Rerun's Chief of Staff are never stored; Chief is added first at draw time. Unknown ids are kept, never cleaned. |
| D3 | Whole-list last-write-wins + offline + "store wins" loses pins | high | Versioned list (GET returns `version`, PUT sends it, 409 on mismatch, client re-reads and re-applies one add/remove/move). Offline changes queued per device. First move is a union. |
| D4 / R3 | Second overview reader beside Crew HQ's; refresh rule vague | med | One shared main-process reader (`crew-cubed/conversations-overview.ts`) used by Crew HQ and the Recent list; triggers and failures written down. |
| D5 / R2 | Our rows act like the dock, not the tile; lose row menu, highlight, preview | med | Written as accepted differences; our rows get a small menu (Pin/Unpin) in step 4; highlight from the page URL. |
| D6 / R4 | Dock state: null at times, includes `chief-of-staff`, single variable | med | `chief-of-staff` dropped; last list kept per workspace; null with none → Dept. list shown; only main window's publish used. |
| D7 / R6 | Hiding Rerun's list depends on its markup; blank sidebar risk | med | One finder for the wide list (`nav[aria-label] > div`); Rerun's list hidden only after ours drew; finder miss → switch hidden, Dept. list stays; e2e checks the finder. |
| D8 | Narrow layout pins and two-views D5 | low | Store pins mirrored into the narrow layout's key; edits there sent up. two-views.md D5 marked superseded. |
| R1 | No route from a page-drawn row click back to main | blocker | Bridge in our existing preload hook (`preload/crew-shell`): `crewCubedPage.open(agentId)`, main accepts it only from the main window, then sends `coworkerDockOpen` as Crew HQ does. |
| R5 | "Chief first" does not exist on the wide sidebar | major | Main process applies `chiefFirst` before sending the Recent list; Dept. mode unchanged until step 4. |
| R7 | No file list, strings, time format | major | Listed in rev 2. |
| R8 | No test plan | major | Listed in rev 2. |
