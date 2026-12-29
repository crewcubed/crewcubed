// [CREW-CUBED] A cube the customer makes (docs/crew-cubed/designs/custom-cubes.md). Added by Crew Cubed to its fork
// of Rerun (AGPL-3.0-only); not part of Rerun.
import { z } from 'zod'

import type { CoworkerLook } from './coworker-look.js'
import { CUBE_PART_BOXES, type CubePart } from './crew-cubed-cube-part-boxes.js'

// A name is never used again for another part: codes saved long ago still hold it.
export const CUSTOM_CUBE_FACES = ['happy', 'cheeky', 'wink', 'bold', 'star', 'calm', 'dreamy', 'sly', 'pixel', 'open', 'grin', 'laugh'] as const
export const CUSTOM_CUBE_HATS = ['chef', 'cap', 'cowboy'] as const
export const CUSTOM_CUBE_CLOTHES = ['suit', 'apron', 'overalls'] as const
export const CUSTOM_CUBE_HELD = ['mug', 'clipboard', 'wrench'] as const

const customCubeSchema = z.object({
    color: z.string().regex(/^#[0-9a-f]{6}$/),
    face: z.enum(CUSTOM_CUBE_FACES),
    hat: z.enum(CUSTOM_CUBE_HATS).nullable(),
    clothes: z.enum(CUSTOM_CUBE_CLOTHES).nullable(),
    held: z.enum(CUSTOM_CUBE_HELD).nullable(),
})
export type CustomCube = z.infer<typeof customCubeSchema>

const VERSION = '1'
const NONE = '-'

// Pure black hides the shade and pure white the light, so neither is ever drawn.
const DARKEST = 0x2c
const LIGHTEST = 0xf2

export function drawableCubeColor(color: string): string {
    const channels = [1, 3, 5].map(at => Number.parseInt(color.slice(at, at + 2), 16))
    const lift = Math.max(0, DARKEST - Math.max(...channels))
    return `#${channels.map(channel => Math.min(LIGHTEST, channel + lift).toString(16).padStart(2, '0')).join('')}`
}

export function customCubeCode({ color, face, hat, clothes, held }: CustomCube): string {
    return [VERSION, face, hat ?? NONE, clothes ?? NONE, held ?? NONE, drawableCubeColor(color.toLowerCase()).slice(1)].join('.')
}

// Null for a code of a later version or with a part this app does not know: the picture the hub keeps is shown then.
export function customCubeOf(code: string | null | undefined): CustomCube | null {
    const [version, face, hat, clothes, held, color, ...rest] = (code ?? '').split('.')
    if (version !== VERSION || rest.length > 0) return null
    const orNone = (part: string | undefined) => (part === NONE ? null : part)
    const parsed = customCubeSchema.safeParse({ face, hat: orNone(hat), clothes: orNone(clothes), held: orNone(held), color: `#${color}` })
    return parsed.success ? parsed.data : null
}

export type CubeLayer = { part: CubePart; tint?: string }

const tinted = (part: 'legs' | 'body' | 'arms-left' | 'arms-rest' | `grip-${(typeof CUSTOM_CUBE_HELD)[number]}`, tint: string): CubeLayer[] => [{ part: `${part}-tint`, tint }, { part: `${part}-over` }]

// From back to front. A hand is drawn with the thing it holds (`grip-*`); `hold-*` is the thing alone, for the pickers. Crew HQ draws the limbs itself and needs the hands free.
export function customCubeLayers({ color, face, hat, clothes, held }: CustomCube, { limbs = true }: { limbs?: boolean } = {}): CubeLayer[] {
    return [
        ...(limbs ? tinted('legs', color) : []),
        ...tinted('body', color),
        { part: `face-${face}` },
        ...(clothes ? [{ part: `wear-${clothes}` } as const] : []),
        ...(hat ? [{ part: `hat-${hat}` } as const] : []),
        ...(limbs ? (held ? [...tinted('arms-left', color), ...tinted(`grip-${held}`, color)] : tinted('arms-rest', color)) : []),
    ]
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

// The codes a workspace keeps, by the id of the picture each one made.
export type CustomCubeCodes = Readonly<Record<string, string>>

// The picture worn decides: a photo or a library picture put on later ends the custom cube by itself.
export function customCubeWorn(look: Partial<Pick<CoworkerLook, 'image'>> | null | undefined, codes: CustomCubeCodes): CustomCube | null {
    const id = look?.image?.id
    return id && Object.hasOwn(codes, id) ? customCubeOf(codes[id]) : null
}

export const CUSTOM_CUBE_CODE_MAX = 80
export const CUSTOM_CUBE_READ_MAX = 300
export const readCustomCubesSchema = z.object({ imageIds: z.array(z.string().min(1).max(64)).max(CUSTOM_CUBE_READ_MAX) })
export const customCubeCodesSchema = z.object({ cubes: z.record(z.string(), z.string()) })
export const saveCustomCubeSchema = z.object({ code: z.string().max(CUSTOM_CUBE_CODE_MAX) })
export const savedCustomCubeSchema = z.object({ code: z.string(), image: z.object({ id: z.string(), url: z.string() }) })
export type SavedCustomCube = z.infer<typeof savedCustomCubeSchema>
