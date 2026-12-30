# Depts. in an invitation

Jason, 2026-12-23: somebody invited may get no Dept., one, several or all of them.

The hub's invitation holds a scope only: every Dept. (`all`) or none until an admin gives one (`assigned`). Once a
person is in, Settings → Members → the person sets each Dept.; before that there is nobody to give it to. So the
picks wait with the Crew Cubed service.

## How it goes

1. On the desktop, "Choose Depts." (the hub's "None, assign later", renamed) draws the workspace's Depts. under the
   form (`apps/desktop-app/src/main/crew-cubed/invite-depts-script.ts`). Only an admin sees them.
2. Invite is held while the picks are saved: `POST /v1/members/depts` `{ email, deptIds }`. The hub's own invitation
   goes out only after. Picks that cannot be saved stop it, with the reason under the Depts.
3. The person joins with the scope `assigned`, so they see no Dept. they were not given. The service then gives
   `use` on each pick with the organization key (`apps/crew-cubed-service/lib/invite-depts.ts`): when anybody of the
   workspace opens an app (the pins are read then), and on the quarter-hourly run of `/v1/chief/links/sweep`.

`GET /v1/members/depts` answers `{ admin, depts, picks }`; the page names the picks under a pending invitation.

## Rules

- Admins only, on both calls. Somebody already in the workspace is refused: their Depts. are set on their own page.
- An empty list clears the picks. Inviting the same address again replaces them.
- A level an admin set before the picks are given stays as it is.
- Picks go when the person joined as an admin or with every Dept., and an hour after they were saved when no
  invitation is out (withdrawn, expired, or refused by the hub).
- The person is matched by the invited address. Somebody who joins with another address gets nothing by themselves:
  an admin sets their Depts. on their page.

## The phone

Preferences → Invite Members (`apps/mobile/src/components/settings/invite/InviteScreen.tsx`), for admins. The hub's own
call for the phone takes an address only and gives every Dept., so the service sends the invitation:
`POST /v1/members/invite` `{ email, deptIds }`, where `null` is every Dept. and an empty list none. It keeps the picks
first, then calls the organization API's `addWorkspaceMember` as a Member. The email is ours
(`lib/invite-email.ts`: Butler for a Personal workspace, Chief for a Work one); the hub's own goes out only when ours cannot.
An invitation made on the desktop still goes out with the hub's email. Another role, a pending invitation and withdrawing one stay on the desktop.

The question about the team in the first-time setup still uses the hub's call: every Dept.
