# [CREW-CUBED] EGM review: local shell pages (2026-12-13)

Draft: `docs/crew-cubed/local-shell-pages.md`. Two fresh reviewers (design, implementation readiness).

Resolved in the draft before any code:

- Session-wide preload dropped: it would run on every hub page and the Stripe window of the shared
  session. The bridge is one marked import in Rerun's preload, gated on the three page paths.
- Sender checks: `local` alone matches every shell page; each channel also checks the exact page,
  then calls Rerun's exported dock and island handlers (which check their own window and set the
  island's `pageReady`).
- Hub calls: `x-workspace-id` from the dock state, UUID-checked and encoded ids, `toolCallId` and
  option labels kept in the main process, body of `/api/chat` cancelled without waiting, 401/409
  handled.
- Page choice: `underBrand()` or `crewcubed.com`, so self-hosted Rerun keeps Rerun's pages; the env
  override is a developer override.
- Chief rule, null dock state, island alert rule, strings, build keys and test cases written down.
- The local scheme is already served on the shared session by `prepareSession`.

Not changed: v1 leaves out the dock's chat card, drag to reorder or move, resize and Quick Ask voice.

## Drift check after the build (fresh reader)

5 findings, all in the docs, all fixed: the preload import is top-level (the gate is in
`crew-shell.ts`), the patch-surface marker names, the island pill counts stopped coworkers too, the
island alert rules (notes already there, 7 s fold, read on dismiss), the dock's "+" button. No code
change. Checks after: ts-check, 217/217 unit tests, build, sync check, e2e 12/12 green.
