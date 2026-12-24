<!-- [CREW-CUBED] Crew Cubed's own page. scripts/crew-cubed-sync.mjs keeps it when the base code changes (CREW_CUBED_OWN). -->

# Crew Cubed for iPhone and Android

The Crew Cubed phone app, built with Expo and Expo Router. It opens your crew at `https://app.crewcubed.com`.

From the root of the project, on a Mac with Xcode (and the Android SDK for `--android`):

```bash
pnpm dev:mobile             # the iPhone simulator
pnpm dev:mobile --device    # a paired iPhone
pnpm dev:mobile --android   # an Android emulator
```

More: [how the phone app works](../../docs/crew-cubed/mobile-app.md) · [builds and stores](CREW_CUBED_SETUP.md) ·
[get the app](https://crewcubed.com/features/apps/#download)
