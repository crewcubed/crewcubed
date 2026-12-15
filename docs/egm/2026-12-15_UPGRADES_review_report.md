# [CREW-CUBED] Upgrades: EGM consolidated review (2026-12-15)

Target: `docs/crew-cubed/upgrades.md` (first draft) and the service code of step 2.
Mode: REVIEW, consolidated, uninterrupted. Fresh Goldfish reviewers run through `egm-synthesizer`:
egm-zoom-out, egm-comprehension (document only), egm-design, egm-implementation-readiness,
egm-codebase-details. Result: 5 blockers, 12 should-fix, 6 nits. Resolutions are listed after each item.

## Blockers

- **B1. A mixed change shrank the machine before the card was charged.** Fixed: the machine is shrunk
  first only when the change only shrinks; any change that charges is charged first, then applied from a
  fresh read of the subscription. Test added.
- **B2. The idempotency key replayed old answers** (a decline for 24 h; a free upgrade after
  Small→Large→Small→Large). Fixed: one key per attempt; the workspace is driven from a fresh read of the
  subscription, never from the update's answer. Test added (retry after a decline).
- **B3. Two subscriptions for one workspace** (double tap, two devices, two admins). Fixed: an open
  Checkout is kept for 30 minutes and handed out again; a subscription other than the one on record is
  ignored while that one is active. Tests added.
- **B4. Stripe setup unspecified**, above all the portal must not let customers change subscriptions.
  Fixed: "Stripe setup" checklist in the doc.
- **B5. Removing every upgrade was undefined** (Stripe refuses a subscription with no items). Fixed: it
  cancels at period end; a later change undoes the cancel. Test added.

## Should-fix

1. Paid but the resize failed: fixed. The answer is the view (`settingUp`), the hub's wording is never
   passed through, the webhook no longer fails (no three days of retries charging Jason's org card);
   saving the same choice again retries the resize.
2. A cancel the hub will not shrink stays on Jason's bill: logged and listed in Risks; policy is Jason's
   (question in the doc).
3. Rollout and rollback: added. `UPGRADES_LIVE` is named as a safety interlock on live keys, not a
   feature flag. Never remove a price id that has subscribers: added.
4. App-store rule: written per platform as a question for Jason; the phone build is not published until
   he answers.
5. Concurrent writes: a per-workspace lock around a change; webhooks only reread and reapply.
6. Error table completed.
7. Pro app places (YAGNI): **accepted**. v1 sells machine sizes only; places are shown "not on sale yet";
   the ops list and its token are removed.
8. Hand-written Stripe client: kept, reason in the doc (the service keeps two dependencies; four calls;
   signature check tested against Stripe's scheme).
9. Owner key scope: the billing key gets its own operation list, `resizeWorkspace` only.
10. Reconciliation: an unreadable record no longer means "none"; drift is accepted and listed in Risks.
11. Test plan: listed in the doc; an unknown price id no longer takes GET down.
12. Alternatives and Risks sections: added.

## Nits

Glossary added; specs come from `MACHINE_SPECS`; constants stated; the return URL keeps its own query
string; the four events listed; Q8 made a precondition of Q1.

## Doc vs code drift (all reconciled in the doc)

`settingUp` also covers a machine not yet at its paid size; `POST /v1/upgrades/billing` named; webhook
settings listed; Rerun skips its own Stripe when the organization has no subscription (not by `billing`);
`chargeRefused` listed; renewal date source; Checkout reuses the stored customer.
