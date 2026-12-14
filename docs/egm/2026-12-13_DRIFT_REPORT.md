# Drift report, 2026-12-13: two views (Crew Campus view), branch feat/two-views, uncommitted tree

Scope: the three docs below, each compared to the code it describes, against `origin/dev` plus the
uncommitted work. The second view's internal value `board` is intended (stated in two-views.md) and
not reported. Plan sections for later steps are listed as "not built yet", not as drift.

## two-views.md

- **Status line is out of date (doc wrong).** Line 3 still says "DRAFT rev 2 ... not built", but
  step 2 is built (the "What is built" section describes it).
- **Chief rule not fully moved (code or doc wrong).** "What is built" says the rule (find Chief by its
  name, put it first) moved into `packages/contracts/src/crew-cubed-chief.ts`, and the State section
  says all three copies become imports. Only the phone imports it. Two desktop copies of "find Chief
  by name" remain: `apps/desktop-app/src/main/crew-cubed/local-shell/model.ts:35` and
  `apps/desktop-app/src/main/crew-blocks/data.ts:110` (`name.trim().toLowerCase() === 'chief'`).
  Either switch them to `chiefIdOf` from `@rerun/contracts` (the repo's own rule against copies), or say
  in "What is built" that they stay for now.
- **Plan sections that "What is built" overrides but which still read as current (doc wrong, minor):**
  - State and storage, and "Rerun files touched": the shared file is
    `packages/contracts/src/crew-cubed/chief.ts` behind a `./crew-cubed` export in
    `packages/contracts/package.json`. As built it is `packages/contracts/src/crew-cubed-chief.ts`,
    exported from `packages/contracts/src/index.ts`. `package.json` is not touched.
  - Layout: `SIDEBAR_PROBE` is "kept for nothing else and removed". It is still used in
    `crew-blocks/window.ts` to place Crew Campus over the chat when the window is too narrow to split.
  - Top strip: added to `CREW_SHELL_PAGES`, IPC `crew-shell:bar:*`, words in
    `shared/crew-shell/strings.ts`. As built: crew-blocks preload, `crew-blocks:*` channels, words in
    `shared/crew-blocks/strings.ts` (`viewSwitch`, `viewConversation`, `viewCampus`, `divider`).
    `crew-bar.html` is only added to the `crewShellPages` build list in `crew-cubed-vite-plugins.ts`.
    "What is built" covers the channels but not the strings or the page list.
  - The switch: the segments are "Conversation" and "Board". The code shows "Crew Campus".
  - Layout: "Under a window width of 720 px". The code (and "What is built") use 680 px.
  - Top strip "shown only on an organization's server" and "hidden on the offline page and server
    picker": as built the bar shows whenever a dock state has been published (`syncBar`,
    `latestDockState()`), whatever the server kind. Whether it hides on the offline page depends on
    the dock state being cleared, which "What is built" lists as not checked yet.
- **Decisions D1–D9:** D1, D6, D9 match the code. D3 is built on desktop only (switch, ⌘⇧B, view
  remembered per server). The menu check mark from the plan is not built.
- **Not built yet (not drift):** D2 phone sheet, D4/D5 pinned strip and pins (`ViewsFile` has no
  `pins`), D7 phone pins in Conversation view only, D8 cube fallback, phone switch and Campus WebView,
  `setSelected`/`pin` on the Campus bridge, the menu check mark.

## desktop-app.md (two views paragraph)

No drift detected. The 680 px threshold, the divider, the per-server memory, ⌘⇧B, cube click opening
the chat, Chief pinned first and Crew HQ first all match the code.

## patch-surface.md (row "After the two views")

- **Count is wrong (doc wrong).** The row says **109**. Running the doc's own command gives 110 for
  `origin/dev` today and **111** with this change: `git diff --name-only --diff-filter=M $(git
  merge-base origin/dev upstream/master)` against the work tree. The only new hooked Rerun file is
  `packages/contracts/src/index.ts`, which matches the row. The base moved from 108 to 110 after the
  previous row, so the earlier gap needs explaining too (or a row added for it).
