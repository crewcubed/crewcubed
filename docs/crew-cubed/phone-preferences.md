# Phone Preferences (Crew Cubed)

Jason, 2026-12-14. `apps/mobile/src/components/settings/CrewCubedPreferences.tsx`, used by three marked lines
of `PreferencesSheet.tsx`.

- **Profile circle:** the account photo (`me.user.avatarUrl`), the initials when the account has none or the
  picture fails to load. The phone cannot upload a photo: the hub has no mobile API for it, and the hub is
  Rerun Cloud's. The photo is set once in the desktop app (Settings, Profile) and every device shows it.
- **Workspace** and **AI Providers** are in bold (Inter SemiBold).
- **Notifications**, **Storage** and **Upgrades** sit right under AI Providers, in the same card and in bold
  too (`StrongLinkRow`, Jason 2026-12-17). Everything under that card keeps its order: Appearance, Seasonal
  themes, Open links in, Crew, Language, Call voice, Support, About, Sign out.
- **AI Providers** carries the logos of the workspace's connected providers, each once, four at most, custom
  endpoints left out. With none connected it shows Claude, OpenAI, Google and Grok.
- "Coworkers" and "By box" read "Crew" and "By Dept." through the word rule (`crew-dept-words.md`).
- **Call voice** (Rerun's, from 0.15.0): the voice of a call with a Crew Member, in the app's language. Two voices
  per language plus **Phone voice**, the phone's own; tapping one plays it. The App Guide tells customers the same
  (`apps/crew-cubed-service/chief/skills/crew-cubed-app-guide.md`, "Change the voice").
