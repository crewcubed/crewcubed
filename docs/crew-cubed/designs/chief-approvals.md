# [CREW-CUBED] An admin approves what Chief adds or changes

* **Status:** Approved by Jason, 2026-12-22 ("Yes, build it, desktop first and then phone"). Builds on `../chief-powers.md`; where they disagree, this file wins.

## Goal

Chief's tools can ask for a change to the workspace; only an admin's tap in our app makes it. A yes in the chat
(`confirmed: true`) no longer counts.

**Done when**, in our own workspace: Chief asks for a Crew Member, the card opens on the desktop and on the phone, Approve
makes it and Chief says so in the same turn; a request sent with Chief's link alone changes nothing; a member who is not
an admin cannot approve.

**Not here:** moving, renaming, switching or deleting Crew Members, lending apps, schedules (later steps; they reuse this).
What a person adds by hand in the app is unchanged and asks nobody.

## How it goes

1. Chief calls `crew_create_member`, `crew_install_template`, `crew_create_dept` or `crew_rename_dept`. The service checks
   the request as before (the Dept. exists, no twin, no second Chief, the workspace allows new Crew Members), and keeps it as
   a **request** for 24 hours. Nothing in the workspace changes.
2. An admin's app shows the request on a card, with every value that would be written. **Approve** or **Decline**.
3. Approve sends the request's id, nothing else. The service checks the person's session with the hub, that they are an
   admin of that workspace now, that nobody answered yet, and that the card would still read the same; then it makes the change.
4. Chief's call waits for the answer until 45 seconds after it came in (the engine drops a call at 60), so usually he goes
   on in the same turn. Past that he is told whether it still waits for an admin or is being made, ends his turn, and
   reads the outcome later with `crew_requests` (title, state and outcome only).
5. The built-in tool that lets Chief make a Crew Member in his own Dept. (`createAgent`) would go round the card: the link
   sweep switches it off once, when a workspace gets its link. An admin who switches it on again is left alone.

## The service

| Piece | What |
|---|---|
| `lib/chief-changes.ts` | The four changes. Each has `prepare` (reads and checks, answers the card) and `run` (writes) |
| `lib/chief-requests.ts` | The store: ask, list, answer, outcome |
| `lib/chief-tools.ts` | Chief's door. A writing tool only files a request and waits |
| `lib/hub.ts` | `CHIEF_OPERATIONS` keeps the reads. A new `APPROVED_OPERATIONS` holds the four writes, and only the approve route builds that client. A bug in Chief's door cannot write: its client refuses the operation |

**Store.** One Redis hash per workspace, `chiefreq:v1:<workspaceId>`: request id → `{ kind, title, rows, note, input,
fingerprint, askedAt, state, answeredAt?, text? }`. States: `waiting`, `running`, `done`, `failed`, `unknown`, `declined`; `expired` is read from the
clock. Every change of state is one script that writes the new record only if the old one is still there word for word,
so two taps, or an Approve and a Decline, act once, and a crash leaves either `waiting` (tap again) or `running`. A
request `running` for more than 5 minutes reads as `unknown`: "it may have happened, look first". An answered record
keeps its title and outcome only, and leaves after 48 hours.

- Few may wait at once and few may be asked in a day (`lib/chief-requests.ts`, `lib/chief-limits.ts`), so a flood is short.
- The same change asked again while waiting, being made or unknown (for ten minutes) is the same request; one declined in the last 24
  hours is refused.
- Approving prepares the change again, before anything is marked. A hub that does not answer leaves it waiting. If the
  card would differ (a Dept. was renamed, the Core Crew changed), it is `failed` and Chief is told to ask again.
- Once the write was sent, only a clear refusal by the hub is `failed`; anything else without an answer is `unknown`.
- Text with characters that hide or reorder other text is refused when asked; long blank runs are shortened, so nothing sits
  below an empty page. The cube is picked when asked, kept, and shown.
- Requests asked before `CHIEF_LINK_ROTATE_BEFORE` are void, and `CHIEF_MCP_PAUSED` stops approvals too.

**Endpoints** (`/v1`, the person's own hub session, as every other one)

| Call | Answer |
|---|---|
| `GET /v1/chief/requests` | `{ admin, workspace, requests }`. A member who is no admin gets an empty list. It checks the session with the hub and reads the store, no organization call, since the apps poll it |
| `POST /v1/chief/requests/{id}/approve` | `{ state, text }`, admins only |
| `POST /v1/chief/requests/{id}/decline` | The same |

**The card** is words from the service: `{ id, kind, title, rows: [{ label, value, long }], note, askedAt, expiresAt }`. The
apps draw any title and rows, so a later kind of change needs no new app. Labels come from our code; values are
Chief's and are shown as plain text, in full.

**Chief's link** is replaced every day instead of every week. A link a day old is left up to a day more while Chief
is working, so a turn is not cut. The sweep runs every 15 minutes.

**Chief's words** (rules v5): he no longer asks with `ask_user` before these four tools; the card is the question. He
says in one line what he is asking for, calls the tool, and says an admin approves it in the Crew Cubed app on the phone
or the desktop when it is still waiting.

## The desktop

A window over the workspace, like Upgrades and the shared Crew Member (`rerun-shell://app/crew-requests.html`), opened by the
main process when a request waits and closed when none is left. It never takes the keyboard, and Approve answers only after
that request has been on screen for a moment and its long text was scrolled to the end, so a tap or an Enter meant for
something else approves nothing. It names the workspace, and closes when the person switches to another. One request at a
time, oldest first, "1 of 3" and Decline All when there are more, and "Not Now" closes the window until
another comes or Chief starts a new turn, so asking him about it brings the card back.

The main process asks the service every 5 seconds while Chief works (his call is held, so he reads as working), every 2
minutes otherwise, at once when the window gets the focus, and not at all while hidden or for a member who is no admin
(checked again each time the workspace changes, and every 30 minutes). Closing the window is "Not Now".

## The phone

The same card as a sheet over the Home or a chat, never over a sheet the person opened. The app asks every 5 seconds while
a Crew Member runs, every 2 minutes otherwise, only while it is on screen and only for an admin. The instructions are read
in the sheet itself, and Approve answers once the end was on screen. Coming back to the app brings back one put off. It
reaches phones as an over-the-air update.

## Security notes

- Chief's own hub token is not a hub session: the hub's `/api/v1/me` reads a person's account token only.
- Reads stay as they are: names, short descriptions, app states, pace.
- An older app shows no card. The request waits and expires; Chief says which apps show it.

## Tests

- With Chief's link alone every writing tool leaves the fake hub without one write call; the door's client throws on each write.
- A member, another workspace's admin, an expired, answered or changed request: refused, nothing written.
- Two approvals at once, or an approval with a decline: one acts.
- Every field of every change's input is on its card (checked from the schema, so a new field without a row fails).
- A hub timeout reads `unknown`, never `done`.

## Review (2026-12-22, one fresh reader before the code)

Changed after it: the built-in create tool switched off, one script per state change, one deadline for the wait, `unknown`
instead of `failed` after a sent write, the cube kept from the asking, blank runs, scroll to the end, the daily cap, void
requests, the sweep's pace, `confirmed` still taken and ignored for a Chief on older rules.
