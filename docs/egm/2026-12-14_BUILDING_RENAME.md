# EGM review: Box becomes Building (docs/crew-cubed/building-rename.md), 2026-12-14

Two fresh reviewers (design, implementation readiness) on the first draft. Both: not ready. Fixed in
the design before building: capital Box also means the machine in 11 English texts (now
`MACHINE_BOX_KEYS`, kept, with a test that catches a new one); ICU plural texts left out on the desktop
(renamed on the phone); attributes watched by the observer; one-word texts only inside labels, buttons,
headers and tabs; patterns without a literal Box dropped; the phone renames only when it runs in
English, so other languages never fall back to Building; Crew Campus's labels read from Rerun's packs
("New Box", "Move to Box") renamed too; a debug log for texts that still say Box.

Found while building: a `\b` in the page script turned into a backspace inside the template literal,
so nothing matched; the parse test now fails on any control character in the script.

## Drift check after the build

Fresh reviewer. Fixed: one-word "Box"/"Boxes" no longer renamed in buttons, options, menu items or
headings (a Building may be named "Box" there; only `th`, `label`, `legend`, tabs and column headers
now); a placeholder's text is put back with a replacement function, so a name holding `$` is not
mangled; the debug log skips texts already renamed; the doc lists every machine cue and the real counts.
Checks: contracts 18, desktop vitest 231 + Crew Campus 178, ts clean, build, e2e local shell 50 ok,
phone tsc + i18n/data/home jest 299, brand check passes. Not checked: the live hosted page, a real phone.
