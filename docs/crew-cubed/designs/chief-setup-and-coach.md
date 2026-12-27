# Chief sets up a business, coaches the crew and opens Settings

Status: built 2026-12-23, tried live in our own workspace, then on for every workspace the same night (`CHIEF_NEXT_ROLLOUT=all`,
Jason: "turn on One-Card Setup and Crew Coach for customers"). Follows `chief-approvals.md` (an admin's tap makes
every change) and `chief-crew-manager.md`. Jason, 2026-12-23: One-Card Setup, Crew Coach, and Chief opening settings screens.

## One-Card Setup

`crew_set_up`: up to four new Depts., one Core Crew, up to four Crew Members of the business's own, on one card. Before, a new customer
tapped once per thing. Everything is on the card, every instruction to its end.

- **Depts. by name**, since a new one has no id yet. A name must fit exactly one Dept., there already or new.
- **Each of the Core Crew in the Dept. of its work** (Jason, 2026-12-27). The hub puts a whole template in one Dept., so
  `coreCrew.places` names who goes elsewhere: they are moved right after the install, in the same tap, one after another. The card shows the Dept. of
  each. One that cannot move (the hub moves nobody who is switched off) stays in the main Dept. and is named in the answer; the rest goes on. Nobody of a Core Crew that was there already is moved.
- **The same checks as the single changes** (`lib/chief-members.ts`): no second Chief, no two of one name, no hidden text, the
  workspace's switch for new Crew Members, each its own cube.
- **Several writes, so it can stop half way.** In order: Depts., Core Crew, its moves, Crew Members. At the first that fails it stops and the
  answer says what was made, what was refused or unclear, and what was not started (`PartlyMade`). The hub answers well when only some Depts.
  or some of a Core Crew were made: the answer names those missing. Nothing is taken back.
- **Time.** The apps wait 130 seconds. A write may take 55, and the reads before up to 20, so none starts after 50.
- No schedules and no apps on this card: each has its own card and needs the Crew Member to exist.

## Crew Coach

Rules only (`chief/soul.md`): once a week Chief reads the week's runs, and for at most two troubles seen twice he asks for one rule with
`crew_change_instructions`. Off until somebody asks. The week after he says whether it helped:
`crew_requests` keeps an instructions change for nine days, the others two.

## Opening Settings

`crew_open_settings` answers `<service>/open/<screen>` with the steps.

- **Desktop app:** a click on such a link opens that screen of Settings instead of a page (`open-settings.ts`): the hosted page's
  own address for it (`?settings=members`), set without a reload, so nothing depends on Rerun's buttons or words. Only screens on the list, and only a click by the person.
- **Phone app:** the screens it has open there (`crew-cubed-settings-link.ts`): Notifications, Storage, Preferences, Profile.
- **Everywhere else** (a browser, an older app, a screen the phone lacks) the link is a page of ours with the steps.
- Billing and API keys are not on the list.

## Pictures

A template install leaves the pictures out, and our checker on the Mac mini gives whoever has none a random cube within a minute. So right
after a Core Crew is installed, from a card or the phone's Crew Library, `lib/core-cubes.ts` gives each of its Crew Members the cube its
original wears in the Template Studio. A new name in the Studio needs a line there. A picture never fails an install.

## Rollout

`CHIEF_NEXT_ROLLOUT` names who has these tools and the rules that teach them (v8, v9; v14 sorts the Core Crew into Depts.; v15 recommends and waits for a yes). The others keep the rules they have. For everybody: `all`, with the App Guide.
