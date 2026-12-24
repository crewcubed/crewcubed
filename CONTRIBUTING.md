# Contributing to Crew Cubed

This page covers running the Crew Cubed apps from source and sending a change.

## What You Need

Node 22.18 or later and pnpm 8 (`corepack enable`). The iPhone app also needs a Mac with Xcode, and the Android app
needs the Android SDK. Work from `dev`, the branch a plain `git clone` gives you.

```bash
pnpm install
pnpm build:contracts
```

## Run the Apps

```bash
RERUN_DESKTOP_URL=https://app.crewcubed.com pnpm dev:desktop   # the desktop app
pnpm dev:mobile                                                # the iPhone app, in the simulator
pnpm dev:mobile --android                                      # the Android app, in an emulator
```

The apps open `app.crewcubed.com`, so you need a Crew Cubed account to sign in. More detail:
[desktop-app.md](docs/crew-cubed/desktop-app.md) and [mobile-app.md](docs/crew-cubed/mobile-app.md).

Some packages, folders and settings keep the names of the project Crew Cubed is built on. Leave them as they are.

## Check a Change

```bash
node scripts/crew-cubed-sync.mjs --check
pnpm -r --if-present ts-check
pnpm lint
pnpm --filter rerun-mobile test
pnpm --filter rerun-desktop test
```

`CLAUDE.md` holds the conventions of the code.

## Send a Change

1. For anything bigger than a fix, open an issue first.
2. Branch from `dev` and open the pull request against `dev`.
3. Keep it to one change, with tests where the code has them.

Never put a security problem in a public issue or pull request: see [SECURITY.md](SECURITY.md).
