// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The desktop's adapter (docs/crew-cubed/crew-hq.md, "What the model takes in"): a Snapshot as the
// model's HqInput, and how each character is drawn. Pure, so it is tested in Node.

import { CUBE_NAMES, customCubeOf, hqSetIdFor, type HqInput } from '@rerun/contracts'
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
export type HqBody = { l: number; r: number; t: number }
// Each shipped cube's own arm and leg pictures (art/limbs/<name>/), drawn in place of the plain shapes.
// Null for uploads, plain boxes and library pictures the app has no limbs for.
export type HqLimbArt = { armL: string; armR: string; legL: string; legR: string }
// `custom`: a cube a customer made, whose limbs hang where its own body has its joints (CUSTOM_CUBE_LIMBS).
// `whole`: the picture is the cube's body art (art/bodies/<name>.webp: body and headwear, no arms, legs or
// props, 1.5 boxes wide and tall with the box at its bottom centre), drawn unclipped.
export type HqFace = { picture: string | null; kind: 'cube' | 'upload' | 'plain'; body: HqBody; colour: string; limbs: HqLimbArt | null; whole?: true; custom?: true }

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

// A character is 50 px tall, so it draws the 128 px tile, not the card's 256 px picture: a quarter of
// the decoded memory per Crew Member.
export function hqFaceOf(agent: Pick<SnapshotAgent, 'id' | 'look' | 'pictureUrl' | 'pictureTile' | 'pictureKind' | 'cube'>): HqFace {
    const picture = agent.pictureTile ?? agent.pictureUrl
    if (!picture || agent.pictureKind === 'buddy') return { picture: null, kind: 'plain', body: bodies.fallback, colour: lookColour(agent), limbs: null }
    if (agent.pictureKind === 'upload') return { picture, kind: 'upload', body: bodies.fallback, colour: lookColour(agent), limbs: null }
    const name = agent.cube === null ? undefined : CUBE_NAMES[agent.cube]
    const cube = name ? CUBES[name] : undefined
    const whole = cube && name ? bodyArt(name) : undefined
    if (cube && name && whole) return { picture: whole, kind: 'cube', body: cube, colour: cube.colour, limbs: hqLimbArt(name), whole: true }
    return { picture, kind: 'cube', body: cube ?? bodies.fallback, colour: cube?.colour ?? lookColour(agent), limbs: cube && name ? hqLimbArt(name) : null }
}

// How far in from the right the right hand holds things, in % like the insets above.
const CUSTOM_HAND_INSET = 11

// The colour alone until its pictures are drawn, a few frames later: never the flat photo frame of an upload.
function customFaceOf(code: string, art: HqCubeArt | undefined): HqFace | null {
    const cube = customCubeOf(code)
    if (!cube) return null
    if (!art) return { picture: null, kind: 'plain', body: bodies.fallback, colour: cube.color, limbs: null }
    const { body, ...limbs } = art
    return { picture: body, kind: 'cube', body: { ...bodies.fallback, r: CUSTOM_HAND_INSET }, colour: cube.color, limbs, whole: true, custom: true }
}

// `libraryCubes`: the cube a Crew Member's library picture is a copy of (libraryCubes.ts).
export function hqFacesFrom(snapshot: Snapshot | null, chiefPicture: string, libraryCubes: ReadonlyMap<string, LibraryCube> = new Map(), customCubes: ReadonlyMap<string, HqCubeArt> = new Map()): Map<string, HqFace> {
    const faces = new Map<string, HqFace>()
    if (!snapshot) return faces
    const chief: HqFace = { picture: chiefPicture, kind: 'cube', body: bodies.chiefOfStaff, colour: bodies.chiefOfStaff.colour, limbs: hqLimbArt('chief') }
    if (snapshot.chief?.agentId === CHIEF_ID) faces.set(CHIEF_ID, chief)
    for (const agent of snapshot.agents) {
        const custom = agent.customCube ? customFaceOf(agent.customCube, customCubes.get(agent.customCube)) : null
        if (custom) {
            faces.set(agent.id, custom)
            continue
        }
        const copied = agent.cube === null ? libraryCubes.get(agent.id) : undefined
        // Chief's library picture is the copy that matches its cube least well (libraryCubes.ts), and a miss
        // drew his own body on plain limbs of another colour (Jason, 2026-12-17: "green arms and legs again").
        // Whoever sits in Chief's Office in a library picture no cube claims is drawn as Chief.
        const chiefUnmatched = agent.id === snapshot.chief?.agentId && agent.cube === null && copied === undefined && agent.pictureKind === 'cutout'
        faces.set(agent.id, copied === 'chief' || chiefUnmatched ? chief : hqFaceOf({ ...agent, cube: copied ?? agent.cube }))
    }
    return faces
}
