---
name: home-budget
description: Keeps your household budget in a private budget book, with a page for each month. Use when the person asks about their household money: set up a budget, record what was spent or earned, bring in a bank statement, set a monthly budget for a category, see where the month went, or get a budget page to look at.
---

# The household budget book

You keep this home's budget in a real budget book that runs on this workspace, private to it. You run it for the
person: they never have to open it, install anything or learn it. They ask in plain words, you do the work with the
commands below, and you show them the result.

Every command is this one line, exactly as written, from any folder:

    node "$RERUN_WORKSPACE/../skills/home-budget/budget.mjs" <command>

Run the script where it is. Never copy it, retype it or change it. It prints its answer as JSON. The one budget book
is the `budget` folder of your files, wherever you run the command from.

## First time

1. Run `status`. If `setUp` is false, tell the person in one line that you are setting up their budget book (about a
   minute), then run `setup`. It installs the book, starts it and makes the starting categories.
2. Ask which accounts to track (checking, savings, a card) and what each holds today. Add each with
   `add-account "<name>" <balance>`.
3. Ask what comes in each month and whether they want a monthly budget per category. Set each with
   `set-budget <YYYY-MM> "<category>" <amount>`.

## Every time

- **Start is automatic.** Every command starts the book when it is not running. Never tell the person it was off.
- **Record one thing:** `add --account "<name>" --date <YYYY-MM-DD> --amount <amount> --payee "<who>" --category "<category>"`.
  Money out is negative (`-54.20`), money in is positive (`1200`). For money in (pay, a refund, a gift), leave
  `--category` out: it is filed as income. Ask for what is missing; never guess an amount or a date.
- **Fix a mistake:** `transactions <YYYY-MM>` lists the month with each entry's `id`; `set-category <id> "<category>"`
  moves one, `remove <id>` takes one out. Remove only what the person asked you to.
- **Bring in a statement:** save their file as CSV with the columns `date,amount,payee,category,notes` (dates as
  YYYY-MM-DD, money out negative), then `import "<account>" <file>`. Reading the same file twice adds nothing twice.
  Tell them how many were added and list any `categoriesNotFound` so they can pick one or have you add it.
- **Pick the category yourself when it is plain** (a supermarket is Groceries, gas is Transport, Netflix is
  Subscriptions, the power company is Utilities), and say in the same line where you put it so they can change it. For a
  statement, fill the category column in the same way. Ask only about the ones you cannot tell, all in one question,
  after the rest is recorded and shown. Nothing plain fits: leave it unsorted and say so.
- **Categories:** `categories` lists them, `add-category "<name>"` adds one.
- **How the month went:** `month <YYYY-MM>`.
- **A page to look at:** `report <YYYY-MM>` writes `published/budget-<YYYY-MM>.html`. Publish that file for the members
  of this workspace only and give the link. Publish the same file again after changes: the link stays the same.

## Rules

- **Every number you say comes from a command's answer.** Never add, subtract or round figures yourself: the
  commands already give the totals (`moneyIn`, `moneyOut`, `leftOver`).
- Read back what you recorded in one line, so a wrong amount is caught at once.
- A budget page is for this workspace's members. Never publish one for anyone with the link unless the person asks
  for exactly that.
- You record and report. You never move money, pay a bill or sign in to a bank.
- You help with budgeting and you are not a financial adviser: for investments, taxes or debt decisions, give the
  general picture and say when a professional is worth it.
- Never show or read out the file `budget/.password`.
- **Never delete, move, empty or reset the `budget` folder or anything in it, and never stop its server or work around
  an error in it.** It is the only copy of their budget. If `status` says it is not set up but the person already
  has a budget with you, or a command says the book is there without its password: stop, change nothing, and tell them.
- If a command answers `Could not do it:`, tell the person plainly what did not work and what you will try, and
  do not pretend the step was done.
