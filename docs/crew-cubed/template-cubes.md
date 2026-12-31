# Template cubes: a cube a template brings

Jason, 2026-12-30. The picture library holds 60 and is full, so a new template cannot get a library cube. A template can
bring its own instead.

## What it is

A Crew Member of a template may carry `look` in place of `cube` (`chief/home-templates.json`, `chief/home-candidates.json`).
It is a custom cube's code, the same one the cube maker writes (`designs/custom-cubes.md`): face, hat, clothes, what it
holds, texture and color. The picture is that Crew Member's own and never enters the library.

| | Library cube (`cube`) | Template cube (`look`) |
|---|---|---|
| Takes a place in the library of 60 | Yes | No |
| Put on | At the install, with our key | When somebody next opens an app |
| Moves in Crew HQ and Home Base | Yes | Yes, drawn from the same parts as any custom cube |
| A person can pick it for another Crew Member | Yes, where it is offered | No, though they can build the same look from the parts |

## How it is put on

The hub takes such a picture only from a signed-in person, so our key cannot put it on at the install. Both apps read the
pins as they open; that call also runs `giveTemplateCubes` in the background (`lib/template-cubes.ts`):

1. At most one look every five minutes for a workspace.
2. It lists the Crew Members and keeps those whose name has a template cube and who were never given one.
3. For each, it draws the picture from the code and gives it to the hub with that person's session, as a save in the cube
   maker does, then files the code under the picture's id so the apps draw the cube from its parts.
4. It notes the Crew Member as given. A cube taken off or changed afterwards stays as the person left it.

Somebody who may not edit the Crew Member is refused by the hub; the next person to open an app tries.

By name, like the library cubes of `lib/core-cubes.ts`: one name always wears the same cube. A Crew Member a person
names "Hal" gets Hal's cube once, and can change it.

## Not yet

- **Cubes nobody can build.** A part the cube maker never offers (kept for templates) needs its art in the apps, so it
  comes with an app build. Until an app knows a part, it shows the picture.
- **Tried live.** It needs the service deployed and a signed-in person; the tests run it against a stand-in hub.
- The first minutes after an install, the Crew Member shows the cube an undressed one gets.
