# [CREW-CUBED] The time zone of the crew and of Chief's check-in

* **Status:** Approved by Jason, 2026-12-24 ("Yes, build it").

## The problem

The organization API makes and changes a workspace without a time zone, and the sign-up installer makes Chief's
"Daily check-in" with none, counting on the workspace's. So it runs at 9:00 UTC. Setting the workspace's time zone later
does not move it: a schedule keeps the zone it was made with, and only an admin can set the workspace's, in Settings.

## What happens now

Nobody is asked (Jason, 2026-12-30: "If we pull it from the device we don't need a pop-up at all, just the settings so they
can change it on desktop or mobile"). A question in the desktop app, shipped in 0.19.10, is gone.

1. Both apps send the device's time zone in `x-time-zone` (`CREW_CUBED_SERVICE_HEADERS.timeZone`) when they read the pins,
   which they do as they open. Apps installed before this change send it too.
2. For an admin, `lib/crew-zone.ts` runs after the answer. It reads the zone the hub wrote on the lead, Chief or Butler. With
   none, the device's becomes the workspace's, saved as the form of Settings, General does (`updateWorkspaceAction`, with the
   person's own session), so the whole crew takes it, Crew Members hired later included. Somebody of our own team is an admin
   of a customer's workspace while inside it, but is not in its list of members: theirs is never used.
3. Then Chief's "Daily check-in": when it repeats and has no zone, it takes the workspace's through `upsert_schedule` with
   `timezone` alone.
4. A zone that is set, `UTC` included, is never changed by a device. It belongs to the workspace, not to a person: it does not
   follow somebody who travels, nor flip between two admins. No other schedule is touched.
5. A device on UTC, or a zone that is not one, sets nothing.
6. `crewzone:v1:<workspace>` in our store holds one look an hour, and thirty days once both have a zone.

When 9 AM has passed that day in the new zone, the workspace makes up for the check-in with one run at once.

## Changing it

An admin only, in either app. Schedules already made keep their zone.

- **Desktop:** Settings, General, Time zone, Save: the hub's own form.
- **Phone:** Preferences, Time Zone (`TimeZoneScreen.tsx`). The one in use and the phone's own are one tap away, any other is
  found by its city. The hub's mobile API cannot set a zone, so the phone asks our service: `GET` and `PUT
  /v1/workspace/time-zone`. The list comes with the answer, since the phone's JavaScript has none.

## Chief

The workspace's own time zone stays the customer's to say. Until then Chief is told the date in UTC, so his rules (v13) have him
take the zone of his check-in, give it to every schedule he makes, and offer the General screen after a setup.
