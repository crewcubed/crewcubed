# [CREW-CUBED] Chief runs the crew: Morning Brief, Project Lead, Crew Manager

* **Status:** Approved by Jason, 2026-12-22; reviewed by one fresh reader before the code. Builds on `chief-approvals.md` (the request, the card, the approve route) and
  `../chief-powers.md`; where they disagree, this file wins.

## Goal

Chief can do for a workspace what Rerun's Chief of Staff does, in our words, and nothing changes without an admin's tap.

**Done when**, in our own workspace: Chief moves, renames and switches off a test Crew Member, lends it an app and takes
it back, gives it a schedule, adds to its instructions, answers a question it asked and changes its model, each after
Approve and none before it; a Morning Brief he was asked for arrives; a project he was given ends in one result.

**Not here:** deleting anything, secrets and keys, paid data, webhook triggers, backup models, smart routing, share links,
approving another Crew Member's request to send or spend (the person does that where it is asked), opening a settings screen
(it needs both apps to change; he names the tap). Most of these came later: `chief-seven-gaps.md`.

## Morning Brief and Project Lead: words only (rules v6)

No new tool and no new right. Chief already has his own schedules, database, `call_agent`, `team_*` reads and `notify_user`.

- **Morning Brief.** Off until asked for. He may offer it once, never again after a no. It is one schedule of his own, on
  weekdays unless they say otherwise, at an hour they choose. The run reads and writes one short message: done, stuck, waiting on you, today. It changes nothing.
  Nothing worth saying: one line. He says once that each brief uses a little credit. The daily check-in stays as it is and does not repeat what the brief said.
- **Project Lead.** For a goal that needs more than one Crew Member or more than one day. He writes a short plan (who, what, by when, what done
  looks like), asks once, keeps it in his table `projects`, briefs each Crew Member with `call_agent`, checks what came
  back against what done looks like, sets one schedule of his own to follow up, removes it at the end, and brings back one result.
  Sending, spending and publishing keep their own approvals.

## Crew Manager: seven tools, the same card

The desktop and phone draw any title and rows, so this ships with the service alone.

| Tool | Input | What the card shows | The write |
|---|---|---|---|
| `crew_change_member` | `memberId` and one of `name`, `description`, `deptId`, `on` | The value now and after | `updateCoworker` |
| `crew_change_instructions` | `memberId`, `add` | The added text, in full | `updateCoworker` (`soul`) |
| `crew_lend_app` | `memberId`, `app`, `lend`, `account?` | App, whose account, who gets or loses it | `attach_vault_entry` / `detach_vault_entry` |
| `crew_set_schedule` | `memberId`, `slug?`, `name`, `instructions`, `when`, `timezone`, `on` | Everything, the time in words | `upsert_schedule` |
| `crew_choose_model` | `memberId?`, `connectionId`, `model` | Now and after; no `memberId` is the workspace's default | `updateCoworker` / `set_default_model` |
| `crew_answer_question` | `memberId`, `answer` | The question, read as the admin, and the answer | The reply, as that admin |
| `crew_invite` | `email` | The address, and that they join as a member | The invitation, as that admin |

One new read, `crew_list_models`: each AI connection's id, provider, models and whether it is signed in. Never a connection's name, which may be an address.

### Rules every change keeps

- **Never Chief.** The Crew Member must be in the workspace and not be Chief, by the id in his link record and by `chiefIdOf`, checked at the asking and
  at the approval. A new name or description may not read as Chief's.
- **Exact bodies.** Each write sends only the fields above, built by our code; every input is a strict object, so `tools`, `setup`, `script` or `look` is refused.
- **Two gates on tools reached by name.** The approve route's client reaches only `attach_vault_entry`, `detach_vault_entry`, `upsert_schedule` and
  `set_default_model`; Chief's own only `list_vault`, `list_schedules` and `list_ai_connections`. `chief-seven-gaps.md` adds to both.
- **The card is the truth.** Approving prepares again and compares the card; any difference is refused, as today.
- **What Chief reads back** is a title and an outcome. A title never holds an account, an address, a question or an answer.
- **Nothing private through his link.** Instructions are read to add to them, never shown to Chief: he asks that Crew Member. So he adds and never rewrites.
- **The workspace's switches hold.** Our key passes every feature check of the hub, so each change reads `getWorkspaceAccess` and refuses what the workspace's own people could not do.
- **One write each**, so "refused, nothing changed" is always true.
- **A switched-off Crew Member** can only be switched on: the hub reads nothing of it.

### Each one

- **Lend.** Apps and paid apps only: never a secret, never a custom server, so never his own link. Several accounts of one app: `account` is the number in the
  order of the Vault, the card names the account, and he tells the person how many there are. An entry shared with everyone is refused both ways. The account must work. The entry is settled at the asking and kept, so another order later changes nothing.
- **Schedule.** `when` is one of: `{ days, time }` weekly, `{ dayOfMonth, time }`, `{ date, time }` once. Our code writes the cron, so nothing runs more than once a day
  and the card says "Every weekday at 08:30, America/New_York". A schedule whose cron we did not write shows it as it is. A `script` schedule is refused.
  The hub merges an edit into what is there and files a schedule by its name, so a repeating one cannot become a single one or the other way round, a name in use is refused for a new one, and an edit of the time always sends every week.
- **Answer.** Chief's key never reads a private chat. The request holds the Crew Member and the answer. The list route adds
  the question with the admin's own session (their inbox, then that conversation), and only when that Crew Member waits on them with one question. The hub lists a question it could not
  address for every admin who reaches that Crew Member, as its own inbox does. The card's id is made of the request, the person and the question, so a new question is a new card, and Approve answers the one that was
  on screen; the hub refuses it when somebody answered first. Two hours, three at once. Approvals, spends, sign-ins and secrets stay with the person.
- **Invite.** Through the hub's own `POST /api/v1/members/invites` as the admin, so their rights, the plan's seats and the usual mail apply. As a member, never as an admin. The address is erased once answered.
- **Model.** Only a signed-in connection and a model it lists. The workspace's model is also Chief's when he has none of his own, and the card says so.

### Trying a step in our workspace first

`CHIEF_CREW_ROLLOUT` (ids or `all`; unset reaches nobody): which workspaces list and answer the seven tools and `crew_list_models`, checked
again at the approval. `all` since 2026-12-23. Newer rules follow `CHIEF_NEXT_ROLLOUT`
(`chief-setup-and-coach.md`); the other workspaces keep the rules they have.

Requests a day go from 20 to 40, since running a crew takes more of them. Ten may still wait at once.

## Tests

- Chief is refused as the target of every tool, by id and by a lookalike.
- With his link alone, no tool leaves a write on the fake hub.
- Every input field is on its card; unknown fields are refused.
- Lending never offers a secret, a custom server or his own link, and never names the account to him.
- An admin who was not asked never sees the question; an answer to a question that changed is refused; the reply carries the person's session, never our key.
- Each `when` gives the right cron and words; bad days, times and zones are refused.
- Outside the rollout a tool is neither listed nor answered, and its requests are not approved.

## Review of the code (2026-12-22, a second fresh reader)

No write without a tap was found. Changed after it: a schedule moved or resumed says it may run at once (the engine counts from the last run), a single one
that ran is refused, a paused one says so; the clocks' skipped hour is refused; reading the admin's chats has 4 seconds and never hides the other cards; a no
from the Vault is looked at again before it is told; choices show their descriptions and long text is read to the end; the same words may answer another question.

Known and left: a chat that cannot be read for a moment takes its card off the screen until the next look.
