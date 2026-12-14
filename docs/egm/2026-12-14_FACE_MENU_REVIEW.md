# EGM review: pinned-face menu (docs/crew-cubed/face-menu.md), 2026-12-14

Two fresh reviewers (design, implementation readiness). Both: not ready as drafted. Fixed in the draft:
the localized "Pinned" label (now found by fiber only), Unpin before Chief is known (Open only, M5),
the loose hook match and no success check for A (exact match against storage, check the next frame,
fall back to B), B failing silently (own session key, visible "next time" line), the workspace taken
from the page instead of the dock, the menu stopping Electron's own menu, keyboard and closing rules,
the e2e fake and the phone test spelled out, strings and patch-surface rows named. Open for Jason: the
desktop pinned faces exist only in a narrow page (Crew Campus view), not in Conversation view.

## Drift check after the build

Fresh reviewer, no blockers. Fixed: Unpin when the pins state is gone now shows the note instead of
doing nothing; the menu closes only on a scroll that moves the face (a streaming chat beside it no
longer closes it); the note is not added twice; the doc now says B also waits 30 s between reloads,
that the check waits two frames, and that every fiber up to 20 levels is looked at; the tests list
matches the e2e (Shift+F10, focus back, click elsewhere, the refused reload's note); the phone test
checks Chief's own menu. Checks: desktop vitest 227 + Campus 178, build, e2e local shell 46 ok,
phone tsc, home + data jest 285, brand check passes. Not checked: the live hosted page, a real phone.
