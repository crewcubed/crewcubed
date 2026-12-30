# [CREW-CUBED] Crew Collab in the apps

Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.

Whoever is signed in to the desktop or the phone app opens Crew Collab without a second code. It is **off**:
no build sets its address, and without one the apps look and behave as if there were no Collab.

| Where | The address | Unset |
|---|---|---|
| Desktop | `CREW_CUBED_COLLAB_URL` when the app is built (`crew-cubed-vite-plugins.ts`); read at run time too by a build that isn't a packaged stable one | the switch has its two choices |
| Phone | `EXPO_PUBLIC_CREW_CUBED_COLLAB_URL` when the code is bundled (`src/config/crew-cubed-collab.ts`) | no tab |

https only, or plain http on the machine itself. It goes with `https://app.crewcubed.com` only: the token of a
person signed in to another server is never sent to Collab.

With an address the app asks Collab about the person signed in, and shows Collab only after a yes.

## How it works

- `packages/contracts/src/crew-cubed-collab.ts` holds the rules both apps share, with their tests: ask, get a
  ticket, open, show a newer token before the old one runs out and when the app comes back to the front, close.
- The app itself makes the calls, never a page. What renews the sign-in is never sent. The view gets a ticket, as a
  header of its first load, never in an address.
- Signing out, and another workspace, close the page at once and tell Collab with the last token the app had.
- A page that asks to sign in gets one new ticket; after that the app says so, with Try again.
- **Desktop:** `src/main/crew-cubed/collab.ts` (the wiring), `collab-view.ts` (a sandboxed view with a session of its
  own and no preload) and `collab-model.ts` (what it may ask of the machine: microphone, notifications, copying).
- **Phone:** `src/collab/`. A wide iPad window hides the tab bar and has no Collab. Who may use it is kept on the
  phone, because a tab that comes or goes starts the other tabs over: only an answer that differs changes the bar.
  A tab bar holds five (iOS hides the rest under More, Android stops): where all the others are there,
  Collab takes the Vault's place, and the Vault opens from Preferences.
  The web view can't tell microphone from camera: a page of Collab that asks for either gets the system's question.
- Links out open in the browser. Files go to Downloads on the desktop, told by a notification of the system and never
  to the hub's page, and to the share sheet on the phone.

The Crew Cubed service answers one question for Collab, `POST /v1/collab/person`: see its README.

## Trying it

```bash
RERUN_DESKTOP_CHANNEL=dev pnpm --filter rerun-desktop build
node apps/desktop-app/e2e/crew-collab.mjs
```

runs the real app against a stand-in (`e2e/crew-collab-fixture.mjs`), which also runs alone for the phone app.
