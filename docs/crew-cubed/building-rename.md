# [CREW-CUBED] "Box" becomes "Building" (English)

> Superseded 2026-12-14: a group is now a **Dept.**, one coworker a **Crew Member** (`crew-dept-words.md`). The machinery below is unchanged.

Status: built 2026-12-14 after two fresh reviews (design, readiness; `docs/egm/2026-12-14_BUILDING_RENAME.md`).
Decision D12 of `two-views.md`: "Box" becomes "Building" everywhere Crew Cubed controls the words, only
where it means a group of coworkers. Jason, 2026-12-14: **English only** for now; the other 16 languages
keep "Box" (Rerun keeps the English word there too, with grammar built around it: French "la Box"),
until each gets a native wording check.

## What is renamed

- Whole-word **Box** → **Building**, **Boxes** → **Buildings** (so "Box's" → "Building's"), in Rerun's
  English texts (`packages/i18n/messages/en/*.json`, `landing*` files and `_context` notes left out:
  169 texts hold the word). Lowercase "box" (a message box, a check box, "the box you installed") stays.
- **Except where capital Box means the machine.** Eleven English texts use it that way ("Stored on your
  Box", "The Box did not answer", "Box database"). They are listed by key in `MACHINE_BOX_KEYS`
  (`packages/contracts/src/crew-cubed-building.ts`) and keep "Box". A test reads every English pack and
  fails when a text with a machine cue (`MACHINE_BOX_CUE`: "on the/your/its/this/a/their Box", "your own Box",
  "from the Box", "Box database", "the Box did not", any case)
  is in neither that list nor `GROUP_BOX_KEYS_WITH_CUE` (texts with a cue that still mean the group), so
  a Rerun sync that adds one is caught.
- Never renamed: anything a person or an agent wrote (a Building's own name, a chat, an agent's reply),
  the code's names (`space`, `box_index`), the API, the public docs site (Rerun's).

One rule for every place: `buildingWords(text)` in the same contracts file.

## Where

| Place | Who draws it | How |
|---|---|---|
| Hosted page in the desktop app | Rerun Cloud | Our page script renames whole known texts (below) |
| Crew Campus | us | `strings.ts` says Building (`unnamedBox`: "Untitled Building"); the menu labels it reads from Rerun's packs ("New Box", "Move to Box", `labels.ts`) go through `buildingWords` in English, so they match the page |
| Phone app | us (build) | `messages.ts` (already hooked) renames the English pack when the app runs in English |
| Our docs (`docs/crew-cubed/`) | us | New text says Building; past decision records keep their words |

A web browser on the hosted site still says Box: we cannot change that page outside the desktop app.

### Desktop: whole known texts only

`src/main/crew-cubed/building-text.ts` (like `rerun-text.ts`) globs `packages/i18n/messages/en/*.json`
and keeps each text that holds a whole-word Box outside its placeholders, skipping `_context`, the
machine keys and ICU plural/select texts (6: they keep Box on the desktop; the phone renames them). Each
becomes `{ source, parts }`: `source` matches a **whole** trimmed text node, each `{placeholder}` a
capture `(.+?)`; `parts` is the renamed text as literal pieces and capture numbers, so a Building's name
or a count that fills a placeholder is put back untouched. 120 entries after duplicates merge, a few dozen KB in the
injected script.

- `renameText` tries them when the page's `<html lang>` (set by Rerun's layout to the locale) starts with
  `en` and the node holds "Box".
- The 13 one-word texts ("Box", "Boxes", two patterns) are renamed only inside `th`, `label`, `legend`,
  `[role=tab]` and `[role=columnheader]`: never in a button, an option, a menu item, a heading, a chat or
  a list of names, where a Building named "Box" could stand.
- What fills a placeholder is put back with a replacement function, so a name holding `$` stays as it is.
- Attributes: `aria-label`, `title` and `placeholder` are renamed the same way; the observer now also
  watches those three attributes, and `rename()` walks elements that carry one with "Box".
- A newer Rerun Cloud text the build does not know keeps "Box" until our next sync and release (the
  desktop follows Rerun within the hour). With `CREW_CUBED_DEBUG_BUILDING=1` the page logs each text node
  that still holds a whole-word Box, to find them.

### Phone: the English pack

`messages.ts` passes the English pack through `buildingPack(pack)` only when the locale is English, so
other languages (which fall back to English for missing keys) never mix "Building" into their own
texts. `buildingPack` walks every string with `buildingWords`, ICU branches included (the words are
text there; the `{box}` argument is lowercase and untouched), and skips `MACHINE_BOX_KEYS`.

## Tests

- Contracts `crew-cubed-building.test.ts`: `buildingWords` (Box, Boxes, Box's, Dropbox, Inbox, lowercase
  box), `buildingPack` keeps machine keys and `{box}`, and the classification check over the real packs.
- Desktop `building-text.test.ts`: a known text with a placeholder ("Comes with the Box {box}" filled
  with a Building named "Box Office" → "Comes with the Building Box Office"), no ICU text, no machine key,
  no pattern without a literal Box.
- Desktop e2e (`crew-cubed-local-shell.mjs`): known texts in a node, a button, an `aria-label` set later;
  a one-word header renamed and a one-word chat line not; a machine text kept.
- Phone jest: the English messages say Building, French keeps Box, a machine text keeps Box.
- Brand check: `crew-blocks/strings.ts` may not say Box (`BRAND_BANS`).
- Patch surface: no Rerun file newly hooked (`messages.ts` and `packages/contracts/src/index.ts` already
  carry Crew Cubed lines).

## Not in this step

Other languages (done after: `building-languages.md`); agents' own words (Chief's soul and the Core Crew instructions may say "Box": a
follow-up in `~/Code/biz-in-a-box/core-crew`); the public docs site; crewcubed.com; server error texts
written in English in Rerun's code ("Box not found").
