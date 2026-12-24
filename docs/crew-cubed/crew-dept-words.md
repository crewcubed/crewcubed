# [CREW-CUBED] Crew Member, Crew and Dept. (English)

2026-12-14, Jason: "Can we change 'co-workers' to 'Crew' everywhere on the mobile and desktop app", one
coworker is a **Crew Member** ("Capital M"), and a group of coworkers is a **Dept.**, shown as "Dept."
everywhere (`2026-12-14-crew-hq-2d.md` decision 2). This replaces "Building" for a group (two-views.md
D12, `building-rename.md`); the machinery of `building-rename.md` and `building-languages.md` is the same.

## The rule

`crewWords(text, keepBox)` in `packages/contracts/src/crew-cubed-building.ts`, used by the phone's
English pack (`buildingPack`), the desktop's hosted-page patterns (`building-text.ts`) and Crew HQ
labels (`labels.ts`):

| Rerun says | Crew Cubed says |
|---|---|
| Box, Boxes (the group) | Dept., Depts. ("Move to Dept.", "Name your new Dept.") |
| coworker, Coworker | Crew Member |
| coworkers, Coworkers | Crew Members |
| a text that is only "Coworkers" (a heading, a tab) | Crew |
| the template library's "Coworkers" (its menu and that view's heading), on the desktop | Crew Members, as on the phone (Jason, 2026-12-16) |

- Whole words only ("Dropbox", "Inbox", "the message box" stay). "Dept.." becomes "Dept.".
- A placeholder's name is never renamed: `{coworker}`, `{box}` and a plural's argument stay as written;
  the words inside a plural's branches are renamed.
- The machine texts (`MACHINE_BOX_KEYS`) keep "Box" but still say Crew Member.
- Lowercase "box" means a text field or the machine almost everywhere; `LOWERCASE_GROUP_BOX_KEYS` lists the
  texts that use it for the group (the phone's "By box", `mobileSettings.preferences.groupByBox`, becomes "By Dept.").
- Desktop only: a count Rerun writes with a plural rule ("214 coworkers", "3 Boxes") is renamed by the page
  script (`COUNTED`), since plural texts are not patterns.
- Never renamed: anything a person or an agent wrote (a Crew Member's "Hi, I'm Scout, your new coworker").
  The exception is Chief (Jason, 2026-12-24: "we need Chief to speak our language"), see below.
- Crew HQ's own "Untitled Building" is now "Untitled Dept.".

## Title Case

2026-12-14, Jason: "I want everything in the Desktop and Mobile apps to have the proper capitalization, this
should be 'AI Providers'". `labelCase(text)` (same file) runs after `crewWords` on every English text:

- A label gets a capital on every word ("Search Templates", "Use Cases", "Create New Crew Member", "Open
  Links In"), except a, an, the, and, but, or, nor, for, as, at, by, in, of, on, per, to, via, vs, from, with
  and into when inside it.
- A label is five words at most and 48 characters at most, does not start with a lowercase letter, `{`, `#` or
  `<`, has no comma, no line break, no tag, no link, no dotted word ("v1.2", "e.g") and no plural rule, and does
  not end with . ? ! : … (a final "Dept." is fine).
- Everything else stays as written: sentences, a fragment set inside a sentence (it starts lowercase or with
  a placeholder), a placeholder, a tag, "am" and "pm", and a word with a capital inside it ("iOS", "AI").
- Desktop: the labels with no placeholder (the `landing*` packs left out) go to the page as one table (`labelTexts`, looked up whole for
  every text, `aria-label`, `title` and `placeholder`); a label with a placeholder and no Box or coworker
  keeps Rerun's case there. Since every text is looked up, the page script now walks every added text node,
  not only those holding "Rerun" or "Box"; the Crew list of the library (214 cards) still opens in about 2 s. Phone:
  the whole English pack.
- Names people and agents wrote (template titles, Dept. names, chats) are never cased.

## Tests

Rerun's phone tests read Rerun's own English: `apps/mobile/crew-cubed/jest.rerun-words.js` (in
`jest.config.js`) makes `buildingPack` hand the pack back as it is in tests. `src/i18n/crew-cubed-building.test.ts`
unmocks it and checks the real words; `packages/contracts/src/crew-cubed-building.test.ts` checks the rule.

## Not in this step

- The 16 other languages still say their word for Building (`building-languages.md`); their Dept. and
  Crew Member words are the next step.
- Chief's own words: Rerun Cloud's engine tells Chief to say "coworker" (`vocabulary.ts`), so he can slip. Rule 1 of
  his rules block (`apps/crew-cubed-service/chief/soul.md`, v11) says that ours replaces that instruction, and both apps
  correct "coworker" in what he says (`chiefWords`, `packages/contracts/src/crew-cubed-chief-words.ts`): the phone in his
  chat, his questions and the card on top of Needs You; the desktop in his chat (`chief-words-script.ts`). The same goes
  for Rerun's built-in Chief of Staff, which our rules do not reach. Code, links, file names and quotes stay as written,
  and so does "Box", which is also an app. Copy and share on the phone give the corrected text; on the desktop, Copy gives his own.
