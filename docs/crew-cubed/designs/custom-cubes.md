<!-- [CREW-CUBED] Design draft, 2026-12-29. Nothing built. Waits on Jason's yes to the sample's look. -->

# Custom cubes: a customer makes their own

Jason, 2026-12-29: a customer picks the color, the face, the accessories and the clothes, and the cube works in both
Crew HQ and Home Base.

## In short

A cube is put together from parts that all fit one body. The customer sees it change as they pick. Both apps draw it from
the same parts, so it walks, sits and carries things in Crew HQ and in Home Base like any other cube. No AI makes a cube
while a customer waits, and a cube costs us nothing.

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

## Why it works in both houses

Crew HQ and Home Base are one engine with two sets, and the characters are the same in both. Since the Home Crew's cubes,
a character is already a body picture (with its hat and clothes), two arms and two legs (`HqFace.whole` and `limbs`, in
both `adapt.ts`). A custom cube is that body put together from layers, and limbs in its color. The poses, the props and
the scenes stay as they are.

## Where the choice is kept

In the Crew Member's own look at the hub, where the picked cube is kept today, so every phone and computer of the
workspace sees it and nothing of ours has to store it:

- `color` holds the color.
- `sticker` of kind `icon` holds a short code for the parts: letters and digits, 64 at most, which is all the hub allows there.

To prove before anything is built on it: that the hub saves a code that is no icon of its own and gives it back unchanged.
If it does not, our service keeps the choice instead.

An app from before custom cubes shows one of the 40 cubes. A code with a part the app does not know draws the rest without it.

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

## Notifications and the web

Those draw a picture and know nothing of parts. The hub lets a Crew Member wear a picture uploaded for it alone, outside
the shared library of 60, but only its web page can upload one today:

- **Desktop:** it shows that page, so it can upload the finished cube. To prove.
- **Phone:** no way found yet. A cube made on the phone would show another cube in notifications until Rerun opens the
  upload to apps, or the desktop app is opened.

An uploaded picture is drawn today as a photo in a frame. Our apps have to look for the code first.

## Where it is made

A "Make your own" tile at the end of the cube picker: the big cube on top, then a row for each part, and a dice for a
random one. On the phone in the cube sheet and in New Crew Member; on the desktop in the picture picker. Admins and
whoever may edit that Crew Member, as today.

## The art

Every part is made against one blank body from the same angle, so all of them fit. Borrowed parts do not: a rough try with
the hats of three Home cubes left gaps, while the tint and the faces held.

| Step | Pictures | Cost at $0.03 each |
|---|---|---|
| Sample | The blank body, its limbs, 3 hats, 3 outfits, 3 things to hold: 11 | About $0.35, $1 at most |
| First set | 27 more | About $0.80, $2 with second tries |

## Steps

1. **The sample.** Jason looks at it and says yes, or what to change.
2. **The two proofs:** the code in the look, and the desktop upload, on the test workspace.
3. **A review of this design**, then the model in `packages/contracts`: the parts, the code, what goes on top of what.
4. **Both apps draw it:** portrait, chats, Crew HQ, Home Base, the phone's widget.
5. **The editor**, phone and desktop.
6. **The rest of the art.**

## Risks

- The size of the apps: 37 pictures at about 10 KB are under 400 KB in each.
- A light color hides the light edge of the limbs, and black loses its shading. The short row is picked by eye; any
  other color is kept away from pure black and white.
- 12 hats, 12 outfits and 12 faces do not all go together. The draw order is fixed, and the sample tests the worst pairs.

## Open for Jason

- Whether it is free for all, or some parts are kept for paid templates.
