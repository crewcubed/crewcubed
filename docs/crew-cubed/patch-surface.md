# [CREW-CUBED] Patch surface: how many of Rerun's own files Crew Cubed changes

Every Rerun release that touches a file Crew Cubed changed needs a hand merge (as 0.13.0 did, PR #46,
19 files). The fewer of Rerun's files we change, the more of Rerun's releases the hourly follow job
(`crew-cubed-follow-rerun.yml`) merges and ships by itself.

Counted with

```sh
git diff --name-only --diff-filter=M $(git merge-base origin/dev upstream/master) origin/dev | wc -l
```

| | Modified Rerun files |
|---|---|
| `origin/dev` at f3477f16 (Rerun 0.13.0, 14ad71f4) | **181** (87 apps/mobile, 47 packages/i18n, 42 apps/desktop-app, 5 other) |
| After PR #47 | **115** (67 back to Rerun's, 1 newly hooked) |
| After the desktop build-variables step | **107** (8 more back to Rerun's) |
| After the window-titles step | **103** (4 more back to Rerun's) |
| After the local shell pages | **106** (3 newly hooked: `quick-ask.ts`, `notch-island.ts`, `preload/index.ts`) |
| After the shell pictures | **108** (1 newly hooked: `coworker-dock-state.ts`; also counts `apps/mobile/src/components/home/HomeScreen.tsx`, hooked in a10c6aaad and listed below) |
| `origin/dev` at 1f7186620 (after PRs #57–#60) | **110** (2 counted since the shell pictures row, not listed here) |
| After the two views (Crew Campus view) | **111** (1 newly hooked: `packages/contracts/src/index.ts`, one marked line exporting `crew-cubed-chief.ts`, the Chief rule the phone and the desktop app share) |
| After cube faces | **111** (none newly hooked: `AgentBuddy.tsx`, `new-coworker.tsx`, `electron-builder.config.ts` and `packages/contracts/src/index.ts` already carried Crew Cubed lines; the cube rule is `packages/contracts/src/crew-cubed-cubes.ts`) |
| After template cards | **111** (none newly hooked: `CoworkerLooks.tsx` and `packages/contracts/src/index.ts` already carried Crew Cubed lines; the badge is drawn by our page script, `src/main/crew-cubed/template-cards-script.ts`) |
| After the pinned-face menu | **112** (1 newly hooked: `apps/mobile/src/components/home/PinnedGrid.tsx`, a `chiefId` prop and no Unpin on Chief; the desktop menu is our page script, `src/main/crew-cubed/face-menu-script.ts`) |
| After Box becomes Building | **112** (none newly hooked: `apps/mobile/src/i18n/messages.ts` and `packages/contracts/src/index.ts` already carried Crew Cubed lines; the desktop renaming is our page script, `src/main/crew-cubed/building-text.ts`) |
| After Building in the other languages | **112** (none newly hooked: `apps/mobile/src/i18n/messages.ts` carries one more marked import; the texts are our own files in `apps/mobile/crew-cubed/building-texts/`) |
| After cube portraits | **112** (none newly hooked: `electron-builder.config.ts` already carried a Crew Cubed line; the cubes are our page script, `src/main/crew-cubed/portrait-cubes-script.ts`) |
| After the list-row menu | **114** (2 newly hooked: `apps/mobile/src/components/home/CoworkerRow.tsx`, an `onLongPress` prop, and its test) |
| After Crew Member, Dept. and Title Case | **115** (1 newly hooked: `apps/mobile/jest.config.js`, one setup file of ours so Rerun's phone tests read Rerun's English; the words come from `crew-cubed-building.ts` and are checked by our own tests) |
| After the phone Preferences rows | **116** (1 newly hooked: `apps/mobile/src/components/settings/PreferencesSheet.tsx`, three marked lines using `CrewCubedPreferences.tsx`: the account photo, bold Workspace and AI Providers, provider logos) |
| After Crew HQ step 1 (baseline and model) | **116** (none newly hooked: `packages/contracts/src/index.ts` already carried Crew Cubed lines and gains one more, `export * from './crew-cubed-hq.js' // [CREW-CUBED] Crew HQ`; the model is our own `packages/contracts/src/crew-cubed-hq*.ts`, docs/crew-cubed/crew-hq.md) |
| After Crew HQ step 4 (3D removed) | **116** (none newly hooked, none unhooked: the 3D view, three.js and their tests were Crew Cubed's own added files, and "Crew Campus" became "Crew HQ" only in our own files; the hooks marked `// [CREW-CUBED] Blocks` keep their mark) |
| After Crew HQ on the phone (steps 5-7) | **117** (1 newly hooked: `apps/mobile/jest.resolver.js`, one marked fallback so Jest reads `foo.webp` as `foo@2x.webp` the way Metro does; `HomeScreen.tsx`, already hooked, gains marked lines for the Conversation / Crew HQ switch and the body; the screen, its art and the dev-only `src/app/crew-hq-demo.tsx` are our own files) |
| After the phone template library | **117** (recounted 2026-12-15 with the command above on `origin/dev` at 3eb63a9d8; the earlier rows were one high, and `WidgetSync.tsx` / `WidgetSync.test.tsx`, hooked by 052643262 "widgets and Live Activity show our cube agents", had no history row. 2 newly hooked: `apps/mobile/src/app/_layout.tsx`, the two `templates` screens inside the signed-in guard, and `apps/mobile/src/components/home/HomeHeader.tsx`, the Templates button; `HomeScreen.tsx` already carried Crew Cubed lines and gains the empty-board Browse Templates line; docs/crew-cubed/phone-template-library.md) |
| After merging Crew HQ with the phone template library | **118** (recounted 2026-12-15 on `feat/crew-hq-2d`, same merge base; both sets of hooks together: the template library's 2 plus Crew HQ's `jest.resolver.js`; `HomeScreen.tsx` carries the lines of both) |
| After the library scope on the phone | **118** (none newly hooked: `packages/contracts/src/index.ts` gains `export * from './crew-cubed-template-scope.js'`; Rerun's `library-scope.ts` and `organization-reach.ts` stay untouched, the phone's copy of their rule is our own `crew-cubed-template-scope.ts`, held to the web's answers by `apps/ui/lib/templates/crew-cubed-template-scope.test.ts`, also our own) |
| After app sign-in in an in-app window | **+1** (1 newly hooked: `apps/desktop-app/src/main/main-window.ts`, which keeps the web app's sign-in popups in the app's session through `crew-cubed/sign-in-window.ts`; `identity.ts` already carried Crew Cubed lines and drops `oauth`) |
| After the Crew Cubed service contract | **+0** (none newly hooked: `packages/contracts/src/index.ts` gains `export * from './crew-cubed-service.js'`; the phone's disconnect and remove menu, PR 84, hooked `apps/mobile/src/components/coworker/CoworkerApps.tsx` and `apps/mobile/src/app/coworker/[id]/apps.tsx` with an `onManage` prop: +2) |
| After the Core Crew on the phone | **+0** (none newly hooked: `apps/mobile/src/app/_layout.tsx` gains the `templates/core/[id]` screen line; `packages/contracts/src/index.ts` gains `export * from './crew-cubed-hub-routes.js'`; the tab, the detail page, the Dept. picker and the service calls are our own files) |
| After New Dept. on the phone | **+0** (none newly hooked: `apps/mobile/src/components/home/HomeScreen.tsx`, already hooked, gains three marked lines: the import and use of `crew-cubed-add-menu.ts` for Home's **+**, and Crew HQ's `onBoardChanged`; Rerun's `HomeHeader.tsx` is untouched) |
| After phone pins saved to the person | **+0** (none newly hooked: `apps/mobile/src/components/home/HomeScreen.tsx`, already hooked, gains the import of `crew-cubed-pins.ts` and wraps `usePinnedAgents()` in `useServicePins` on its marked Chief line; Rerun's `usePinnedAgents.ts` is untouched; docs/crew-cubed/conversation-order.md step 3) |
| After Seasonal themes (Rerun's holiday theme, RER-1099, cherry-picked) | **+0** newly hooked: `PreferencesSheet.tsx`, already hooked, gains two marked lines (the switch shows in every Crew HQ season). The three cherry-picked Rerun commits are Rerun's own lines and drop out of the count at the next sync. Their conflicts kept our files: `ForemanOrb.tsx` (Chief, not the Santa ball), `WidgetSync.tsx` (cube faces), `_layout.tsx` (our screens, inside Rerun's `HolidayTheme`), `AgentBuddy.tsx` (both imports) |
| After the credit balance in AI Providers | **+2** (2 newly hooked: `apps/mobile/src/components/providers/ProvidersList.tsx`, a marked `creditsLeft` prop one marked line under the Included row, and a marked check that hides the Included title from a workspace without credits, and `apps/mobile/src/components/providers/screens.tsx`, which reads it with our `useCrewCubedCreditsLeft`; the desktop line is our page script, `upgrades-nav-script.ts`) |
| After Chief asks an admin | **+0** (none newly hooked: `apps/desktop-app/src/main/index.ts` gains an import and `registerCrewRequests()`, `electron.vite.config.ts` one preload in its marked line, `apps/mobile/src/app/_layout.tsx` the watcher and the `chief-requests` screen; the rest are our own files) |
| After Chief opens Settings | **+1** (1 newly hooked: `apps/mobile/src/lib/url.ts`, an import and one marked line in `openExternalUrl`; `apps/desktop-app/src/main/main-window.ts`, already hooked, gains an import and one marked line in `openLink`) |
| After Depts. in an invitation and billing in the app | **+0** (none newly hooked: `apps/desktop-app/src/main/index.ts` gains an import and `registerInviteDepts()`, `main-window.ts` an import and one marked line in `openLink`; the rest are our own files) |
| After Invite Members on the phone | **+0** (none newly hooked: `apps/mobile/src/components/settings/PreferencesSheet.tsx` gains a marked `useTranslations` line and one marked row; the screen, its route and texts are our own files) |
| After Billing in the phone Preferences and steady native menus | **+2** newly hooked: `apps/mobile/src/components/ui/NativeMenu.tsx` (every `Host` ignores the safe area) and `GroupedList.tsx` (the switch sits in the middle of its row); `PreferencesSheet.tsx`, already hooked, gains one marked line (`BillingRow`, in `CrewCubedPreferences.tsx`) |
| After our own pages on GitHub | **+11** (Rerun's root pages, the issue forms and the two app READMEs are replaced whole and listed in `CREW_CUBED_OWN`, so a sync keeps ours; the sync guide moved to `docs/crew-cubed/sync.md`) |
| After Chief speaks our words | **+4** (`ChiefOfStaffCard.tsx`, `ConversationPane.tsx`, `Messages.tsx` and `QuestionWidget.tsx` on the phone: an import and a marked line or two each, using `crew-cubed-chief-words.ts`; the desktop's part is our own page script) |
| After the tests delete their temporary folders | **+1** (newly hooked: `apps/desktop-app/vitest.config.ts`, a `globalSetup` entry; the clean-up is our own file, `test/crew-cubed-temp-folder.ts`, so Rerun's tests stay as they are) |
| After Crew Collab in the apps | **+1** newly hooked: `apps/mobile/src/app/(tabs)/_layout.tsx` (an import, two marked lines, the marked Collab tab and the Vault's place); `PreferencesSheet.tsx`, already hooked, gains the Vault's row; `packages/contracts/src/index.ts` and `electron.vite.config.ts`, already hooked, gain one marked line each; the rest are our own files (crew-collab.md) |
| After Rerun desktop 0.19.2 (2026-12-29) | **+5** newly hooked on the phone: `chat/ChatFace.tsx` (the cube, not Rerun's box acting out a tool), `watch/WatchSync.tsx` and `widgets/FacePicture.tsx` (cube faces, through our `widgets/crew-cubed-face-picture.tsx`), and two tests (`billing.test.tsx`, `PaidAppScreen.test.tsx`: our address). `app.config.ts`, already hooked, leaves out Rerun's Apple Watch app and CarPlay (`NOT_OURS_YET`): they carry Rerun's name and app group, and Apple has not granted them to our team |
| After Rerun desktop 0.21.0 (2026-12-30) | **+7**: `floating-page.ts` (our own dock and island count as the page their window waits for: without it they close at once) and its test, a mock line in `coworker-dock-frozen.test.ts` and `mission-control.test.ts`, `apps/mobile/react-native.config.js` with `app.config.ts` (health data from the phone is off unless `RERUN_MOBILE_HEALTH=on`: Apple and Google review it on its own, and nobody asked for it yet), `AppLockGate.test.tsx` (our name). `CoworkerFace.tsx` takes Rerun's `act` and shows it as awake or not |

New Crew Cubed-only files (`git diff --diff-filter=A`) never clash: Rerun has no file of that name.

## The three buckets

- **(a) Rerun's settings can do it**: the 0.13.0 white-label build variables
  (`RERUN_DESKTOP_PRODUCT_NAME`, `_APP_ID`, `_EXECUTABLE`, `_ICONS`, `_UPDATE_URL`, `_DEFAULT_URL`),
  the workspace brand (`me.workspace.brand`, filled into `{brand}`), or a `{brand}` text.
- **(b) Can move into a Crew Cubed-only file**, hooked from Rerun's file by one marked line at most
  (as `apps/desktop-app/src/main/crew-cubed/` already does).
- **(c) Must stay a patch**: no setting reaches it, or a constraint keeps it (Rerun's update feed refused,
  the AGPL source link in the phone settings, no "Rerun" in front of a person).

## Done in this change (67 files back to exactly Rerun's)

| Files | Was | Now |
|---|---|---|
| `packages/i18n/messages/*/desktopApp.json` (14) + `.i18n-lock.json` | "Rerun" replaced by `{brand}` / Crew Cubed in each language | (b) `apps/desktop-app/src/shared/crew-cubed-messages.ts` renames Rerun's leftover names when the texts load; one marked line in `src/shared/messages.ts`. Tested in `test/crew-cubed-messages.test.ts`: no text names Rerun, in any language. |
| `packages/i18n/messages/*/mobileCoworker.json` (16), `*/mobileSettings.json` (16) | Crew Cubed's cube hint, the cube picker words ("Pick a cube", the save error) and the AGPL "Source code" row added to each pack | (b) `apps/mobile/src/config/crew-cubed-messages.ts`, merged into each pack by `withCrewCubedTexts` in `src/i18n/messages.ts` (already ours). Tested in `crew-cubed-messages.test.ts`. |
| `apps/mobile/locales/*.json` (16) | iOS permission prompts said Crew Cubed | (b) Crew Cubed's copies in `apps/mobile/crew-cubed/locales/`; `app.config.ts` (already ours) points there. Ours also cover calls: the microphone prompt names them and the speech prompt is translated (2026-12-30). `app.json`'s own prompts say Crew Cubed and Crew Member. |
| `apps/desktop-app/README.md`, `apps/mobile/README.md` | Crew Cubed READMEs | (b) `docs/crew-cubed/desktop-app.md`, `docs/crew-cubed/mobile-app.md` |
| `apps/docs/desktop-app.mdx`, `apps/docs/self-host/desktop.mdx` | The only two rebranded pages of Rerun's docs site | (b) `docs/crew-cubed/desktop-docs.md`. Crew Cubed does not publish `apps/docs` (no workflow builds it) and its other pages still say Rerun. |

`node scripts/crew-cubed-sync.mjs --check` now also checks the three hooks are still there and that no
file in `apps/mobile/crew-cubed/locales` names Rerun.

**Mobile release note:** the iOS permission prompts moved folder. The texts are the same, but the Expo
config changed, so the next phone release is probably a store build rather than an over-the-air update
(EAS refuses the update if the fingerprint moved).

## Next steps, not done here (need a desktop release to prove)

1. **Desktop identity from the build variables: DONE.** Crew Cubed's identities, server and feed
   live in `src/shared/crew-cubed-brand.ts`. `crew-cubed-build-env.ts` passes them to the build
   through Rerun's `RERUN_DESKTOP_PRODUCT_NAME`, `_APP_ID`, `_EXECUTABLE`, `_ICONS`, `_DEFAULT_URL` and
   `_UPDATE_URL`; both build configs import `crew-cubed-build-env.apply.ts` (one marked line each), so
   dev, CI, the release and the follow job need no settings. A variable already set wins. Our feed is
   still uploaded to GitHub Releases (`desktopPublish` treats it as GitHub). Icons moved to
   `resources/crew-cubed/icons/` with `scripts/crew-cubed-make-icons.mjs`. The app ids and executables
   did not change, so installed apps keep updating. Still to prove with the next desktop release:
   the installed app's name, icon and `app-update.yml` (a local package check was blocked by a full disk).
2. **Desktop window titles: DONE.** The four `src/renderer/*.html` files are Rerun's again. A build
   plugin in the Crew Cubed-only `crew-cubed-vite-plugins.ts` (one marked line in
   `electron.vite.config.ts`) writes the built app's name into `<title>Rerun</title>`, so no window
   shows "Rerun" before `mount.tsx` sets the title. Test: `test/crew-cubed-page-titles.test.ts`.
3. **`make-icons.mjs`: DONE** with step 1.
4. **Ask Rerun for nothing.** Every step above uses what Rerun already ships; Crew Cubed never contacts Rerun.

## Every modified Rerun file left, with its bucket

| File | Bucket | Why it stays (or how it could go) |
|---|---|---|
| `.github/workflows/ci.yml` | a | CI desktop build opens app.crewcubed.com (`RERUN_DESKTOP_DEFAULT_URL`). Could go: build-config.ts already defaults stable/staging to app.crewcubed.com; left until the build-config patch itself goes. |
| `apps/desktop-app/e2e/self-hosted.mjs` | c | E2E expectations of the Crew Cubed app name and button text. |
| `apps/desktop-app/e2e/update-loop.mjs` | c | E2E expectations of the Crew Cubed app name and button text. |
| `apps/desktop-app/electron-builder.config.ts` | c | Loads Crew Cubed's build variables; GitHub publish, icns/ico icons, mac artifact name without a space, helper binary name, Info.plist prompts, linux maintainer. Publish could be `RERUN_DESKTOP_UPDATE_URL`; GitHub upload and the prompts stay. |
| `apps/desktop-app/electron.vite.config.ts` | c | Loads Crew Cubed's build variables and its page-title plugin (marked lines), the local shell pages' inputs (one marked line), plus the Crew HQ (Blocks) hook lines, marked `// [CREW-CUBED] Blocks`; menu.ts and index.ts also hold the docs URL, product name and the hosted-page import. Already minimal: one marked line per hook. |
| `apps/desktop-app/native/mac/screen-helper.swift` | c | Screen helper binary named `crew-cubed-screen-helper` and its Accessibility message: macOS shows the binary name in its permission list. |
| `apps/desktop-app/native/win/smoke.mjs` | c | Screen helper binary named `crew-cubed-screen-helper` and its Accessibility message: macOS shows the binary name in its permission list. |
| `apps/desktop-app/resources/background.png` | c | Crew Cubed tray icon and installer background: loaded by fixed path, no setting for them. |
| `apps/desktop-app/resources/background@2x.png` | c | Crew Cubed tray icon and installer background: loaded by fixed path, no setting for them. |
| `apps/desktop-app/resources/tray/tray.png` | c | Crew Cubed tray icon and installer background: loaded by fixed path, no setting for them. |
| `apps/desktop-app/resources/tray/trayTemplate.png` | c | Crew Cubed tray icon and installer background: loaded by fixed path, no setting for them. |
| `apps/desktop-app/resources/tray/trayTemplate@2x.png` | c | Crew Cubed tray icon and installer background: loaded by fixed path, no setting for them. |
| `apps/desktop-app/scripts/build-native.mjs` | c | Screen helper binary named `crew-cubed-screen-helper` and its Accessibility message: macOS shows the binary name in its permission list. |
| `apps/desktop-app/src/main/coworker-dock.ts` | c | Crew HQ (Blocks) and local shell pages hook lines, marked `// [CREW-CUBED] Blocks` and `// [CREW-CUBED] local shell pages`: `crewBlocksDockState` (Blocks) and `crewShellUrl` (local shell pages; `floating-page.ts` knows them by `isCrewShellPageOf`). Already minimal: one marked line per hook. |
| `apps/desktop-app/src/main/deep-links.ts` | c | Registers both the `crew-cubed` scheme and Rerun's `rerun-desktop` scheme the hub hands back. |
| `apps/desktop-app/src/main/identity.ts` | c | Registers both the `crew-cubed` scheme and Rerun's `rerun-desktop` scheme the hub hands back. |
| `apps/desktop-app/src/main/main-window.ts` | c | Keeps the web app's sign-in popups (`rerun-sign-in`, `composio-oauth`, `managed-oauth`, `mcp-oauth`) inside the app instead of the system browser (connecting an app showed "Not found" on app.crewcubed.com, 2026-12-15). One marked line keeps the payment window from taking the full screen. |
| `apps/desktop-app/src/main/index.ts` | c | Crew HQ (Blocks) and local shell pages hook lines, marked `// [CREW-CUBED] Blocks` and `// [CREW-CUBED] local shell pages`; menu.ts and index.ts also hold the docs URL, product name and the hosted-page import. Already minimal: one marked line per hook. |
| `apps/desktop-app/src/main/menu.ts` | c | The Licenses item (must stay, as on the phone) and the About line; Crew HQ (Blocks) hook lines, marked `// [CREW-CUBED] Blocks`; menu.ts and index.ts also hold the docs URL, product name and the hosted-page import. Already minimal: one marked line per hook. |
| `apps/mobile/src/components/home/CoworkerRow.test.tsx` | c | List-row menu: a long press calls `onLongPress`, a tap still opens the conversation (one test marked `[CREW-CUBED] row menu`). |
| `apps/mobile/jest.config.js` | c | Crew Member and Dept.: adds `crew-cubed/jest.rerun-words.js` to `setupFiles`, so Rerun's tests read Rerun's English; ours unmock it. |
| `apps/mobile/src/components/settings/PreferencesSheet.tsx` | c | Preferences: the profile circle shows the account photo (`AccountPhoto`), Workspace and AI Providers are bold, the AI Providers row carries the workspace's provider logos (`CrewCubedPreferences.tsx`). |
| `apps/mobile/src/components/home/CoworkerRow.tsx` | c | List-row menu: an `onLongPress` prop passed to the row's `Pressable` (docs/crew-cubed/face-menu.md), three lines marked `[CREW-CUBED] row menu`. |
| `apps/mobile/src/components/home/HomeScreen.tsx` | c | Chief is always the first pinned coworker on the phone (a10c6aaad), marked `[CREW-CUBED]`. Added to this table late: it was hooked without a row. Also passes `chiefId` to `PinnedGrid` (pinned-face menu), builds the list-row menu (`rowMenu`, marked `[CREW-CUBED] row menu`), and shows Browse Templates on an empty board (`[CREW-CUBED] template library`). Also the Conversation / Crew HQ switch (`useHomeView`, `SegmentedControl`) and the `HqScreen` body (`[CREW-CUBED] Crew HQ`, not in the sidebar layout), which receives the pinned faces and the inbox count; the by-Dept. sections name Chief's Dept. "Chief's Office" (`[CREW-CUBED] Chief's Office`). Pins are saved to the person's account by wrapping `usePinnedAgents()` in `useServicePins` (`[CREW-CUBED] Chief, pins saved to the person's account`). |
| `apps/mobile/src/app/_layout.tsx` | c | Phone template library: declares `templates/index` and `templates/[slug]` inside `Stack.Protected` so the library stays behind sign-in, two lines marked `[CREW-CUBED] template library`. |
| `apps/mobile/src/components/home/HomeHeader.tsx` | c | Phone template library: the Templates button (`TemplatesButton`, `CrewCubedTemplateEntry.tsx`) after the inbox button, plus its import, marked `[CREW-CUBED] template library`. |
| `apps/mobile/src/components/home/PinnedGrid.tsx` | c | Pinned-face menu: a `chiefId` prop, and the long-press menu drops Unpin on Chief (docs/crew-cubed/face-menu.md), three lines marked `[CREW-CUBED] Chief`. |
| `apps/desktop-app/src/main/coworker-dock-state.ts` | c | Local shell pages: `cleanLook` keeps the picture a coworker wears (`lookPictureOf`, crew-cubed/look-picture.ts) so the dock and island can show it; one marked line and its import, `// [CREW-CUBED] local shell pages`. |
| `apps/desktop-app/src/main/notch-island.ts` | c | Local shell pages: the `loadURL` line and its import pick the shell's own island on an organization's server, marked `// [CREW-CUBED] local shell pages` (docs/crew-cubed/local-shell-pages.md). One marked line per hook. |
| `apps/desktop-app/src/main/quick-ask.ts` | c | Local shell pages: the `loadURL` line and its import pick the shell's own Quick Ask on an organization's server, marked `// [CREW-CUBED] local shell pages`. One marked line per hook. |
| `apps/desktop-app/src/main/remote-computer/index.ts` | c | Computer control texts and names a person sees (work folder `~/Crew Cubed`, process name, "Update Crew Cubed", `.crew-cubed-part`). |
| `apps/desktop-app/src/main/remote-computer/screen/controller.ts` | c | Computer control texts and names a person sees (work folder `~/Crew Cubed`, process name, "Update Crew Cubed", `.crew-cubed-part`). |
| `apps/desktop-app/src/main/remote-computer/screen/helper.ts` | c | Screen helper binary named `crew-cubed-screen-helper` and its Accessibility message: macOS shows the binary name in its permission list. |
| `apps/desktop-app/src/main/remote-computer/screen/index.ts` | c | Computer control texts and names a person sees (work folder `~/Crew Cubed`, process name, "Update Crew Cubed", `.crew-cubed-part`). |
| `apps/desktop-app/src/main/remote-computer/worker-host.ts` | c | Computer control texts and names a person sees (work folder `~/Crew Cubed`, process name, "Update Crew Cubed", `.crew-cubed-part`). |
| `apps/desktop-app/src/main/updater.ts` | c | `packagedFeedPointsAtOfficialRerun`: refuses a feed on downloads.rerun.build. Must stay (constraint). |
| `apps/desktop-app/src/preload/index.ts` | c | Local shell pages: one marked import of `./crew-shell`, the bridge of the shell's own Quick Ask, island and dock pages (it must live in the same sandboxed preload bundle). |
| `apps/desktop-app/src/renderer/src/offline.tsx` | c | Window titles and the offline/server pages' download link and placeholder: no setting for them. |
| `apps/desktop-app/src/renderer/src/server.tsx` | c | Window titles and the offline/server pages' download link and placeholder: no setting for them. |
| `apps/desktop-app/src/shared/messages.ts` | b | NEW in this PR: one marked line, `renameRerun`, replacing 13 desktopApp.json files and the i18n lock. |
| `apps/desktop-app/src/worker/computer-worker.ts` | c | Computer control texts and names a person sees (work folder `~/Crew Cubed`, process name, "Update Crew Cubed", `.crew-cubed-part`). |
| `apps/desktop-app/src/worker/files.ts` | c | Computer control texts and names a person sees (work folder `~/Crew Cubed`, process name, "Update Crew Cubed", `.crew-cubed-part`). |
| `apps/desktop-app/test/remote-files.test.ts` | c | Computer control texts and names a person sees (work folder `~/Crew Cubed`, process name, "Update Crew Cubed", `.crew-cubed-part`). |
| `apps/desktop-app/test/remote-screen.test.ts` | c | Screen helper binary named `crew-cubed-screen-helper` and its Accessibility message: macOS shows the binary name in its permission list. |
| `apps/desktop-app/vitest.config.ts` | c | `globalSetup` runs `test/crew-cubed-temp-folder.ts`: the tests' temporary folders go in one folder, deleted when the run ends. |
| `apps/mobile/.env.example` | c | App name, bundle ids, scheme, hub URLs, EAS profiles. Expo has no white-label setting for these. |
| `apps/mobile/app.config.ts` | c | App name, bundle ids, scheme, hub URLs, EAS profiles. Expo has no white-label setting for these. |
| `apps/mobile/app.json` | c | App name, bundle ids, scheme, hub URLs, EAS profiles. Expo has no white-label setting for these. |
| `apps/mobile/assets/images/adaptive-icon-monochrome.png` | c | Crew Cubed app and notification icons, referenced by app.json. |
| `apps/mobile/assets/images/icon.png` | c | Crew Cubed app and notification icons, referenced by app.json. |
| `apps/mobile/assets/images/notification-icon.png` | c | Crew Cubed app and notification icons, referenced by app.json. |
| `apps/mobile/assets/images/widget-logo.png` | c | Crew Cubed app and notification icons, referenced by app.json. |
| `apps/mobile/eas.json` | c | App name, bundle ids, scheme, hub URLs, EAS profiles. Expo has no white-label setting for these. |
| `apps/mobile/modules/composer-paste/android/src/test/java/expo/modules/composerpaste/ComposerPasteReceiverTest.kt` | c | The `crewcubed://` scheme and `com.crewcubed.app` ids in native code, plugins and dev scripts: a phone with both apps must not route Rerun's links to us. |
| `apps/mobile/modules/composer-paste/android/src/test/java/expo/modules/composerpaste/PasteMenuTrackerTest.kt` | c | The `crewcubed://` scheme and `com.crewcubed.app` ids in native code, plugins and dev scripts: a phone with both apps must not route Rerun's links to us. |
| `apps/mobile/modules/live-update/android/src/main/java/expo/modules/liveupdate/LiveUpdateModule.kt` | c | The `crewcubed://` scheme and `com.crewcubed.app` ids in native code, plugins and dev scripts: a phone with both apps must not route Rerun's links to us. |
| `apps/mobile/modules/push-portrait/android/src/main/java/expo/modules/pushportrait/PushSender.kt` | c | The `crewcubed://` scheme and `com.crewcubed.app` ids in native code, plugins and dev scripts: a phone with both apps must not route Rerun's links to us. |
| `apps/mobile/modules/push-portrait/android/src/test/java/expo/modules/pushportrait/PortraitPresentationDelegateTest.kt` | c | The `crewcubed://` scheme and `com.crewcubed.app` ids in native code, plugins and dev scripts: a phone with both apps must not route Rerun's links to us. |
| `apps/mobile/modules/push-portrait/android/src/test/java/expo/modules/pushportrait/PushSenderTest.kt` | c | The `crewcubed://` scheme and `com.crewcubed.app` ids in native code, plugins and dev scripts: a phone with both apps must not route Rerun's links to us. |
| `apps/mobile/plugins/with-notification-service.test.ts` | c | The `crewcubed://` scheme and `com.crewcubed.app` ids in native code, plugins and dev scripts: a phone with both apps must not route Rerun's links to us. |
| `apps/mobile/scripts/capture-store-shots.mjs` | c | The `crewcubed://` scheme and `com.crewcubed.app` ids in native code, plugins and dev scripts: a phone with both apps must not route Rerun's links to us. |
| `apps/mobile/src/api/client.test.ts` | c | Test expectations of the Crew Cubed name, scheme or hub: they follow the code they test. |
| `apps/mobile/src/api/models.test.ts` | c | Test expectations of the Crew Cubed name, scheme or hub: they follow the code they test. |
| `apps/mobile/src/app/coworker/[id]/look.tsx` | c | Crew Cubed features: cube agents, email-only sign-in, the cube orb and sign-in board. ForemanOrb, AuthBoard and look.tsx are already whole-file "ours wins" in the sync script. |
| `apps/mobile/src/app/new-coworker.tsx` | c | Crew Cubed features: cube agents, email-only sign-in, the cube orb and sign-in board. ForemanOrb, AuthBoard and look.tsx are already whole-file "ours wins" in the sync script. |
| `apps/mobile/src/auth/apple.android.test.ts` | c | Auth redirect `crewcubed://auth/callback`, Google client ids, offline text. |
| `apps/mobile/src/auth/apple.android.ts` | c | Auth redirect `crewcubed://auth/callback`, Google client ids, offline text. |
| `apps/mobile/src/auth/auth-flow.android.test.ts` | c | Auth redirect `crewcubed://auth/callback`, Google client ids, offline text. |
| `apps/mobile/src/auth/auth-flow.android.ts` | c | Auth redirect `crewcubed://auth/callback`, Google client ids, offline text. |
| `apps/mobile/src/auth/google.test.ts` | c | Auth redirect `crewcubed://auth/callback`, Google client ids, offline text. |
| `apps/mobile/src/auth/google.ts` | c | Auth redirect `crewcubed://auth/callback`, Google client ids, offline text. |
| `apps/mobile/src/auth/second-step.test.ts` | c | Auth redirect `crewcubed://auth/callback`, Google client ids, offline text. |
| `apps/mobile/src/auth/sign-in.ts` | c | Auth redirect `crewcubed://auth/callback`, Google client ids, offline text. |
| `apps/mobile/src/cloud-oss/environments.ts` | c | Support chat, store listing ids and hub environments of Crew Cubed. |
| `apps/mobile/src/components/auth/AuthBoard.tsx` | c | Crew Cubed features: cube agents, email-only sign-in, the cube orb and sign-in board. ForemanOrb, AuthBoard and look.tsx are already whole-file "ours wins" in the sync script. |
| `apps/mobile/src/components/auth/SignInSheet.tsx` | c | Crew Cubed features: cube agents, email-only sign-in, the cube orb and sign-in board. ForemanOrb, AuthBoard and look.tsx are already whole-file "ours wins" in the sync script. |
| `apps/mobile/src/components/auth/steps/StartStep.tsx` | c | Crew Cubed features: cube agents, email-only sign-in, the cube orb and sign-in board. ForemanOrb, AuthBoard and look.tsx are already whole-file "ours wins" in the sync script. |
| `apps/mobile/src/components/buddy/AgentBuddy.tsx` | c | Crew Cubed features: cube agents, email-only sign-in, the cube orb and sign-in board. ForemanOrb, AuthBoard and look.tsx are already whole-file "ours wins" in the sync script. |
| `apps/mobile/src/components/chat/origins/RunOrigins.tsx` | c | Smart routing names the included model Crew Cubed. |
| `apps/mobile/src/components/home/SideRail.tsx` | c | No Rerun referral row, as in Preferences. |
| `apps/mobile/src/components/auth/steps/ServerStep.tsx` | c | The example address does not name Rerun. |
| `apps/mobile/src/components/computers/ComputerScreens.tsx` | c | Link a Computer shares crewcubed.com's download page (`DESKTOP_DOWNLOAD_URL` in `config/brand.ts`), not rerun.build's. |
| `apps/mobile/src/components/ui/CoworkerFace.tsx` | c | Draws the cube agent (`AgentBuddy`) where Rerun draws its box from the front (`FrontBuddy`, 0.18.0): Home, chat, details, inbox. |
| `apps/mobile/src/components/chat/ChatFace.tsx` | c | The cube agent beside the line that says what a coworker is doing, in place of Rerun's `FrontBuddy` holding a tool. |
| `apps/mobile/src/watch/WatchSync.tsx` | c | Watch faces drawn as cubes (`CubeFacePicture`), for when the watch app comes in. |
| `apps/mobile/src/widgets/FacePicture.tsx` | c | Exports `FACE_SETTLE_MS` and `exportSizeOf` for `crew-cubed-face-picture.tsx`. |
| `apps/mobile/src/components/billing/billing.test.tsx`, `apps/mobile/src/components/paid-apps/PaidAppScreen.test.tsx` | c | Test expectations of our address. |
| `apps/mobile/src/components/ui/NativeMenu.tsx` | c | Every `Host` has `ignoreSafeArea="all"`, as Rerun gave `SegmentedControl` (#3025): without it a menu scrolled under the status bar could stay drawn over the next row. Drop it once Rerun does the same. |
| `apps/mobile/src/components/ui/GroupedList.tsx` | c | `SwitchRow` centres its switch, which React Native puts at the top of the row on iOS. |
| `apps/mobile/src/components/buddy/look.ts` | c | Crew Cubed features: cube agents, email-only sign-in, the cube orb and sign-in board. ForemanOrb, AuthBoard and look.tsx are already whole-file "ours wins" in the sync script. |
| `apps/mobile/src/components/chat/AgentModelSheet.test.tsx` | c | Test expectations of the Crew Cubed name, scheme or hub: they follow the code they test. |
| `apps/mobile/src/components/chat/hitl/SecretService.test.tsx` | c | Test expectations of the Crew Cubed name, scheme or hub: they follow the code they test. |
| `apps/mobile/src/components/chat/markdown/blocks.test.ts` | c | Test expectations of the Crew Cubed name, scheme or hub: they follow the code they test. |
| `apps/mobile/src/components/chat/markdown/short-link.test.ts` | c | Test expectations of the Crew Cubed name, scheme or hub: they follow the code they test. |
| `apps/mobile/src/components/coworker/CoworkerDetails.test.tsx` | c | Test expectations of the Crew Cubed name, scheme or hub: they follow the code they test. |
| `apps/mobile/src/components/home/account-actions.test.ts` | c | Support chat, store listing ids and hub environments of Crew Cubed. |
| `apps/mobile/src/components/home/account-actions.ts` | c | Support chat, store listing ids and hub environments of Crew Cubed. |
| `apps/mobile/src/components/home/launch-layout.test.ts` | c | Test expectations of the Crew Cubed name, scheme or hub: they follow the code they test. |
| `apps/mobile/src/components/onboarding/useIntake.test.ts` | c | Test expectations of the Crew Cubed name, scheme or hub: they follow the code they test. |
| `apps/mobile/src/components/orb/ForemanOrb.tsx` | c | Crew Cubed features: cube agents, email-only sign-in, the cube orb and sign-in board. ForemanOrb, AuthBoard and look.tsx are already whole-file "ours wins" in the sync script. |
| `apps/mobile/src/components/providers/__fixtures__/ai-connections.ts` | c | Test expectations of the Crew Cubed name, scheme or hub: they follow the code they test. |
| `apps/mobile/src/components/settings/PreferencesSheet.tsx` | c | Licenses row (must stay: it opens crewcubed.com/licenses, which offers our source as the AGPL asks) and phone-alias e-mails. |
| `apps/mobile/src/components/update/store-listing.test.ts` | c | Support chat, store listing ids and hub environments of Crew Cubed. |
| `apps/mobile/src/components/update/store-listing.ts` | c | Support chat, store listing ids and hub environments of Crew Cubed. |
| `apps/mobile/src/config/environment.test.ts` | c | Support chat, store listing ids and hub environments of Crew Cubed. |
| `apps/mobile/src/config/environment.ts` | c | Support chat, store listing ids and hub environments of Crew Cubed. |
| `apps/mobile/src/data/CoworkerLooks.test.tsx` | c | Crew Cubed features: cube agents, email-only sign-in, the cube orb and sign-in board. ForemanOrb, AuthBoard and look.tsx are already whole-file "ours wins" in the sync script. |
| `apps/mobile/src/data/CoworkerLooks.tsx` | c | Crew Cubed features: cube agents, email-only sign-in, the cube orb and sign-in board. ForemanOrb, AuthBoard and look.tsx are already whole-file "ours wins" in the sync script. |
| `apps/mobile/src/data/useBrand.ts` | a/c | `useBrandName` falls back to Crew Cubed before sign-in and `useLegalUrl` to Crew Cubed's pages; the terms are always Crew Cubed's, since the organization's Terms address opens the download page. After sign-in the workspace brand (`me.workspace.brand`) already says it; the signed-out fallback has no setting. |
| `apps/mobile/src/i18n/messages.ts` | b | Brand pass of the packs (already there) and, NEW in this PR, `withCrewCubedTexts` replacing 32 message files. |
| `apps/mobile/src/i18n/translator.ts` | b | Brand pass of the packs (already there) and, NEW in this PR, `withCrewCubedTexts` replacing 32 message files. |
| `apps/mobile/src/lib/auth-callbacks.test.ts` | c | The `crewcubed://` scheme in links, shortcuts and widgets, and the widget logo name. |
| `apps/mobile/src/lib/link-target.ts` | c | The `crewcubed://` scheme in links, shortcuts and widgets, and the widget logo name. |
| `apps/mobile/src/lib/url.test.ts` | c | The `crewcubed://` scheme in links, shortcuts and widgets, and the widget logo name. |
| `apps/mobile/src/notifications/answer-from-push.test.ts` | c | The `crewcubed://` scheme in links, shortcuts and widgets, and the widget logo name. |
| `apps/mobile/src/notifications/push.test.tsx` | c | The `crewcubed://` scheme in links, shortcuts and widgets, and the widget logo name. |
| `apps/mobile/src/notifications/push.ts` | c | On iOS the app asks for notifications again after it was deleted and installed again, marked `[CREW-CUBED]`. |
| `apps/mobile/src/notifications/shortcut-link.test.ts` | c | The `crewcubed://` scheme in links, shortcuts and widgets, and the widget logo name. |
| `apps/mobile/src/notifications/shortcut-link.ts` | c | The `crewcubed://` scheme in links, shortcuts and widgets, and the widget logo name. |
| `apps/mobile/src/perf/chat-renders.test.tsx` | c | Test expectations of the Crew Cubed name, scheme or hub: they follow the code they test. |
| `apps/mobile/src/widgets/CrewActivity.tsx` | c | The `crewcubed://` scheme in links, shortcuts and widgets, and the widget logo name. |
| `apps/mobile/src/widgets/CrewWidget.tsx` | c | The `crewcubed://` scheme in links, shortcuts and widgets, and the widget logo name. |
| `apps/mobile/src/widgets/activity-roster.test.ts` | c | The `crewcubed://` scheme in links, shortcuts and widgets, and the widget logo name. |
| `apps/mobile/src/widgets/crew-props.test.ts` | c | The `crewcubed://` scheme in links, shortcuts and widgets, and the widget logo name. |
| `apps/mobile/src/widgets/crew-props.ts` | c | The `crewcubed://` scheme in links, shortcuts and widgets, and the widget logo name. |
| `apps/mobile/src/widgets/live-activity.test.ts` | c | The `crewcubed://` scheme in links, shortcuts and widgets, and the widget logo name. |
| `apps/mobile/src/widgets/live-activity.ts` | c | The `crewcubed://` scheme in links, shortcuts and widgets, and the widget logo name. |
| `packages/contracts/src/index.ts` | b | Marked `export *` lines for Crew Cubed's contracts modules (Chief, cubes, template cards, template library scope, Building, Crew HQ). |
| `apps/mobile/jest.resolver.js` | c | Crew HQ: one marked fallback so Jest reads `foo.webp` as `foo@2x.webp` like Metro. |
| `apps/mobile/src/widgets/WidgetSync.tsx` | c | Widgets draw `CubeFace` (picture or cube) instead of `AgentBuddy` and delete old buddy faces, send the Live Activity through `crew-cubed-banner.ts` (it starts when notifications are turned on), marked `[CREW-CUBED]` (052643262). On a switch of workspace the new crew shows at once and the banner of the one left goes (`leftWorkspace`, `crew-cubed-banner.ts`). |
| `apps/mobile/src/widgets/WidgetSync.test.tsx` | c | The test side of the `WidgetSync.tsx` change above (052643262). |
| `scripts/dev-mobile-android.mjs` | c | The `crewcubed://` scheme and `com.crewcubed.app` ids in native code, plugins and dev scripts: a phone with both apps must not route Rerun's links to us. |
| `scripts/dev-mobile.mjs` | c | The `crewcubed://` scheme and `com.crewcubed.app` ids in native code, plugins and dev scripts: a phone with both apps must not route Rerun's links to us. Also marked `[CREW-CUBED]` lines that make the iOS dev build run: a UTF-8 locale for CocoaPods, the Xcode project name read from `ios/` (prebuild names it `CrewCubed`), and a check for Xcode 26.4 or later before a build (see `docs/crew-cubed/mobile-app.md`). |

## Files put back to Rerun's in this change

- `apps/desktop-app/README.md` (ours again since 2026-12-23, see `CREW_CUBED_OWN`)
- `apps/docs/desktop-app.mdx`
- `apps/docs/self-host/desktop.mdx`
- `apps/mobile/README.md` (ours again since 2026-12-23, see `CREW_CUBED_OWN`)
- `apps/mobile/locales/ar.json`
- `apps/mobile/locales/de.json`
- `apps/mobile/locales/en.json`
- `apps/mobile/locales/es.json`
- `apps/mobile/locales/fr.json`
- `apps/mobile/locales/he.json`
- `apps/mobile/locales/ja.json`
- `apps/mobile/locales/ko.json`
- `apps/mobile/locales/nl.json`
- `apps/mobile/locales/pt-BR.json`
- `apps/mobile/locales/ro.json`
- `apps/mobile/locales/tr.json`
- `apps/mobile/locales/uk.json`
- `apps/mobile/locales/vi.json`
- `apps/mobile/locales/zh-Hans.json`
- `apps/mobile/locales/zh-Hant.json`
- `packages/i18n/messages/.i18n-lock.json`
- `packages/i18n/messages/ar/desktopApp.json`
- `packages/i18n/messages/ar/mobileCoworker.json`
- `packages/i18n/messages/ar/mobileSettings.json`
- `packages/i18n/messages/de/desktopApp.json`
- `packages/i18n/messages/de/mobileCoworker.json`
- `packages/i18n/messages/de/mobileSettings.json`
- `packages/i18n/messages/en/desktopApp.json`
- `packages/i18n/messages/en/mobileCoworker.json`
- `packages/i18n/messages/en/mobileSettings.json`
- `packages/i18n/messages/es/desktopApp.json`
- `packages/i18n/messages/es/mobileCoworker.json`
- `packages/i18n/messages/es/mobileSettings.json`
- `packages/i18n/messages/fr/desktopApp.json`
- `packages/i18n/messages/fr/mobileCoworker.json`
- `packages/i18n/messages/fr/mobileSettings.json`
- `packages/i18n/messages/he/desktopApp.json`
- `packages/i18n/messages/he/mobileCoworker.json`
- `packages/i18n/messages/he/mobileSettings.json`
- `packages/i18n/messages/ja/mobileCoworker.json`
- `packages/i18n/messages/ja/mobileSettings.json`
- `packages/i18n/messages/ko/desktopApp.json`
- `packages/i18n/messages/ko/mobileCoworker.json`
- `packages/i18n/messages/ko/mobileSettings.json`
- `packages/i18n/messages/nl/desktopApp.json`
- `packages/i18n/messages/nl/mobileCoworker.json`
- `packages/i18n/messages/nl/mobileSettings.json`
- `packages/i18n/messages/pt/desktopApp.json`
- `packages/i18n/messages/pt/mobileCoworker.json`
- `packages/i18n/messages/pt/mobileSettings.json`
- `packages/i18n/messages/ro/desktopApp.json`
- `packages/i18n/messages/ro/mobileCoworker.json`
- `packages/i18n/messages/ro/mobileSettings.json`
- `packages/i18n/messages/tr/desktopApp.json`
- `packages/i18n/messages/tr/mobileCoworker.json`
- `packages/i18n/messages/tr/mobileSettings.json`
- `packages/i18n/messages/uk/desktopApp.json`
- `packages/i18n/messages/uk/mobileCoworker.json`
- `packages/i18n/messages/uk/mobileSettings.json`
- `packages/i18n/messages/vi/mobileCoworker.json`
- `packages/i18n/messages/vi/mobileSettings.json`
- `packages/i18n/messages/zh-TW/desktopApp.json`
- `packages/i18n/messages/zh-TW/mobileCoworker.json`
- `packages/i18n/messages/zh-TW/mobileSettings.json`
- `packages/i18n/messages/zh/desktopApp.json`
- `packages/i18n/messages/zh/mobileCoworker.json`
- `packages/i18n/messages/zh/mobileSettings.json`
