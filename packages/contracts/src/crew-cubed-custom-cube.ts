// [CREW-CUBED] A cube the customer makes (docs/crew-cubed/designs/custom-cubes.md). Added by Crew Cubed to its fork
// of Rerun (AGPL-3.0-only); not part of Rerun.
import { z } from 'zod'

import type { CoworkerLook } from './coworker-look.js'
import { CUBE_CUFFS, CUBE_PART_BOXES, type CubePart } from './crew-cubed-cube-part-boxes.js'
import { CUSTOM_CUBE_CLOTHES, CUSTOM_CUBE_COLORS, CUSTOM_CUBE_FACES, CUSTOM_CUBE_HATS, CUSTOM_CUBE_HELD, CUSTOM_CUBE_TEXTURES } from './crew-cubed-custom-cube-parts.js'

const customCubeSchema = z.object({
    color: z.string().regex(/^#[0-9a-f]{6}$/),
    face: z.enum(CUSTOM_CUBE_FACES),
    hat: z.enum(CUSTOM_CUBE_HATS).nullable(),
    clothes: z.enum(CUSTOM_CUBE_CLOTHES).nullable(),
    held: z.enum(CUSTOM_CUBE_HELD).nullable(),
    texture: z.enum(CUSTOM_CUBE_TEXTURES).nullable(),
})
export type CustomCube = z.infer<typeof customCubeSchema>

// A bright color at `hue`, from 0 to 1 around the wheel.
export function cubeColorAt(hue: number): string {
    const [saturation, lightness] = [0.82, 0.54]
    const channel = (shift: number) => {
        const k = (shift + hue * 12) % 12
        const value = lightness - saturation * Math.min(lightness, 1 - lightness) * Math.max(-1, Math.min(k - 3, 9 - k, 1))
        return Math.round(value * 255).toString(16).padStart(2, '0')
    }
    return `#${channel(0)}${channel(8)}${channel(4)}`
}

export function randomCustomCube(random: () => number = Math.random): CustomCube {
    const one = <T>(list: readonly T[]): T => list[Math.floor(random() * list.length)] as T
    const some = <T>(list: readonly T[], odds: number): T | null => (random() < odds ? one(list) : null)
    return { color: one(CUSTOM_CUBE_COLORS), face: one(CUSTOM_CUBE_FACES), hat: some(CUSTOM_CUBE_HATS, 0.6), clothes: some(CUSTOM_CUBE_CLOTHES, 0.8), held: some(CUSTOM_CUBE_HELD, 0.6), texture: some(CUSTOM_CUBE_TEXTURES, 0.25) }
}

// A texture came with the second way of writing a cube. One without is still written the first way, which older apps read.
const PLAIN = '1'
const TEXTURED = '2'
const NONE = '-'

// Pure black hides the shade and pure white the light, so neither is ever drawn.
const DARKEST = 0x2c
const LIGHTEST = 0xf2

export function drawableCubeColor(color: string): string {
    const channels = [1, 3, 5].map(at => Number.parseInt(color.slice(at, at + 2), 16))
    const lift = Math.max(0, DARKEST - Math.max(...channels))
    return `#${channels.map(channel => Math.min(LIGHTEST, channel + lift).toString(16).padStart(2, '0')).join('')}`
}

export function customCubeCode({ color, face, hat, clothes, held, texture }: CustomCube): string {
    return [texture ? TEXTURED : PLAIN, face, hat ?? NONE, clothes ?? NONE, held ?? NONE, ...(texture ? [texture] : []), drawableCubeColor(color.toLowerCase()).slice(1)].join('.')
}

// Null for a code of a later version or with a part this app does not know: the picture the hub keeps is shown then.
export function customCubeOf(code: string | null | undefined): CustomCube | null {
    const [version, face, hat, clothes, held, ...rest] = (code ?? '').split('.')
    const [texture, color] = version === TEXTURED && rest.length === 2 ? rest : version === PLAIN && rest.length === 1 ? [NONE, rest[0]] : []
    const orNone = (part: string | undefined) => (part === NONE ? null : part)
    const parsed = customCubeSchema.safeParse({ face, hat: orNone(hat), clothes: orNone(clothes), held: orNone(held), texture: orNone(texture), color: `#${color}` })
    return parsed.success ? parsed.data : null
}

// `from`: only what is right of `x` and below `y`, in the parts' square, is drawn.
export type CubeLayer = { part: CubePart; tint?: string; from?: { x?: number; y?: number } }

type TintedPart<Part = CubePart> = Part extends `${infer Name}-tint` ? Name : never
const tinted = (part: TintedPart, tint: string, from?: CubeLayer['from']): CubeLayer[] => [{ part: `${part}-tint`, tint, ...(from && { from }) }, { part: `${part}-over`, ...(from && { from }) }]

type Sleeved = keyof typeof CUBE_CUFFS
const isSleeved = (clothes: CustomCube['clothes']): clothes is Sleeved => clothes !== null && Object.hasOwn(CUBE_CUFFS, clothes)

// Under a sleeve, a raised arm starts right of the shoulder, with room for a thumb; the fist is in front of the cuff.
const RAISED_ARM = { x: 440, y: 372 }
const FIST = { x: 505 }

// From back to front. A hand is drawn with the thing it holds (`grip-*`); `item-*` is that thing without the hand, `hold-*`
// what the pickers show. An arm goes into its sleeve: it is behind the outfit, and an outfit has its right sleeve up
// (`raise-*`) while the cube holds something.
export function customCubeLayers({ color, face, hat, clothes, held, texture }: CustomCube): CubeLayer[] {
    const outfit = isSleeved(clothes) ? clothes : null
    const cuff = outfit ? { y: CUBE_CUFFS[outfit] } : undefined
    const arms = held ? [...tinted('arms-left', color, cuff), ...tinted(`grip-${held}`, color, outfit ? RAISED_ARM : undefined)] : tinted('arms-rest', color, cuff)
    return [
        ...tinted('legs', color),
        ...tinted(texture ? `body-${texture}` : 'body', color),
        { part: `face-${face}` },
        ...(outfit ? arms : []),
        ...(clothes ? [{ part: outfit && held ? (`raise-${outfit}` as const) : (`wear-${clothes}` as const) }] : []),
        ...(hat ? [{ part: `hat-${hat}` } as const] : []),
        ...(outfit ? (held ? [{ part: `item-${held}` } as const, ...tinted(`grip-${held}`, color, FIST)] : []) : arms),
    ]
}

// Crew HQ moves the limbs itself, with the hands free: the cube without them. The outfit is there without the sleeves (`trunk-*`), which go with the arms.
export function customCubeTorso({ color, face, hat, clothes, texture }: CustomCube): CubeLayer[] {
    return [
        ...tinted(texture ? `body-${texture}` : 'body', color),
        { part: `face-${face}` },
        ...(clothes ? [{ part: isSleeved(clothes) ? (`trunk-${clothes}` as const) : (`wear-${clothes}` as const) }] : []),
        ...(hat ? [{ part: `hat-${hat}` } as const] : []),
    ]
}

// Its left arm there, in its sleeve; the right one is that arm mirrored.
export function customCubeArm({ color, clothes }: CustomCube): CubeLayer[] {
    return isSleeved(clothes) ? [...tinted('limb-arm', color, { y: CUBE_CUFFS[clothes] }), { part: `sleeve-${clothes}` }] : tinted('limb-arm', color)
}

export type CubeFrame = { x: number; y: number; side: number }

const FRAME_MARGIN = 6

// The smallest square around a cube with its body in the middle, as our own cubes stand in their pictures: a mug on one
// side never pushes the cube to the other. It may reach outside the parts' own square.
export function customCubeFrame(cube: CustomCube): CubeFrame {
    const boxes = customCubeLayers(cube).map(({ part }) => CUBE_PART_BOXES[part])
    const [bodyLeft, , bodyWidth] = CUBE_PART_BOXES['body-tint']
    const centre = bodyLeft + bodyWidth / 2
    const reach = Math.max(...boxes.map(([x, , width]) => Math.max(centre - x, x + width - centre)))
    const top = Math.min(...boxes.map(([, y]) => y))
    const height = Math.max(...boxes.map(([, y, , h]) => y + h)) - top
    const side = Math.ceil(Math.max(2 * reach, height)) + 2 * FRAME_MARGIN
    return { x: Math.round(centre - side / 2), y: Math.round(top - (side - height) / 2), side }
}

// Where the body stands in a Crew HQ picture, in shares of the box a character fills. The picture is 1.5 boxes wide and
// tall, the box at its bottom centre, as every body art there.
const HQ_BODY = { width: 0.66, centre: 0.73, bottom: 1.27 }

// Where the parts' square lands in that picture for a box of `box` points: its corner and its scale.
export function customCubeInHq(box: number): { x: number; y: number; scale: number } {
    const [left, top, width, height] = CUBE_PART_BOXES['body-tint']
    const scale = (HQ_BODY.width * box) / width
    return { x: HQ_BODY.centre * box - (left + width / 2) * scale, y: HQ_BODY.bottom * box - (top + height) * scale, scale }
}

export type CubeLimb = 'armL' | 'armR' | 'legL' | 'legR'
export type CubeLimbBox = { left: number; top: number; width: number; height: number; pivotX: number; pivotY: number }

// The left arm and the left leg of the cube, cut out of it (`limb-arm`, `limb-leg`): their corner and size in the parts'
// square, and the shoulder or hip they turn around.
const ARM = { x: 31, y: 349, width: 110, height: 189, pivotX: 77, pivotY: 38 }
// The room a custom cube's arm is drawn in (`customCubeArm`), for the widest sleeve to fit.
const CUBE_SLEEVE_ROOM = 14
const LEG = { x: 142, y: 465, width: 118, height: 192, pivotX: 60, pivotY: 45 }
const RIGHT_ARM = { x: 370, y: 343 }
const RIGHT_LEG_X = 263

// Where the limbs hang in Crew HQ, in shares of the character's box: the arms as in the cube's own picture, the right one
// that arm mirrored behind the body; the legs a little lower, for their feet to reach the floor.
function cubeLimbs(room: number): Readonly<Record<CubeLimb, CubeLimbBox>> {
    const body = customCubeInHq(1)
    const arm = { ...ARM, width: ARM.width + 2 * room, height: ARM.height + 2 * room, pivotX: ARM.pivotX + room, pivotY: ARM.pivotY + room }
    const boxed = (limb: typeof ARM, x: number, top: number, mirrored = false): CubeLimbBox => ({
        left: body.x - 0.25 + x * body.scale,
        top,
        width: limb.width * body.scale,
        height: limb.height * body.scale,
        pivotX: mirrored ? 1 - limb.pivotX / limb.width : limb.pivotX / limb.width,
        pivotY: limb.pivotY / limb.height,
    })
    const armTop = (y: number) => body.y - 0.5 + (y - room) * body.scale
    const legTop = 1 - LEG.height * body.scale
    return { armL: boxed(arm, ARM.x - room, armTop(ARM.y)), armR: boxed(arm, RIGHT_ARM.x - room, armTop(RIGHT_ARM.y), true), legL: boxed(LEG, LEG.x, legTop), legR: boxed(LEG, RIGHT_LEG_X, legTop) }
}
const CUBE_LIMBS = cubeLimbs(0)
const CUSTOM_CUBE_LIMBS = cubeLimbs(CUBE_SLEEVE_ROOM)

// Where the parts' square lands in the picture of a custom cube's arm, drawn at `scale`.
export const cubeArmRoom = (scale: number) => ({ x: (CUBE_SLEEVE_ROOM - ARM.x) * scale, y: (CUBE_SLEEVE_ROOM - ARM.y) * scale, width: (ARM.width + 2 * CUBE_SLEEVE_ROOM) * scale, height: (ARM.height + 2 * CUBE_SLEEVE_ROOM) * scale })

// The sides of a body in that box, in % from the left and from the right.
// `b`: the bottom of a body drawn from the cube's own picture, whose arms and legs are painted on it.
// `custom`: a cube the customer made, whose arm pictures have room for a sleeve.
export type CubeSides = { l: number; r: number; b?: number; custom?: true }
export const CUSTOM_CUBE_SIDES: CubeSides = { l: 100 * (HQ_BODY.centre - 0.25 - HQ_BODY.width / 2), r: 100 * (1.25 - HQ_BODY.centre - HQ_BODY.width / 2), custom: true }

// How far outside its body a cube's right hand holds things, in % of the box.
export const CUBE_HAND_REACH = 8

// How far down such a body is moved for every cube to show the same length of leg, in % of the box.
export const cubeBodyDrop = ({ b }: Pick<CubeSides, 'b'>): number => (b === undefined ? 0 : 100 * (HQ_BODY.bottom - 0.5) - b)

// A cube drawn from its own picture has a shoulder painted on it, this far inside its left side: the arm covers it.
const PAINTED_SHOULDER = 0.032

// Where a limb hangs on a cube with these sides: the arms from its shoulders, the legs from its middle.
export function cubeLimbBox(limb: CubeLimb, sides: CubeSides): CubeLimbBox {
    const { l, r, b } = sides
    const left = (l - CUSTOM_CUBE_SIDES.l) / 100
    const right = (CUSTOM_CUBE_SIDES.r - r) / 100
    const box = (sides.custom ? CUSTOM_CUBE_LIMBS : CUBE_LIMBS)[limb]
    const top = box.top + (limb === 'armL' || limb === 'armR' ? cubeBodyDrop(sides) / 100 : 0)
    return { ...box, top, left: box.left + (limb === 'armL' ? left + (b !== undefined ? PAINTED_SHOULDER : 0) : limb === 'armR' ? right : (left + right) / 2) }
}

// The codes a workspace keeps, by the id of the picture each one made.
export type CustomCubeCodes = Readonly<Record<string, string>>

// The picture worn decides: a photo or a library picture put on later ends the custom cube by itself.
export function customCubeCodeWorn(look: Partial<Pick<CoworkerLook, 'image'>> | null | undefined, codes: CustomCubeCodes): string | null {
    const id = look?.image?.id
    return (id && Object.hasOwn(codes, id) && codes[id]) || null
}

export const CUSTOM_CUBE_CODE_MAX = 80
export const CUSTOM_CUBE_READ_MAX = 300
export const readCustomCubesSchema = z.object({ imageIds: z.array(z.string().min(1).max(64)).max(CUSTOM_CUBE_READ_MAX) })
export const customCubeCodesSchema = z.object({ cubes: z.record(z.string(), z.string()) })
export const saveCustomCubeSchema = z.object({ code: z.string().max(CUSTOM_CUBE_CODE_MAX) })
export const savedCustomCubeSchema = z.object({ code: z.string(), image: z.object({ id: z.string(), url: z.string() }) })
export type SavedCustomCube = z.infer<typeof savedCustomCubeSchema>
