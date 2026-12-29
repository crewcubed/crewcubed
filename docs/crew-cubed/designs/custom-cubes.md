<!-- [CREW-CUBED] Design draft, 2026-12-29. Nothing built. The look is Jason's yes (sample 3, 2026-12-29); the design still wants its review. -->

# Custom cubes: a customer makes their own

Jason, 2026-12-29: a customer picks the color, the face, the accessories and the clothes, and the cube works in both
Crew HQ and Home Base.

## In short

A cube is put together from parts that all fit one body. The customer sees it change as they pick. Both apps draw it from
the same parts, so it walks, sits and carries things in Crew HQ and in Home Base like any other cube. The finished picture
is also given to the hub, so notifications, the web and older apps show it. No AI makes a cube while a customer waits, and
a cube costs us nothing.

## What a customer picks

| Part | First set | How it is drawn |
|---|---|---|
| Color | Any, with a short row of good ones | One gray body, arms and legs, tinted in the app |
| Face | 12 | The white eyes and mouth on the black screen; we own these already |
| Hat | 12 and none | A picture made to sit on this body |
| Clothes | 12 and none | A picture made to wrap this body |
| In the hand | 12 and none | A picture, for the portrait. In Crew HQ the hands stay free for the scenes |

Never offered: Runner, Posey, Zee, Otto, Ruby and Magnus, nor parts that make one of them. Jason keeps those for paid
templates.

## The look

Jason's yes to the third sample: the glossy rounded body, chunky legs with big boots, and arms joined as on the cubes we
have. The near arm sits in a round metal socket on the side of the body, with a ball shoulder and a bent elbow; the far
one comes from behind and closes its fist around what it holds. A cube that holds nothing has both hands down.

From back to front: legs, body, face, clothes, hat, the thing held, arms. The rings stay metal, everything else of the
body, arms and legs takes the color. Each thing to hold has its own point where the fist takes it.

These arms are the portrait's. In Crew HQ and Home Base the cube has the arm and leg pieces that move, as all cubes there.

## Why it works in both houses

Crew HQ and Home Base are one engine with two sets, and the characters are the same in both. Since the Home Crew's cubes,
a character is already a body picture (with its hat and clothes), two arms and two legs (`HqFace.whole` and `limbs`, in
both `adapt.ts`). A custom cube is that body put together from layers, and limbs in its color. The poses, the props and
the scenes stay as they are.

## Where the choice is kept

In our service, one short code and one color per Crew Member and workspace, next to the pins. Both apps read them with
the list of the crew and keep them on the device.

Not in the hub's look, which was the first idea. Tried on the test workspace on 2026-12-29: the hub does save a code in
`sticker` and any `color`, unchanged. But it takes both out again for every client without a new enough build number of
Rerun's own (`legacy-client.ts`), and that is every request of the desktop app and maybe our phone builds. With the
sticker it also takes the picture. What does come back unchanged (`eyes`, `mouth`, `material`) has too few places.

Only somebody who may edit that Crew Member may save, and the service asks the hub, not the app. A Crew Member that is
deleted takes its code along. A code with a part the app does not know draws the rest without it.

## The finished picture

The app draws the cube once at 512 pixels and sends it to our service with the code. The service gives it to the hub as
that Crew Member's own picture, with the person's session, by the action behind the web page's own upload button
(`uploadCoworkerImageAction`, called as `lib/hub-actions.ts` calls the others). The hub checks the right to edit, and the
picture never enters the shared library of 60.

So notifications, the web and an app from before custom cubes show the right cube, and it works from the phone as from the
desktop. The code is saved after the picture: if the picture is refused, nothing changes and the person is told.

Tried against the live hub on 2026-12-29 without a session: the call with a picture was read and answered
`notAuthenticated`. A signed-in upload was not tried.

A later pick of one of our own cubes, or of a library picture, ends the custom cube: the code only counts while the Crew
Member wears the picture that was uploaded with it.

## Loading (Jason, 2026-12-29: "make sure the colors, faces, hats and accessories load well", on desktop and mobile)

- **The parts ship inside both apps**, as the 63 cubes do. Nothing is fetched to draw a cube, so it works on a slow line
  and with none, and no part can arrive late or be missing.
- **A cube is never seen half dressed.** The parts are decoded first, then drawn together. Until then the place is empty,
  never a body without its face.
- **A finished cube is kept as one picture** per size, by its code and color, so a long list, the chats and Crew HQ draw one
  picture each and not six. A changed cube has another code, so an old picture is never shown for it.
- **The editor has every part ready before it opens.** A tap shows in the same moment; the color follows the finger.
- **Desktop and phone draw from the same files and the same order of layers**, copied by the script that already keeps
  Crew HQ's art the same in both, with a check that fails when they differ.

It is done when, in the built apps and not a demo: every part and the short row of colors is seen on desktop, iPhone and
Android; a list of 50 custom cubes scrolls without a gap; Crew HQ and Home Base hold their speed with a full house of them;
and all of it again with the network off.

## Where it is made

A "Make your own" tile at the end of the cube picker: the big cube on top, then a row for each part, and a dice for a
random one. On the phone in the cube sheet and in New Crew Member; on the desktop in the picture picker. Admins and
whoever may edit that Crew Member, as today.

## The art

Every part is made against one blank body from the same angle, so all of them fit. What works: the blank body is painted
magenta, the part is drawn on that picture, the magenta is cut away, and the black screen lines the part up.

The sample is done: body, arms, legs, 3 hats, 3 outfits, 3 things to hold, 16 pictures, $0.32. The first set needs 27
more, about $0.60.

## Steps

1. **The sample.** Done, Jason's yes.
2. **The two proofs.** Done, but for a signed-in upload.
3. **A review of this design**, then the model in `packages/contracts`: the parts, the code, what goes on top of what.
4. **The service:** saving, reading, the picture.
5. **Both apps draw it:** portrait, chats, Crew HQ, Home Base, the phone's widget.
6. **The editor**, phone and desktop.
7. **The rest of the art.**

## Risks

- The upload action is no contract of Rerun's: a change there stops new custom cubes until we follow. Those already made
  stay. The test that watches the other actions covers this one too.
- The size of the apps: 37 pictures at about 10 KB are under 400 KB in each.
- A light color hides the light edge of the limbs, and black loses its shading. The short row is picked by eye; any
  other color is kept away from pure black and white.
- 12 hats, 12 outfits and 12 faces do not all go together. The draw order is fixed, and the sample tests the worst pairs.

## Open for Jason

- Whether it is free for all, or some parts are kept for paid templates.
