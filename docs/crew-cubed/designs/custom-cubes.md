<!-- [CREW-CUBED] Design draft, 2026-12-29. The look is Jason's yes (sample 3). Reviewed the same day: docs/egm/2026-12-29_CUSTOM_CUBES_review.md. -->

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

Never offered: Runner, Posey, Zee, Otto, Ruby and Magnus, nor a part drawn after one of them. Jason keeps those for paid
templates. What is for sale later is a part's own mark, not a change of this design.

## The look

Jason's yes to the third sample: the glossy rounded body, chunky legs with big boots, and arms joined as on the cubes we
have. The near arm sits in a round metal socket on the side of the body, with a ball shoulder and a bent elbow; the far
one comes from behind and closes its fist around what it holds. A cube that holds nothing has both hands down.

From back to front: legs, body, face, clothes, hat, the thing held, arms.

A part that takes the color is two pictures: `tint`, a white shape the app fills with the color, and `over`, drawn on top
as it is: transparent black for the shade, transparent white for the light, and the rings and the screen in their own
colors. That is plain stacking of pictures, so a phone, the desktop and our service all get the same cube, with no filter
and no canvas.

These arms are the portrait's. In Crew HQ and Home Base the cube has the arm and leg pieces that move, as all cubes there.

## Why it works in both houses

Crew HQ and Home Base are one engine with two sets. Of the 63 cubes, the Home Crew's 22 already have a body picture with
its hat and clothes, two arms and two legs (`HqFace.whole` and `limbs`, in both `adapt.ts`). A custom cube is drawn that
way: the body, face, clothes and hat stacked in the body's place, and four limbs in its color. The limbs become a stack
too, so both `Character.tsx` learn to draw one. The poses, the props and the scenes stay as they are. What the cube holds
is left out, since the scenes need its hands.

## Where the choice is kept

A cube is written as one code: `1.<face>.<hat>.<clothes>.<hand>.<rrggbb>`, `-` for none, such as `1.happy.chef.-.mug.2b8cf0`.
A part's name is never used again for another part.

1. The app sends the code for one Crew Member to our service (`PUT /v1/crew-members/{id}/custom-cube`).
2. The service checks it, draws the cube at 512 pixels from its own copy of the parts, and gives the picture to the hub as
   that Crew Member's own, with the person's session: the action behind the web page's upload button
   (`uploadCoworkerImageAction`). The hub checks the right to edit. The picture never enters the library of 60.
3. The hub answers with the picture's id. The service files the code under that id, per workspace, and never changes it.

An app reads the codes of the pictures its Crew Members wear (`POST /v1/custom-cubes`), and keeps them on the device. A
picture id names its Crew Member and cannot be guessed, so a person only gets the codes of those they already see.

So the picture worn decides, always. Two people saving at once, a photo uploaded on the web, a library picture: whatever
the hub shows last is what counts, and no second list has to be put right. A code nobody wears any more is a few bytes.

| What happens | New apps | Web, notifications, older apps |
|---|---|---|
| The picture worn has a code | The cube from its parts | The picture |
| It has none, or the app does not know a part of it | The picture | The picture |
| One of our cubes is picked | That cube. The app first has the service take the picture off (`DELETE`, `wearCoworkerImageAction`) | That cube in our apps, the initials on the web, as today |
| The same, in an app from before custom cubes | The custom cube stays, since an uploaded picture wins there | The same |
| Our service cannot be reached | What the device kept, else the picture | The picture |
| The picture is refused | Nothing changes, and the person is told | The same |
| The picture is taken, the filing fails | The picture. The editor stays open and Save runs again | The picture |

An older app shows the picture in a round frame, and in Crew HQ as a framed photo. The hub keeps it at 256 pixels.

Not in the hub's look, which was the first idea. It does save a code in `sticker` and any `color` (tried 2026-12-29), but
`legacy-client.ts` leaves both out of the list of Crew Members for a client without a new enough build number of Rerun's.

A shared or duplicated Crew Member, and one from a template, starts without the custom cube, as it starts without an
uploaded picture today.

Limits: 20 saves in ten minutes for a person. The chief of a workspace cannot wear one: the hub keeps that picture for us.

## Loading (Jason, 2026-12-29: "make sure the colors, faces, hats and accessories load well", on desktop and mobile)

- **The parts ship inside both apps**, as the 63 cubes do. Nothing is fetched to draw a cube, so it works on a slow line
  and with none, and no part can arrive late or be missing.
- **A cube is never seen half dressed.** The parts are decoded first, then drawn together. Until then the place is empty,
  never a body without its face.
- **The editor has every part ready before it opens.** A tap shows in the same moment; the color follows the finger.
- **Phone, desktop and service hold the same files and the same order of layers.** A script copies them, and a test fails
  when one differs.

It is done when, in the built apps and not a demo: every part and the short row of colors is seen on desktop, iPhone and
Android; a list of 50 custom cubes scrolls without a gap; Crew HQ and Home Base with 20 of them run as smooth as with 20 of today's;
and all of it again with the network off.

## Where it is made

"Make your own" at the end of the cube picker: the big cube on top, then a row for each part, and a dice for a random one.
Whoever may edit that Crew Member, as today.

- **Phone:** in the cube sheet. In New Crew Member it comes after: the Crew Member is made first, then wears its cube.
- **Desktop:** the picture picker is Rerun's page, so it only gets the button. The editor is a window of our own.

## The art

Every part is made against one blank body from the same angle, so all of them fit. What works: the blank body is painted
magenta, the part is drawn on that picture, the magenta is cut away, and the black screen lines the part up.

The sample is done: body, arms, legs, 12 faces of ours, 3 hats, 3 outfits, 3 things to hold, $0.32. The full set needs
about 27 more, $0.60. It waits until the sample is proven on desktop and mobile (Jason, 2026-12-29).

## Steps

One pull request each, on top of one another:

1. The parts, the code and the order of layers in `packages/contracts`, with the sample's files.
2. The service: save, read, take off.
3. Desktop: the cube in lists, chats, dock and island, then Crew HQ and Home Base.
4. Phone: the same, and the widget.
5. The phone's editor.
6. The desktop's editor.
7. After the proof, the rest of the art.

Before anything ships: one upload with a real sign-in, on the test workspace. Until then the hub has only been seen to read the call and
refuse it unsigned.

## Where it stands (2026-12-29)

Steps 1 to 6 are built, with the sample's parts. In Crew HQ and Home Base the arms and legs are cut from the cube's own
picture and hang from its joints (`CUSTOM_CUBE_LIMBS`), as the other cubes' do (Jason, 2026-12-29).

Seen working: 20 of them in both buildings in the desktop app, once with the service gone; the desktop's maker against
stand-ins of the hub and the service; both buildings, the maker and a list of 50 in the iPhone simulator and on an
Android emulator.

Not seen yet: a real save by somebody signed in, and the button in Rerun's real picker. Smoothness was not measured.

## Risks

- The upload action is no contract of Rerun's: a change there stops new custom cubes until we follow. Those already made
  stay. The test that watches the other actions watches these two too.
- The size of the apps: the sample is 29 files, 324 KB; the full set about 700 KB.
- A light color hides the light edge of the limbs, and black loses its shading. The short row is picked by eye; any
  other color is kept away from pure black and white.
- 12 hats, 12 outfits and 12 faces do not all go together. The draw order is fixed, and the sample tests the worst pairs.
