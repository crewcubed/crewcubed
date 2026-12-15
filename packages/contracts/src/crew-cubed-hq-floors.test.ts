import { describe, expect, it } from 'vitest'

import { HQ_DEPTS_PER_FLOOR, hqFloors, hqListGroups, hqNeedYou, type HqPlane } from './crew-cubed-hq-floors.js'
import { HQ_CHIEF_OF_STAFF_ID, type HqDept, type HqInput, type HqMember, type HqStatus } from './crew-cubed-hq-input.js'
import { HQ_CORPORATE_MAP } from './crew-cubed-hq-set.js'

const dept = (i: number, name = `Dept ${i}`): HqDept => ({ id: `d${i}`, name, createdAt: `2026-01-01T00:00:${String(i).padStart(2, '0')}Z` })
const member = (i: number, deptId: string | null, status: HqStatus = 'idle', name = `M ${i}`): HqMember => ({ id: `m${i}`, name, deptId, status, order: i, picture: null, look: null })

function input(depts: HqDept[], members: HqMember[], chiefOfStaff = false): HqInput {
    return { workspaceName: 'Acme', depts, members, chiefOfStaff: chiefOfStaff ? { status: 'idle' } : null, healthy: true, setId: 'corporate' }
}

function crew(deptCount: number, memberCount: number): HqInput {
    const depts = Array.from({ length: deptCount }, (_, i) => dept(i))
    return input(depts, Array.from({ length: memberCount }, (_, i) => member(i, depts[i % deptCount].id)), true)
}

const drawnIds = (plane: HqPlane) => plane.floors.flatMap((floor) => floor.rooms.flatMap((room) => room.desks.map((desk) => desk.memberId).filter((id): id is string => id !== null)))
const kinds = (plane: HqPlane) => plane.floors.map((floor) => floor.kind)

describe('hqFloors', () => {
    it('is the lobby alone with no Dept. and no Chief', () => {
        const plane = hqFloors(input([], []))
        expect(kinds(plane)).toEqual(['lobby'])
        expect(plane.chief).toBeNull()
        expect(plane.height).toBe(HQ_CORPORATE_MAP.roofHeight + HQ_CORPORATE_MAP.storeyHeight)
    })

    it("is Chief's Office and the lobby with no Dept. and the Chief of Staff", () => {
        const plane = hqFloors(input([], [], true))
        expect(kinds(plane)).toEqual(['chiefs-office', 'lobby'])
        expect(plane.floors[0].height).toBe(2 * HQ_CORPORATE_MAP.storeyHeight)
        expect(drawnIds(plane)).toEqual([HQ_CHIEF_OF_STAFF_ID])
        expect(plane.floors[0].rooms.map((room) => room.kind)).toEqual(['chiefs-desk', 'conference', 'golf', 'hoop', 'punching-bag', 'gym', 'tv', 'balcony'])
    })

    it('seats one Crew Member', () => {
        const plane = hqFloors(input([dept(0)], [member(0, 'd0')]))
        expect(kinds(plane)).toEqual(['depts', 'lobby'])
        const room = plane.floors[0].rooms[0]
        expect(room.desks).toHaveLength(2 * HQ_CORPORATE_MAP.minDeskColumns)
        expect(room.desks[0].memberId).toBe('m0')
        expect(plane.floors[0].rooms.at(-1)?.kind).toBe('breakroom')
    })

    it('draws an empty Dept. as a room with empty desks', () => {
        const room = hqFloors(input([dept(0)], [])).floors[0].rooms[0]
        expect(room.kind).toBe('dept')
        expect(room.deptId).toBe('d0')
        expect(room.desks.every((desk) => desk.memberId === null)).toBe(true)
    })

    it.each([200, 500])('draws %i Crew Members once each, every floor the same width', (count) => {
        const plane = hqFloors(crew(12, count))
        expect(new Set(drawnIds(plane)).size).toBe(count + 1)
        for (const floor of plane.floors) {
            const last = floor.rooms.at(-1)
            expect(last ? last.x + last.width : 0).toBeLessThanOrEqual(plane.width)
        }
        expect(plane.width).toBeGreaterThan(0)
    })

    it('puts 30 Depts. four to a floor, oldest lowest', () => {
        const plane = hqFloors(crew(30, 60))
        const deptFloors = plane.floors.filter((floor) => floor.kind === 'depts')
        expect(deptFloors).toHaveLength(Math.ceil(30 / HQ_DEPTS_PER_FLOOR))
        const lowest = deptFloors.at(-1)?.rooms.filter((room) => room.kind === 'dept').map((room) => room.deptId)
        expect(lowest).toEqual(['d0', 'd1', 'd2', 'd3'])
        for (const floor of deptFloors) expect(floor.rooms.filter((room) => room.kind === 'breakroom')).toHaveLength(1)
        expect(plane.floors.map((floor) => floor.elevatorStop.index)).toEqual(plane.floors.map((_, i) => plane.floors.length - 1 - i))
    })

    it("puts the rest of Chief's Dept. in the Executive Suite under his office", () => {
        const depts = [dept(0, 'Crew HQ'), dept(1, 'Sales')]
        const plane = hqFloors(input(depts, [member(0, 'd0'), member(1, 'd1'), member(2, 'd0')], true))
        expect(kinds(plane)).toEqual(['chiefs-office', 'executive', 'depts', 'lobby'])
        expect(plane.chiefDeptId).toBe('d0')
        expect(plane.floors[1].rooms[0].desks.filter((desk) => desk.memberId).map((desk) => desk.memberId)).toEqual(['m0', 'm2'])
    })

    it('draws Chief, a Crew Member, in his office only', () => {
        const depts = [dept(0, 'Sales')]
        const plane = hqFloors(input(depts, [member(0, 'd0'), member(1, 'd0', 'working', 'Chief')]))
        expect(plane.chief?.id).toBe('m1')
        expect(drawnIds(plane).filter((id) => id === 'm1')).toHaveLength(1)
        expect(plane.floors[0].rooms[0].desks[0].memberId).toBe('m1')
        expect(kinds(plane)).toEqual(['chiefs-office', 'executive', 'lobby'])
    })

    it('treats a "Crew HQ" Dept. as an ordinary room with no Chief', () => {
        const plane = hqFloors(input([dept(0, 'Crew HQ')], [member(0, 'd0')]))
        expect(kinds(plane)).toEqual(['depts', 'lobby'])
        expect(plane.chiefDeptId).toBeNull()
    })

    it('does not draw a Crew Member whose Dept. is missing', () => {
        const plane = hqFloors(input([dept(0)], [member(0, 'd0'), member(1, 'gone'), member(2, null)]))
        expect(plane.undrawn).toEqual(['m1', 'm2'])
        expect(drawnIds(plane)).toEqual(['m0'])
    })

    it('reads the roof sign from the workspace name, null when missing', () => {
        expect(hqFloors(input([], [])).roofSign).toBe('Acme')
        expect(hqFloors({ ...input([], []), workspaceName: '  ' }).roofSign).toBeNull()
    })
})

describe('hqNeedYou', () => {
    it('counts every waiting Crew Member, drawn or not', () => {
        expect(hqNeedYou(input([dept(0)], [member(0, 'd0', 'waiting'), member(1, 'gone', 'waiting'), member(2, 'd0', 'error')]))).toBe(2)
    })
})

describe('hqListGroups', () => {
    it("lists Chief's Office, the Executive Suite, the Depts. and No Dept.", () => {
        const depts = [dept(2, 'Support'), dept(0, 'Crew HQ'), dept(1, 'Sales'), dept(3, 'Empty')]
        const groups = hqListGroups(input(depts, [member(0, 'd0'), member(1, 'd1'), member(2, 'd2'), member(3, 'gone'), member(4, 'd1')], true))
        expect(groups).toEqual([
            { kind: 'chiefs-office', deptId: 'd0', memberIds: [HQ_CHIEF_OF_STAFF_ID] },
            { kind: 'executive', deptId: 'd0', memberIds: ['m0'] },
            { kind: 'dept', deptId: 'd1', memberIds: ['m1', 'm4'] },
            { kind: 'dept', deptId: 'd2', memberIds: ['m2'] },
            { kind: 'dept', deptId: 'd3', memberIds: [] },
            { kind: 'no-dept', deptId: null, memberIds: ['m3'] },
        ])
    })

    it('has no Chief groups without a Chief', () => {
        expect(hqListGroups(input([dept(0, 'Crew HQ')], [member(0, 'd0')]))).toEqual([{ kind: 'dept', deptId: 'd0', memberIds: ['m0'] }])
    })
})
