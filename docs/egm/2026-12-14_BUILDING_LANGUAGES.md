# EGM review: Building in the 16 other languages (docs/crew-cubed/building-languages.md), 2026-12-14

Two fresh reviewers (design, implementation readiness) on the first draft; both: not ready. Fixed before
building: a language picked in the app does not reload the page (`router.refresh()`), so every language's
patterns ship in the script and are picked by `<html lang>` each time (exactly: zh-TW is not zh);
placeholders are put back by name, so a rewrite may reorder them; the hash is pinned (FNV-1a over UTF-16
code units of the raw pack value) and checked at run time; a key Rerun adds or changes without a current
rewrite fails the contracts test and `crew-cubed-sync.mjs --check`; one text rewritten two ways fails;
the phone never adds a namespace; Crew Campus labels keep their full key; word forms checked per language
with inflections; the writers' brief covers ICU apostrophes, `#`, plural branches, RTL.

Found while building: the bundler shortened the glob paths of the rewrite files (`../../../../mobile/...`),
so a lookup by full path found nothing in the built app while the tests passed; files are now keyed by
locale, and the desktop e2e switches a page to French then Arabic without a reload. A writer bent a
Ukrainian plural to pass a too-narrow word check (Будівель); the check and the text were fixed.

## Drift check after the build

Fresh reviewer: no blocker; the rewrites it sampled in fr, de, ja and ar read correctly. Fixed: English under
another language on the phone (a key that language lacks) now says Building too; each problem the check
lists names its language; the page script watches `<html lang>` and renames again when it changes (e2e: a
German text shown before the switch); the doc no longer claims a sync test it does not have. Checks:
contracts 36, desktop ts clean + vitest 233 + Crew Campus 178, build, e2e local shell 54 ok, phone tsc + jest
(i18n/data/home) 299, brand and Building check passes. Not checked: the live hosted page, a real phone, a
native speaker.
