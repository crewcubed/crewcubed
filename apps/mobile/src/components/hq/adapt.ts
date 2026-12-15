// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The phone's adapter (docs/crew-cubed/crew-hq.md, "What the model takes in"): the board Home already
// holds as the model's HqInput, and how each character is drawn. Pure, so it is tested without a screen.

import { HQ_CHIEF_OF_STAFF_ID, hqStatusOf, pickedCubeIndex, type Box, type HqInput, type HqStatus } from '@rerun/contracts'

import { CUBES as CUBES_BUNDLED, cubeOf } from '@/components/buddy/cubes'
import { pictureAddress } from '@/components/buddy/picture'
import type { HomeCoworker } from '@/components/home/board'

import bodies from './art/cube-bodies.json'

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
    return {
        workspaceName: board.workspaceName,
        depts: board.boxes.map(box => ({ id: box.id, name: box.name, createdAt: box.createdAt })),
        members: board.coworkers.map((coworker, order) => ({ id: coworker.id, name: coworker.name, deptId: coworker.spaceId || null, status: hqStatusOf(coworker.status, null, coworker.paused), order, picture: null, look: coworker.look ?? null })),
        chiefOfStaff: board.chiefOfStaff ? { status: board.chiefOfStaff.running ? 'working' : 'idle' } : null,
        healthy: board.healthy,
        setId: 'corporate',
    }
}

// Insets of the body box in % of a cube's picture: what is left once the picture's own arms and held
// props are clipped off (style B). `upload`: a customer's photo, shown whole in a rounded frame.
export type HqBody = { l: number; r: number; t: number }
export type HqFace = { source: number | string; kind: 'cube' | 'upload'; body: HqBody; colour: string }

const CUBE_BODIES = bodies.cubes as Record<string, HqBody & { colour: string }>
const FALLBACK_COLOUR = '#64748b'
const CHIEF_PICTURE: number = require('../../../assets/images/chief.png')

// A cube the hub serves as its picture (`/coworker-images/cube-<name>.png`) is drawn from the cube the app
// bundles; any other picture is an upload. Without one, the cube picked in its look or hashed from its id.
export function hqFaceOf(coworker: Pick<HomeCoworker, 'id' | 'look'>, apiUrl: string): HqFace {
    const look = coworker.look ?? null
    const picture = pictureAddress(look?.image?.url, apiUrl)
    const served = picture?.match(/\/coworker-images\/cube-([a-z]+)\.png$/)?.[1]
    const servedCube = served ? CUBES_BUNDLED.find(cube => cube.name.toLowerCase() === served) : undefined
    const cube = servedCube ?? cubeOf(coworker.id, look)
    const shape = CUBE_BODIES[cube.name] ?? { ...bodies.fallback, colour: FALLBACK_COLOUR }
    if (picture && !served && pickedCubeIndex(look) === null) return { source: picture, kind: 'upload', body: bodies.fallback, colour: look?.color && /^#[0-9a-f]{6}$/i.test(look.color) ? look.color : shape.colour }
    return { source: cube.image, kind: 'cube', body: shape, colour: shape.colour }
}

export function hqFacesFrom(board: HqBoard, apiUrl: string): Map<string, HqFace> {
    const faces = new Map<string, HqFace>()
    if (board.chiefOfStaff) faces.set(HQ_CHIEF_OF_STAFF_ID, { source: CHIEF_PICTURE, kind: 'cube', body: bodies.chiefOfStaff, colour: bodies.chiefOfStaff.colour })
    for (const coworker of board.coworkers) faces.set(coworker.id, hqFaceOf(coworker, apiUrl))
    return faces
}

export function hqStatusesFrom(input: HqInput, chiefId: string | null): Map<string, HqStatus> {
    const statuses = new Map<string, HqStatus>(input.members.map(member => [member.id, member.status]))
    if (chiefId === HQ_CHIEF_OF_STAFF_ID && input.chiefOfStaff) statuses.set(HQ_CHIEF_OF_STAFF_ID, input.chiefOfStaff.status)
    return statuses
}
