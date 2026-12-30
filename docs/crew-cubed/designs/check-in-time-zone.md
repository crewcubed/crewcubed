# [CREW-CUBED] The time zone of the crew and of Chief's check-in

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

## The whole crew

Without a zone of its own a workspace puts every Crew Member on UTC: a 9:00 AM reminder set by one of them comes at 1:00 AM
in Los Angeles. The hub takes a workspace's zone from one place, the form of Settings, General, which gives it to the whole
crew, Crew Members hired later included. So the desktop app asks (`crew-cubed/time-zone.ts`, Jason, 2026-12-29):

1. When a workspace with a lead opens, it reads the zone the hub wrote on the lead, and the person's own line among the
   members. It asks only when there is no zone and the person is an admin who is really a member: our own team is listed
   without a role. A computer on UTC asks nothing.
2. "Set your crew to Los Angeles time?", **Use Los Angeles Time** or **Not Now**. It waits while Settings or a dialog is open.
   Asked at most once every seven days in a workspace, on one computer (`crew-cubed-time-zone.json`).
3. On yes it opens General, picks the zone in the page's own form and saves (`time-zone-script.ts`), then reads the zone
   again. Once the hub has it, Settings close. If not, General stays open with a note to pick it by hand.

Schedules already made keep their zone, as when an admin sets it by hand. The phone has no such question yet: the hub's
mobile API cannot set the zone.

## Chief

The workspace's own time zone stays the customer's to say. Until then Chief is told the date in UTC, so his rules (v13) have him
take the zone of his check-in, give it to every schedule he makes, and offer the General screen after a setup.
