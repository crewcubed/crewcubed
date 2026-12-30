// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The desktop's adapter (docs/crew-cubed/crew-hq.md, "What the model takes in"): a Snapshot as the
// model's HqInput, and how each character is drawn. Pure, so it is tested in Node.

import { CUBE_NAMES, CUSTOM_CUBE_SIDES, customCubeOf, customCubeTop, hqSetIdFor, LEAD_NAMES, leadOf, type HqInput } from '@rerun/contracts'
import { hashedBuddyLook } from '@rerun/ui/iso-grid/buddy-look'
import { CHIEF_ID, type Snapshot, type SnapshotAgent } from '../../../../shared/crew-blocks/types'
import type { HqCubeArt } from '../../crew-cube/art'
import bodies from './cube-bodies.json'
import type { LibraryCube } from './libraryCubes'

// Before the first read, signed out or with no workspace, the model gets this: the lobby alone.
const EMPTY: Omit<HqInput, 'healthy'> = { workspaceName: null, depts: [], members: [], chiefOfStaff: null, setId: 'corporate' }

export function hqInputFrom(snapshot: Snapshot | null): HqInput {
    if (!snapshot || snapshot.note === 'signed-out' || snapshot.note === 'no-workspace') return { ...EMPTY, healthy: false }
    const members = snapshot.agents.map((agent) => ({ id: agent.id, name: agent.name, deptId: agent.boxId, status: agent.status, order: agent.createdOrder, picture: agent.pictureUrl, look: agent.look, description: agent.description }))
    return {
        workspaceName: snapshot.workspaceName,
        depts: snapshot.boxes,
        members,
        chiefOfStaff: snapshot.chief?.agentId === CHIEF_ID ? { status: snapshot.chief.status } : null,
        healthy: snapshot.note === null,
        // [CREW-CUBED] Home Base: the mansion where Butler leads.
        setId: hqSetIdFor(members),
    }
}

// Insets of the body box in % of the picture: what is left once the picture's own arms and held props
// are clipped off (style B). `upload`: a customer's photo, shown whole in a rounded frame. `plain`: no
// picture at all, a box in the cube's colour.
type HqBody = { l: number; r: number; t: number }
// Each shipped cube's own arm and leg pictures (art/limbs/<name>/), drawn in place of the plain shapes.
// Null for uploads, plain boxes and library pictures the app has no limbs for.
type HqLimbArt = { armL: string; armR: string; legL: string; legR: string }
// `whole`: the picture is the cube's body art (art/bodies/<name>.webp: body and headwear, no arms, legs or
// props, 1.5 boxes wide and tall with the box at its bottom centre), drawn unclipped.
// `asDrawn`: a library picture the app does not know (yet), shown with the arms and legs it was drawn with.
// `loading`: it wears a picture that has not come yet; nothing is drawn until it does.
export type HqFace = { picture: string | null; kind: 'cube' | 'upload' | 'plain'; body: HqBody; colour: string; limbs: HqLimbArt | null; whole?: true; asDrawn?: true; loading?: true }

const LIMB_FILES = import.meta.glob<string>('./art/limbs/*/*.webp', { eager: true, query: '?url', import: 'default' })

export function hqLimbArt(name: string): HqLimbArt | null {
    const file = (part: string) => LIMB_FILES[`./art/limbs/${name.toLowerCase()}/${part}.webp`]
    const [armL, armR, legL, legR] = ['arm-l', 'arm-r', 'leg-l', 'leg-r'].map(file)
    return armL && armR && legL && legR ? { armL, armR, legL, legR } : null
}

const BODY_FILES = import.meta.glob<string>('./art/bodies/*.webp', { eager: true, query: '?url', import: 'default' })
const bodyArt = (name: string): string | undefined => BODY_FILES[`./art/bodies/${name.toLowerCase()}.webp`]

const CUBES = bodies.cubes as Record<string, HqBody & { colour: string }>

function lookColour(agent: Pick<SnapshotAgent, 'id' | 'look'>): string {
    const colour = agent.look?.color
    return colour && /^#[0-9a-f]{6}$/i.test(colour) ? colour : hashedBuddyLook(agent.id).color
}

// Its own art, or its picture clipped where the app has none.
function cubeFace(name: string, picture: string | null): HqFace {
    const cube = CUBES[name]
    const whole = bodyArt(name)
    const drawn = { kind: 'cube', body: cube ?? bodies.fallback, colour: cube?.colour ?? '#64748b', limbs: hqLimbArt(name) } as const
    return whole ? { ...drawn, picture: whole, whole: true } : { ...drawn, picture }
}

// A character is 50 px tall, so it draws the 128 px tile, not the card's 256 px picture: a quarter of
// the decoded memory per Crew Member.
export function hqFaceOf(agent: Pick<SnapshotAgent, 'id' | 'look' | 'pictureUrl' | 'pictureTile' | 'pictureKind' | 'cube'>): HqFace {
    const picture = agent.pictureTile ?? agent.pictureUrl
    if (!picture || agent.pictureKind === 'buddy') return { picture: null, kind: 'plain', body: bodies.fallback, colour: lookColour(agent), limbs: null, ...(agent.look?.image && { loading: true as const }) }
    if (agent.pictureKind === 'upload') return { picture, kind: 'upload', body: bodies.fallback, colour: lookColour(agent), limbs: null }
    const name = agent.cube === null ? undefined : CUBE_NAMES[agent.cube]
    return name ? cubeFace(name, picture) : { picture, kind: 'cube', body: bodies.fallback, colour: lookColour(agent), limbs: null, asDrawn: true }
}

// The colour alone until its pictures are drawn, a few frames later: never the flat photo frame of an upload.
function customFaceOf(code: string, art: HqCubeArt | undefined): HqFace | null {
    const cube = customCubeOf(code)
    if (!cube) return null
    if (!art) return { picture: null, kind: 'plain', body: bodies.fallback, colour: cube.color, limbs: null }
    const { body, ...limbs } = art
    return { picture: body, kind: 'cube', body: { ...CUSTOM_CUBE_SIDES, t: customCubeTop(cube) }, colour: cube.color, limbs, whole: true }
}

// `libraryCubes`: the cube a Crew Member's library picture is a copy of (libraryCubes.ts).
export function hqFacesFrom(snapshot: Snapshot | null, libraryCubes: ReadonlyMap<string, LibraryCube> = new Map(), customCubes: ReadonlyMap<string, HqCubeArt> = new Map()): Map<string, HqFace> {
    const faces = new Map<string, HqFace>()
    if (!snapshot) return faces
    const chief = cubeFace('Chief', null)
    if (snapshot.chief?.agentId === CHIEF_ID) faces.set(CHIEF_ID, chief)
    const lead = leadOf(snapshot.agents)
    const leadFace = lead && cubeFace(LEAD_NAMES[lead.kind], null)
    for (const agent of snapshot.agents) {
        const custom = agent.customCube ? customFaceOf(agent.customCube, customCubes.get(agent.customCube)) : null
        if (custom) {
            faces.set(agent.id, custom)
            continue
        }
        const copied = agent.cube === null ? libraryCubes.get(agent.id) : undefined
        // Chief's library picture is the copy that matches its cube least well (libraryCubes.ts), and a miss
        // drew his own body on plain limbs of another colour (Jason, 2026-12-17: "green arms and legs again").
        // The lead in a library picture no cube claims, or not loaded yet, is drawn as Chief or Butler
        // (Jason, 2026-12-29: Butler had green arms and legs at the first opening).
        const waits = agent.pictureKind === 'cutout' || (agent.pictureKind === 'buddy' && !agent.look?.upload)
        const leadUnmatched = leadFace && agent.id === lead.id && agent.cube === null && copied === undefined && waits
        faces.set(agent.id, copied === 'chief' ? chief : leadUnmatched ? leadFace : hqFaceOf({ ...agent, cube: copied ?? agent.cube }))
    }
    return faces
}
