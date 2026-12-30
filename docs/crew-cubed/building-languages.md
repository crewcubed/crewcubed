# [CREW-CUBED] "Box" becomes "Building" in the other 17 languages

Status: built 2026-12-14 (texts machine-written, checked by `problemsOf` of the repo's i18n check; no native
speaker has read them yet). Reviews: `docs/egm/2026-12-14_BUILDING_LANGUAGES.md`. Follows `building-rename.md` (English, shipped in desktop 0.13.4). Jason,
2026-12-14: "Start the other languages for Building".

## The problem

Rerun's 16 other languages keep the English word "Box" and build their grammar around it: French
"Déplacer vers une Box" (feminine article), German "Neue Box" (feminine adjective), Turkish "Box'a taşı"
(suffix), Spanish "una Box". The word for building has another gender or another suffix in most of them
(Bâtiment and Gebäude are not feminine), so replacing one word gives broken sentences. Each text that says
Box is rewritten whole.

## The words

| Locale | Building | Buildings | Locale | Building | Buildings |
|---|---|---|---|---|---|
| fr | Bâtiment | Bâtiments | ko | 건물 | 건물 |
| es | Edificio | Edificios | ro | Clădire | Clădiri |
| pt | Prédio | Prédios | uk | Будівля | Будівлі |
| de | Gebäude | Gebäude | nl | Gebouw | Gebouwen |
| tr | Bina | Binalar | vi | Tòa nhà | Tòa nhà |
| ar | مبنى | مباني | ja | ビル | ビル |
| zh | 大楼 | 大楼 | it | Edificio | Edifici |
| zh-TW | 大樓 | 大樓 | he | בניין | בניינים |
| ru | Здание | Здания | bg | Сграда | Сгради |
| sr | Зграда | Зграде | mk | Зграда | Згради |
| cs | Budova | Budovy | pl | Budynek | Budynki |
| id | Gedung | Gedung | ms | Bangunan | Bangunan |

Russian came with Rerun desktop 0.14.0 (2026-12-17): 164 texts, written the same way. Bulgarian followed on 2026-12-23: 180 texts.
Serbian, Macedonian, Czech, Polish, Indonesian and Malay came with Rerun desktop 0.21.0 (2026-12-30): 184 texts each.

Capitalised like Rerun's "Box", where the language has capitals, because it names a thing of the
product. One table in code (`BUILDING_WORDS`), so a word can change in one place and the texts are
written again.

## The texts

`apps/mobile/crew-cubed/building-texts/<locale>.json` (beside the phone's other Crew Cubed texts, where its
bundler reaches them; the desktop reads them from there too, and the engine and the web app never carry them): for each of the **158** keys whose English text is renamed (169 minus the 11 `MACHINE_BOX_KEYS`, which
keep "Box" in every language), the locale's text rewritten with the word above and its grammar fixed
(article, gender, agreement, case, suffix, particle, Hebrew prefix), and the hash of the locale text it was
written from: `{ "builder.contextMenu.moveToBox": { "from": "9c1e04ab", "to": "Déplacer vers un Bâtiment" } }`.

- **Hash**: `textHash(text)` in contracts, FNV-1a 32-bit as 8 hex digits, of the pack's raw JSON string
  value exactly as committed (before `fillBrand` and Crew Cubed texts; `''` as written). Pure JS, checked at
  run time by the desktop and the phone, and by the tests.
- A rewrite is used only while its hash matches the locale's current text; otherwise that text shows as
  Rerun wrote it (with "Box"). The contracts test fails, and `node scripts/crew-cubed-sync.mjs --check`
  lists the keys and exits non-zero, when a rewrite is stale or when an English key that says Box (outside
  the machine list) has no rewrite in some locale, so a Rerun sync that adds or changes such a text is
  caught and the text is written again.
- **Written by** fresh agents from the locale text, its English source and the renamed English. They keep
  every `{placeholder}` name, every `#`, every `plural`/`select`/`selectordinal` branch and the `{box}`
  argument; word order may change. They keep the pack's apostrophe convention (`''` where the text has it)
  and never put a lone `'` before `{`, `}` or `#`. For Arabic and Hebrew: no bidi marks, Latin placeholders
  as they are. They change only what the word forces. Machine-written: a native speaker's check is a later step.

## Where

- **Desktop, hosted page.** The page script carries the patterns of every language (English included),
  keyed by locale, and picks them each time it matches text by `<html lang>`, exactly (`zh-TW` is not `zh`;
  `en` only for English), so a language picked in the app (`router.refresh()`, no reload) takes effect at
  once. A pattern is built from the locale's own text for each key (whole text, `{name}` as a capture), and
  the result names captures **by placeholder name**, so a rewrite may reorder them. The one-word rule applies
  where the locale text is the word alone. ICU texts are skipped on the desktop (6 keys per language keep
  Box there). Two keys with the same locale text and different rewrites fail the test. The page script is
  about 396 KB with every language (120 to 131 patterns each), injected once per page. The rewrite files are
  looked up by locale name: the bundler shortens the paths a glob was given, so a full path matches nothing.
- The hosted page runs Rerun Cloud's current packs; when they move ahead of the packs bundled in our app, a
  changed text no longer matches and shows Rerun's wording until our next sync and release.
- **Crew HQ.** `labelsFrom` keeps each label's full key (`builder.contextMenu.moveToBox`); `loadLabels`
  loads the locale's rewrite file with its pack and applies the matching rewrites (`buildingWords` for
  English, as now).
- **Phone.** `messages.ts` (already hooked) applies the locale's rewrites (hash checked) to its pack before
  English is merged under it, only for keys of namespaces the phone has, never adding one. ICU texts included.
  The 16 files add 336 KB of JSON to the bundle (`src/i18n/crew-cubed-building-texts.ts`).

## Tests

- Contracts: `textHash`; every rewrite of every locale keeps the placeholder names, `#` and ICU arguments of
  its locale text, parses as ICU, has no whole-word "Box" outside a placeholder and holds one of the
  locale's accepted forms of the word (`BUILDING_FORMS`, inflections included); every hash matches today's
  packs; every renamed English key has a rewrite in every locale; no machine key is rewritten.
- Desktop: patterns of a non-English page, a rewrite with reordered placeholders, a hash mismatch kept as
  Rerun wrote it, `zh-TW` vs `zh`; e2e with `lang="fr"` then switched to `lang="ar"` without reload.
- Crew HQ: French labels say Bâtiment.
- Phone: French and Japanese say their word, a machine text keeps Box, no namespace added.
- Sync: `--check` lists a stale key with its language (proven by hand on a changed French text; it runs the
  contracts test).

## Not in this step

A native speaker's check of each language; the Core Crew instructions; the public docs.
