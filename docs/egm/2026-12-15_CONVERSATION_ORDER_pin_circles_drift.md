# Drift check, pinned faces as circles (desktop), 2026-12-15

Fresh reviewer, `conversation-order.md` step 4 and `desktop-docs.md` against `pins-script.ts`.

Fixed:
- "Four fit across the sidebar" was false at 68px a face (282px needed, the strip is 271px): faces are 64px
  (266px), checked in the app with Chief and three pins on one line.
- A name cut short with "…" could not be read on hover: the face's tooltip now starts with the full name.

Left (nit): Alt+Up / Alt+Down move a face one place, not one line, once the faces wrap.

Checked in the running app (Jason's workspace): faces drawn like the phone's; right-click on a face opens the
page's row menu with Unpin; Chief has no ×, no drag, no Pin item; Alt+Right moves a face and keeps focus; drag
sideways reorders; × on hover unpins; no strip in a narrow window (Rerun's phone layout); test pins removed.
