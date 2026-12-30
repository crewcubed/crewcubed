// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The phone's adapter (docs/crew-cubed/crew-hq.md, "What the model takes in"): the board Home already
// holds as the model's HqInput, and how each character is drawn. Pure, so it is tested without a screen.

import { customCubeCodeWorn, customCubeOf, HQ_CHIEF_OF_STAFF_ID, hqSetIdFor, hqStatusOf, pickedCubeIndex, pickHidesPicture, type Box, type CustomCube, type CustomCubeCodes, type HqInput, type HqStatus } from '@rerun/contracts'

import { CUBES as CUBES_BUNDLED, cubeOf } from '@/components/buddy/cubes'
import { pictureAddress } from '@/components/buddy/picture'
import type { HomeCoworker } from '@/components/home/board'

import bodies from './art/cube-bodies.json'
import { HQ_BODY_ART } from './art/bodies'
import { HQ_LIMB_ART, type HqLimbArt } from './art/limbs'

export type HqBoard = {
    workspaceName: string | null
    coworkers: readonly HomeCoworker[]
    boxes: readonly Box[]
    // Null where the workspace has no Chief of Staff; `running`: his last run is still going.
    chiefOfStaff: { running: boolean } | null
    // The board is ready and fresh, and the machine is not away.
    healthy: boolean
}

export function hqInputFrom(board: HqBoard): HqInput {
    const members = board.coworkers.map((coworker, order) => ({ id: coworker.id, name: coworker.name, deptId: coworker.spaceId || null, status: hqStatusOf(coworker.status, null, coworker.paused), order, picture: null, look: coworker.look ?? null, description: coworker.description ?? null }))
    return {
        workspaceName: board.workspaceName,
        depts: board.boxes.map(box => ({ id: box.id, name: box.name, createdAt: box.createdAt })),
        members,
        chiefOfStaff: board.chiefOfStaff ? { status: board.chiefOfStaff.running ? 'working' : 'idle' } : null,
        healthy: board.healthy,
        // [CREW-CUBED] Home Base: the mansion where Butler leads.
        setId: hqSetIdFor(members),
    }
}

// Insets of the body box in % of a cube's picture: what is left once the picture's own arms and held
// props are clipped off (style B). `upload`: a customer's photo, shown whole in a rounded frame.
export type HqBody = { l: number; r: number; t: number }
// `limbs`: the cube's own arm and leg pictures; null where the app has none (uploads, unbundled cubes).
// `custom`: a cube the customer made, drawn from its parts instead of the source.
// `whole`: the source is the cube's body art (the desktop's art/bodies), drawn unclipped.
export type HqFace = { source: number | string; kind: 'cube' | 'upload'; body: HqBody; colour: string; limbs: HqLimbArt | null; whole?: true; custom?: CustomCube }

const CUBE_BODIES = bodies.cubes as Record<string, HqBody & { colour: string }>
const FALLBACK_COLOUR = '#64748b'
const CHIEF_PICTURE: number = require('../../../assets/images/chief.png')

// Like the desktop (HQ/adapt.ts): only a picture uploaded for this Crew Member (its `upload` is the
// `image` it wears) is a photo in a frame. Every library picture is a cube, clipped to its body. A cube
// the app bundles (named in the picture's address, or picked in its look) is drawn from the bundle;
// any other library picture is drawn as it came, with the fallback body box.
const CHIEF_FACE: HqFace = { source: CHIEF_PICTURE, kind: 'cube', body: bodies.chiefOfStaff, colour: bodies.chiefOfStaff.colour, limbs: HQ_LIMB_ART.chief ?? null }

// How far in from the right a custom cube's hand holds things, in % like the insets above.
const CUSTOM_HAND_INSET = 11

// `names`: the library's picture names by id; a library picture named after a cube (or Chief, the 41st) is that cube.
export function hqFaceOf(coworker: Pick<HomeCoworker, 'id' | 'look'>, apiUrl: string, names: Record<string, string> = {}, codes: CustomCubeCodes = {}): HqFace {
    const look = coworker.look ?? null
    const picture = pickHidesPicture(look) ? undefined : pictureAddress(look?.image?.url, apiUrl)
    const custom = picture ? customCubeOf(customCubeCodeWorn(look, codes)) : null
    if (custom && picture) return { source: picture, kind: 'cube', body: { ...bodies.fallback, r: CUSTOM_HAND_INSET }, colour: custom.color, limbs: null, whole: true, custom }
    const named = picture?.toLowerCase().match(/(?:^|\/)(?:cube-)?([a-z]+)(?:@\dx)?\.(?:png|webp|jpe?g)(?:[?#].*)?$/)?.[1]
    const servedCube = named ? CUBES_BUNDLED.find(cube => cube.name.toLowerCase() === named) : undefined
    const libraryName = picture && look?.image?.id ? names[look.image.id]?.trim().toLowerCase() : undefined
    const namedCube = libraryName ? CUBES_BUNDLED.find(cube => cube.name.toLowerCase() === libraryName) : undefined
    const picked = pickedCubeIndex(look) === null ? undefined : cubeOf(coworker.id, look)
    const uploaded = !!picture && !!look?.upload?.id && look.upload.id === look.image?.id
    const colourOf = (fallback: string) => (look?.color && /^#[0-9a-f]{6}$/i.test(look.color) ? look.color : fallback)
    if (uploaded) return { source: picture, kind: 'upload', body: bodies.fallback, colour: colourOf(FALLBACK_COLOUR), limbs: null }
    if (libraryName?.includes('chief')) return CHIEF_FACE
    const bundled = servedCube ?? namedCube ?? picked ?? (picture ? undefined : cubeOf(coworker.id, look))
    if (bundled) {
        const shape = CUBE_BODIES[bundled.name] ?? { ...bodies.fallback, colour: FALLBACK_COLOUR }
        const limbs = CUBE_BODIES[bundled.name] ? (HQ_LIMB_ART[bundled.name.toLowerCase()] ?? null) : null
        const whole = HQ_BODY_ART[bundled.name.toLowerCase()]
        if (whole !== undefined) return { source: whole, kind: 'cube', body: shape, colour: shape.colour, limbs, whole: true }
        return { source: bundled.image, kind: 'cube', body: shape, colour: shape.colour, limbs }
    }
    return { source: picture as string, kind: 'cube', body: bodies.fallback, colour: colourOf(FALLBACK_COLOUR), limbs: null }
}

export function hqFacesFrom(board: HqBoard, apiUrl: string, names: Record<string, string> = {}, codes: CustomCubeCodes = {}): Map<string, HqFace> {
    const faces = new Map<string, HqFace>()
    if (board.chiefOfStaff) faces.set(HQ_CHIEF_OF_STAFF_ID, CHIEF_FACE)
    for (const coworker of board.coworkers) faces.set(coworker.id, hqFaceOf(coworker, apiUrl, names, codes))
    return faces
}

export function hqStatusesFrom(input: HqInput, chiefId: string | null): Map<string, HqStatus> {
    const statuses = new Map<string, HqStatus>(input.members.map(member => [member.id, member.status]))
    if (chiefId === HQ_CHIEF_OF_STAFF_ID && input.chiefOfStaff) statuses.set(HQ_CHIEF_OF_STAFF_ID, input.chiefOfStaff.status)
    return statuses
}
