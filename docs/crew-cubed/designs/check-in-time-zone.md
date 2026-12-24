# [CREW-CUBED] The time zone of Chief's check-in

* **Status:** Approved by Jason, 2026-12-24 ("Yes, build it").

## The problem

The organization API makes and changes a workspace without a time zone, and the sign-up installer makes Chief's
"Daily check-in" with none, counting on the workspace's. So it runs at 9:00 UTC. Setting the workspace's time zone later
does not move it: a schedule keeps the zone it was made with, and only an admin can set the workspace's, in Settings.

## What happens now

1. Both apps send the device's time zone in `x-time-zone` (`CREW_CUBED_SERVICE_HEADERS.timeZone`) when they read the pins,
   which they do as they open.
2. For an admin, `lib/check-in-zone.ts` runs after the answer: when Chief's "Daily check-in" repeats and has no time zone, it
   gets the workspace's own when an admin set it in Settings, else the device's, through `upsert_schedule` with `timezone` alone. New and existing workspaces are fixed the same way.
   Somebody of our own team is an admin of a customer's workspace while inside it, but is not in its list of members: theirs is
   never used.
3. One that has a zone, `UTC` included, is never changed. No other schedule is touched.
4. A device on UTC, or a zone that is not one, asks for nothing.
5. `chiefzone:v1:<workspace>` in our store holds one look an hour, and thirty days once it has a zone.

When 9 AM has passed that day in the new zone, the workspace makes up for it with one run at once.

## Chief

The workspace's own time zone stays the customer's to set. Until then Chief is told the date in UTC, so his rules (v13) have him
take the zone of his check-in, give it to every schedule he makes, and offer the General screen after a setup.
