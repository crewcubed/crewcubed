import { CUBE_NAMES, HOME_CUBE_NAMES } from '@rerun/contracts'
import { hashedBuddyLook } from '@rerun/ui/iso-grid/buddy-look'
import { describe, expect, it } from 'vitest'
import { hqFaceOf, hqFacesFrom, hqInputFrom, hqLimbArt } from '../src/renderer/src/crew-blocks/hq/adapt'
import bodies from '../src/renderer/src/crew-blocks/hq/cube-bodies.json'
import { clockNow, hourOverride } from '../src/renderer/src/crew-blocks/hq/clock'
import { CHIEF_ID, type Snapshot, type SnapshotAgent } from '../src/shared/crew-blocks/types'

const agent = (id: string, extra: Partial<SnapshotAgent> = {}): SnapshotAgent => ({ id, name: id, boxId: 'b', createdOrder: 0, status: 'idle', disabled: false, pictureUrl: null, pictureTile: null, pictureKind: 'buddy', cube: null, templateId: null, look: null, ...extra })
const snap = (extra: Partial<Snapshot> = {}): Snapshot => ({ workspaceId: '7', workspaceName: 'Acme', boxes: [{ id: 'b', name: 'Sales', createdAt: '1' }], agents: [agent('a', { status: 'waiting', createdOrder: 3 })], chief: { agentId: CHIEF_ID, status: 'working' }, pending: 0, fetchedAt: '', note: null, ...extra })

describe('hqInputFrom', () => {
    it('reads the workspace, its Depts. and Crew Members, and the Chief of Staff', () => {
        const input = hqInputFrom(snap())
        expect(input).toMatchObject({ workspaceName: 'Acme', depts: [{ id: 'b', name: 'Sales' }], chiefOfStaff: { status: 'working' }, healthy: true, setId: 'corporate' })
        expect(input.members).toEqual([{ id: 'a', name: 'a', deptId: 'b', status: 'waiting', order: 3, picture: null, look: null }])
    })

    it('has no Chief of Staff when the seat is a coworker named Chief, or empty', () => {
        expect(hqInputFrom(snap({ chief: { agentId: 'a', status: 'idle' } })).chiefOfStaff).toBeNull()
        expect(hqInputFrom(snap({ chief: null })).chiefOfStaff).toBeNull()
    })

    it('is the lobby alone before the first read, signed out or with no workspace', () => {
        for (const empty of [null, snap({ note: 'signed-out' }), snap({ note: 'no-workspace' })]) expect(hqInputFrom(empty)).toMatchObject({ depts: [], members: [], chiefOfStaff: null, healthy: false })
    })

    it('keeps the last building but is not healthy when the hub is unreachable', () => {
        expect(hqInputFrom(snap({ note: 'unreachable' }))).toMatchObject({ healthy: false, members: [{ id: 'a' }] })
    })
})

describe('hqFaceOf', () => {
    it('clips a shipped cube to its measured body, in its measured colour', () => {
        const name = CUBE_NAMES[4]
        const cube = (bodies.cubes as Record<string, { l: number; r: number; t: number; colour: string }>)[name]
        expect(hqFaceOf(agent('a', { pictureUrl: 'data:x', pictureKind: 'cutout', cube: 4 }))).toEqual({ picture: 'data:x', kind: 'cube', body: cube, colour: cube.colour, limbs: expect.objectContaining({ armL: expect.stringContaining(`${name.toLowerCase()}/arm-l`) }) })
    })

    it("draws a Home Crew cube from its own body art, whole, with its own arms and legs", () => {
        for (const name of HOME_CUBE_NAMES) {
            const face = hqFaceOf(agent('a', { pictureUrl: 'data:x', pictureKind: 'cutout', cube: CUBE_NAMES.indexOf(name) }))
            expect(face.whole, name).toBe(true)
            expect(face.picture, name).toContain(`bodies/${name.toLowerCase()}`)
            expect(face.limbs?.legR, name).toContain(`${name.toLowerCase()}/leg-r`)
        }
        expect(hqFaceOf(agent('a', { pictureUrl: 'data:x', pictureKind: 'cutout', cube: 4 })).whole).toBeUndefined()
    })

    it('has limb art for every shipped cube and the Chief of Staff', () => {
        for (const name of [...CUBE_NAMES, 'chief']) expect(hqLimbArt(name), name).not.toBeNull()
        expect(hqLimbArt('courier')).toBeNull()
    })

    it('takes the median body for a cube it cannot name, and the look colour', () => {
        expect(hqFaceOf(agent('a', { pictureUrl: 'data:x', pictureKind: 'cutout', look: { eyes: 'dot', mouth: 'smile', color: '#123456' } as SnapshotAgent['look'] }))).toEqual({ picture: 'data:x', kind: 'cube', body: bodies.fallback, colour: '#123456', limbs: null })
    })

    it('frames an upload and draws a plain box without a picture', () => {
        expect(hqFaceOf(agent('a', { pictureUrl: 'data:x', pictureKind: 'upload' })).kind).toBe('upload')
        expect(hqFaceOf(agent('a'))).toEqual({ picture: null, kind: 'plain', body: bodies.fallback, colour: hashedBuddyLook('a').color, limbs: null })
    })

    it("gives the Chief of Staff his own picture and body", () => {
        expect(hqFacesFrom(snap(), 'chief.png').get(CHIEF_ID)).toEqual({ picture: 'chief.png', kind: 'cube', body: bodies.chiefOfStaff, colour: bodies.chiefOfStaff.colour, limbs: hqLimbArt('chief') })
    })
})

describe('the clock', () => {
    it('takes ?hour= for captures, else the real time', () => {
        expect(hourOverride('?hour=21')).toBe(21)
        expect(hourOverride('?hour=24')).toBeNull()
        expect(hourOverride('?theme=dark')).toBeNull()
        const real = new Date(2026, 11, 14, 9, 5)
        expect(clockNow(null, real)).toBe(real)
        expect(clockNow(21, real).getHours()).toBe(21)
    })
})
