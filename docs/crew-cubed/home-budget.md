# The household budget book: a tool a Crew Member runs

Jason, 2026-12-30: open-source tools that replace software people pay for monthly, run for the person by a Crew
Member, with pages to look at. This is the first one.

## What it is

Penny keeps a home's budget in [Actual Budget](https://github.com/actualbudget/actual) (MIT), run as it is published on
the workspace's own machine. The person never opens it: they talk to Penny, and she works the book with one script,
`apps/crew-cubed-service/chief/skills/home-budget/budget.mjs`, which comes with her skill `home-budget` (`SKILL.md`
beside it).

| The person says | Penny runs | What comes back |
|---|---|---|
| "Start a budget" | `setup`, `add-account`, `set-budget` | A book with accounts and monthly budgets |
| "I spent 82 at the market" | `add` | The entry, read back |
| "Here is my bank statement" | `import` (CSV) | How many were added; the same file twice adds nothing twice |
| "How did the month go?" | `month` | Money in, money out, left over, by category |
| "Show me" | `report`, then publishes the page | A page for the workspace's members, shown in the chat |

## The template

`Home Crew · Budget Book` (`chief/home-templates.json`) is Penny with this tool: her instructions, the skill with its
script, and a weekly check on Sundays. `toolSkills` names the skill folders a Crew Member carries;
`chief/build_home_crew.py` puts them on the studio Crew Member before the capture, so an install has them. An install
starts clean: the book is made the first time the person asks for a budget, in about a minute.

Penny of the Home Crew has the same name and cube but not the skill, so a workspace that has the Home Crew and adds
this template has two Pennys. Which of the two carries the book is Jason's to decide.

An installed Crew Member is a copy: a later change of the skill reaches new installs only.

## How it runs

- **Where:** folder `budget` of the Crew Member's files, whatever folder a command is run from: the two Actual packages
  (one pinned version, `ACTUAL_VERSION`), the book's data, its password, port and log. About 320 MB of disk and 160 to
  200 MB of memory while it runs, on the included machine (2 processors, 8 GB, 20 GB). The script is run where the
  skill keeps it, never copied.
- **Started on demand.** The machine allows no background service (no user systemd, no cron, no sudo), so nothing
  brings the server back after a restart. Every command starts it when it does not answer, in about a second.
- **Private.** The server listens on 127.0.0.1 only. Its password is random, made at setup, kept in
  `budget/.password` and never shown.
- **A port of its own.** Each book has a free port, kept in `budget/port`. A server that does not take the book's password
  is somebody else's: the book moves to another port.
- **One command at a time** (`budget/lock`), each on a fresh copy it gives back. Two at once left the book out of step.
- **Never reset.** No command deletes the book, and setup refuses to write over one whose password is gone.
- **Numbers come from the book.** `month` and `report` add every total in the script (`monthSummary`); the skill
  tells the Crew Member never to add figures itself.
- **It records and reports.** It never moves money or signs in to a bank.

## Not yet

- **A real machine restart and the workspace backup** were not tried: only a stop and start of the server.
- **A login for the person to the book's own screens.** The machine has no address from outside; a published page is
  what they look at.
- **Updates.** A newer Actual version is a change of `ACTUAL_VERSION`, tried first on a test workspace.

## Others like it

The same shape (a pinned open-source tool in the Crew Member's files, one script, started on demand, pages to look
at) fits tools that run as a plain process with a file or SQLite. Tools that need Docker or a database server beside
them do not fit the included machine.
