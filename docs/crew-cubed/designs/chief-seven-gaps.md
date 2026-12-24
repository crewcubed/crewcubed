# [CREW-CUBED] Chief's last seven gaps

* **Status:** Approved by Jason, 2026-12-23, deletes included ("Yes, all of it"). Builds on `chief-approvals.md` and `chief-crew-manager.md`;
  where they disagree, this file wins.

## Goal

What Rerun's Chief of Staff can do and Chief could not: answer a waiting approval, open a settings screen, stop a job, archive old
chats, add skills and webhook triggers, manage saved keys and logins, delete. All of it with an admin's tap, and still never without one.

**Not here, on purpose:** spending, signing in to apps, seeing or typing a key's value, changing or deleting a skill, deleting chats or
files, changing Chief.

## The tools (`lib/chief-next-changes.ts`)

| Tool | Input | The write | As |
|---|---|---|---|
| `crew_answer_approval` | `memberId` | The reply, approve or deny | the admin |
| `crew_archive_chats` | `memberId`, `olderThanDays` | Archive, chat by chat | the admin |
| `crew_stop_member` | `memberId` | `cancel_run` for each run | our key |
| `crew_add_skill` | `memberId`, `name`, `whenToUse`, `instructions` | `upsert_skill` | our key |
| `crew_set_webhook` | `memberId`, `name`, `instructions?`, `on?` | `upsert_trigger` | our key |
| `crew_saved_key` | `name` and one of `newName`, `lendTo`, `takeBackFrom` | `rename_vault_entry`, `attach_vault_entry`, `detach_vault_entry` | our key |
| `crew_delete_key` | `name` | `DELETE /api/v1/vault/{id}` | the admin |
| `crew_delete_member` | `memberId` | `DELETE /api/v1/agents/{id}` | the admin |
| `crew_delete_dept` | `deptId` | `deleteBox` | our key |

Every rule of `chief-crew-manager.md` holds: never Chief, strict inputs, the workspace's own switches, two gates by name, the card compared
word for word at the tap. Chief's own client reads one tool more, `get_team_status`.

### Personal cards

An approval and old chats are private, as a question is: Chief's key never reads them. The request holds what Chief asked; the list route adds
the rest with the session of the admin who looks, and keeps under the card's id exactly what it showed (`lib/chief-questions.ts`): the
approval's call, or the ids of the chats. The tap touches that and nothing else.

- **Approval.** Every ask of the card is shown in full. Text with characters nobody can see shows no card: it is answered in its chat. Decline sends
  the no, and the request keeps waiting when that no could not be sent. Spends, sign-ins, keys and computers are other kinds, never shown here.
- **Chats.** Finished threads nobody used for `olderThanDays` (7 or more), twenty a card. General, a chat that waits, works or stopped on an error is
  left out. At the tap the list is read again: one used since is left alone.

### Two cards for a delete

A change with `again` is not run by its first approval. The request stays, under the same record, with new words and a new card id, so a double tap on
the first card answers nothing. The second approval prepares and compares again, then runs. Either no ends it. The rows name what is lost.

### What each one refuses

- **Stop:** when nothing runs, also at the tap. It says when a part went on.
- **Skill:** a name in use, by its name or its file, or when the list could not be read: the workspace replaces a skill of the same name.
- **Webhook:** the hub's answer holds the private address. It is dropped, never stored, logged or told to Chief: the admin copies it from Routines.
- **Keys:** app logins and keys only. A server added by its address is never touched, which Chief's own link is. Chief has no list: he sends the
  name the person gave, and hears neither the account nor who has it: the card says who has it, also when nothing would change. A name two entries share is refused.
- **Dept.:** one with Crew Members, and the last one.

## Settings screens open by themselves

The desktop app opens the screen of a `crew_open_settings` link when it arrives (`open-settings-script.ts`): only in the newest message, only when it
came after the words this person typed last, only when those words stand just above it, once. An old chat opens nothing. The phone has no such
screens: the link shows the steps, as before.

## Trying it first

`CHIEF_NEXT_ROLLOUT`, checked at the asking and at the tap. What it held before (`crew_set_up`, `crew_open_settings`) now follows
`CHIEF_CREW_ROLLOUT`. Rules v10.

## Review of the code (2026-12-23, a fresh reader)

No write without a tap and no delete on one approval was found. Changed after it: every ask of an approval is read to its end; Decline All leaves approvals
waiting, since it would tell a Crew Member no unread; a no without a clear answer says so; names somebody typed show a stand-in when they hold characters
nobody can see; a deleted Crew Member is looked for before it is called deleted; a draft or another chat opens no settings screen.
