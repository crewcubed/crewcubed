<!-- [CREW-CUBED] The Crew Cubed version of apps/mobile/README.md, kept here so Rerun's README merges untouched. -->

# Crew Cubed (apps/mobile)

The Crew Cubed app for iPhone, iPad and Android, built with Expo and Expo Router. It is based on
Rerun (AGPL-3.0; see `LICENSE` and `TRADEMARK.md` at the repo root). It talks to the hub at
`https://app.crewcubed.com` through its `/api/v1` routes and signs in with Supabase. It shares
`@rerun/contracts`, `@rerun/db` (types only) and `@rerun/i18n` with the rest of the monorepo.
The workspace package name stays `rerun-mobile`. Store builds and EAS setup are in
`CREW_CUBED_SETUP.md`.

## Run it

From the root of the monorepo, on a Mac with Xcode (and the Android SDK for `--android`):

```bash
pnpm dev:mobile                  # the iOS simulator
pnpm dev:mobile --device         # the paired iPhone, signed with the Apple ID added in Xcode (a free one works)
pnpm dev:mobile --android        # an Android emulator
pnpm dev:mobile --rebuild        # force the native build instead of reusing a cached dev client
```

What the iOS build needs on the Mac:

- **Xcode 26.4 or later**, which needs **macOS Tahoe 26.2 or later**. Expo SDK 58 requires it (the
  "Xcode version" column of [docs.expo.dev/versions](https://docs.expo.dev/versions/latest/)). With
  Xcode 26.3, `expo-modules-jsi` fails to compile with
  `sending 'slot' risks causing data races`, so `pnpm dev:mobile` checks the version first and stops
  with a message before a build. A dev client already in the cache still runs with an older Xcode.
- CocoaPods from Homebrew (`brew install cocoapods`). The script runs it with a UTF-8 locale, so it
  no longer stops on `Unicode Normalization not appropriate for ASCII-8BIT`.
- The Xcode workspace, scheme and `.app` take their name from the app's name (`CrewCubed`), and the
  script reads it from `ios/` after `expo prebuild`.

To run the phone app against the live hub instead of a local one:

```bash
EXPO_PUBLIC_API_URL=https://app.crewcubed.com pnpm dev:mobile
```

The script builds a development client (cached by its native inputs: `package.json`, `app.json`,
`app.config.ts`), starts Metro, and starts the hub of this checkout on port 3050 (or `CONDUCTOR_PORT`)
unless it already answers there. Metro takes the hub port + 2. Details at the top of
`scripts/dev-mobile.mjs` and `scripts/dev-mobile-android.mjs`.

## Talking to the hub

Every call to the hub is an entry of `mobileApi` (`@rerun/contracts`): `hub(mobileApi.getAgent, { ...caller,
params: { id } })` in `src/api/client.ts` sends its method and path and reads the answer with the schema the
hub promised; streams and files build their address with `hubPath(mobileApi.x, …)`. A path written by hand
fails `src/api/hub-paths.test.ts`.

An answer the build cannot fully read is not dropped whole (`src/api/salvage.ts`): a value it does not know
(a new enum value, a new kind of part) empties an optional field or leaves out the item of a list it sits
in, the rest is read, and PostHog gets `api_answer_salvaged`, once per call for as long as the app runs.
Only answers: what the app sends is never bent.

What each build in the stores reads is frozen in `api-contract/`: see its README before changing a call.

Connecting an app a Crew Member waits on goes through the Crew Cubed service and a sign-in sheet
(`src/lib/crew-cubed-connect.ts`, `crew-cubed-web-connect.tsx`), because Rerun's phone sign-in route is closed on
app.crewcubed.com: see `connect-apps.md`.

## Which server the app talks to

Out of the box the app talks to `https://app.crewcubed.com`. The Supabase URL and publishable key
are the defaults in `app.config.ts` and `eas.json`. Set `EXPO_PUBLIC_API_URL` (and the Supabase pair)
in `apps/mobile/.env` to point a development build somewhere else. `pnpm dev:mobile` starts no local
hub when `EXPO_PUBLIC_API_URL` is already set to a remote address.

At launch, `src/config/environment.ts` picks the server:

- a server the person picked in the app (**Use your own server** on the sign-in screen) comes first;
- otherwise a `production` or `preview` build follows its update channel;
- otherwise (a development build, which has no store channel) the `EXPO_PUBLIC_*` values, then the Crew Cubed defaults.

## Build profiles

`eas.json` defines the EAS builds:

| Profile | What it builds |
| --- | --- |
| `development` | a development client: iOS simulator, Android APK installed beside the store app as `com.crewcubed.app.dev`, channel `development` |
| `preview` | internal install: Android APK, iOS device build, channel `preview` |
| `preview-simulator` | the preview channel as an iOS simulator build |
| `production` | a store build on the `production` channel (App Store / Play, TestFlight) |

## The first open of a build

A build opens on the code inside it and fetches the latest over the air for the next open, so what was fixed after the
build was missing until then (2026-12-23: iPhone 92 and Android 55 showed Rerun's boxes on their first open).
`src/lib/crew-cubed-first-open.tsx` keeps the splash screen on the first open until that download is in, five seconds at
most, then restarts on it (three more at most, should the restart hang). With nothing newer, or no connection, the app opens as
it is. It waits once per build.

- It lets the session finish refreshing first: a restart while the new token is saved would sign the person out.
- Opened by a push, or by one of its buttons, it never waits nor restarts: the restart would lose it. So it is the first import of
  the root layout, before `background-pushes`.

The code that waits is the build's own: an update over the air cannot add it to a build already installed.

Before every phone build, the checkout is `dev` with nothing left to commit, and `node scripts/crew-cubed-sync.mjs --check` passes.
After the build, send an update over the air only for what was merged since.

## Open source and Rerun Cloud

Like the web app, what the hosted product runs differently is imported from `@rerun/cloud-mobile/<module>`.
Without the private `cloud/` folder it resolves to `src/cloud-oss/` (`paths` in `tsconfig.json`,
`jest.resolver.js` for the tests). This fork's EAS project comes only from `EXPO_OWNER` and
`EAS_PROJECT_ID`. A `preview` or `production` build fails closed if those hub variables are missing;
`app.config.ts` fills the Crew Cubed hub when they are unset. See `CREW_CUBED_SETUP.md`.

## Scripts

Run from `apps/mobile`, or from the root with `pnpm --filter rerun-mobile <script>`:

| Script | What it does |
| --- | --- |
| `start` | `expo start` (Metro alone) |
| `ios` | `expo run:ios` |
| `test` | Jest, every test run once as iOS and once as Android |
| `lint` | `expo lint` |
| `ts-check` | `tsc --noEmit` |

End-to-end flows (Maestro): there is no `.maestro/` folder in this repo (the line came from Rerun's README).

## Measuring smoothness

- `src/perf/chat-renders.test.tsx` opens a conversation of 200 messages and counts what typing,
  scrolling and a streamed reply redraw. Its budgets fail a change that makes the chat redraw more.
- `EXPO_PUBLIC_PERF=1 pnpm dev:mobile` prints in Metro's log how long a conversation took to open from
  the Home, on the copy kept on the phone and then on the hub's, and every second that missed frames
  on the JavaScript or the UI thread. A counter in the corner shows the same frames on screen.
- `EXPO_PUBLIC_START_ROUTE=/settings` opens a development build on that route, for a remote simulator
  to reach a screen without a tap.

## Crew HQ

Home has a two-segment switch at the top, Conversation and Crew HQ (not in the wide sidebar layout),
remembered per device and workspace in `home-view/<workspaceId>.json`. Crew HQ is the same 2D office as
the desktop (`docs/crew-cubed/crew-hq.md`), drawn by `src/components/hq/` from the shared model in
`@rerun/contracts` (`crew-cubed-hq-*`): React Native views, `expo-image`, `react-native-svg` and
Reanimated (with its `react-native-worklets`) only, so it ships over the air. At most 6 Crew Members move at once; nothing runs while the
app is in the background or another screen covers Home, and reduced motion keeps everyone at their desk.
Tapping a Dept. sign offers New Dept., Rename and Delete (Delete asks first): each sends an exact
instruction to the Chief of Staff, whose server tools make the change; without a Chief of Staff the sign
says to change Depts. in the Crew Cubed desktop app (customers never go to the web app, crew-hq.md answer 17).

- **Art:** the desktop's WebP pictures, copied as `@2x` files into `src/components/hq/art/` by
  `node scripts/crew-hq-art.mjs`; `node scripts/crew-hq-art.mjs --check` fails when a copy is stale.
  Require them without the `@2x` (Metro picks the density; `jest.resolver.js` does the same in tests).
- **Seeing it without signing in:** a development build opens `crewcubed://crew-hq-demo?hour=22` on
  fixture data (`crew` and `depts` set its size, `hour` the sky). A release build redirects that route
  to Home and leaves the fixture out.

## Template library

The `/templates` and `/templates/[slug]` routes (signed in only), opened from the Templates button in
Home's header and the Browse Templates pill on an empty board: see
`docs/crew-cubed/phone-template-library.md`.

## No lab ships

Expo Router bundles every file of `src/app/`, and a store build opens any of them from a link. A new
design may be tried in a thin lab screen on its branch, deleted once the design is validated:
`src/lib/no-lab-routes.test.ts` fails on any `lab*` screen or `(lab)` group under `src/app/`, so a
lab cannot merge.

## Rules

`AGENTS.md` in this folder: the app is on Expo SDK 58, read the versioned Expo docs before writing
code. The strings go through `@rerun/i18n` (`src/i18n/`), and the languages the system settings offer
are `APP_LANGUAGES` in `app.config.ts`. Arabic and Hebrew lay the app out right to left: when the
language changes direction, `I18nProvider` sets `I18nManager` and restarts the app once.
