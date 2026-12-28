import { describe, expect, it } from 'vitest'
import { BUTLER_DESCRIPTION } from './crew-cubed-chief.js'
import { hqBeds, hqFloors } from './crew-cubed-hq-floors.js'
import type { HqInput, HqMember } from './crew-cubed-hq-input.js'
import { hqSetMap, HQ_CORPORATE_MAP, HQ_MANSION_MAP } from './crew-cubed-hq-set.js'
import { HQ_PLAIN_WING_WALLS, HQ_WING_WALLS, hqSetIdFor, hqWingStations, hqWingWalls } from './crew-cubed-hq-wings.js'

const member = (id: string, name: string, deptId: string | null, description: string | null = null): HqMember => ({ id, name, deptId, status: 'idle', order: Number(id.slice(1)), picture: null, look: null, description })

describe('the set of a workspace', () => {
    it('is the mansion where Butler leads', () => {
        expect(hqSetIdFor([member('m1', 'Jeeves', 'd1', BUTLER_DESCRIPTION), member('m2', 'Rosie', 'd2')])).toBe('mansion')
        expect(hqSetIdFor([member('m1', 'Butler', 'd1')])).toBe('mansion')
    })

    it('is the corporate set where Chief leads, or nobody does', () => {
        expect(hqSetIdFor([member('m1', 'Chief', 'd1'), member('m2', 'Butler', 'd1')])).toBe('corporate')
        expect(hqSetIdFor([member('m1', 'Rosie', 'd1')])).toBe('corporate')
        expect(hqSetIdFor([])).toBe('corporate')
    })

    it('has a map for the mansion with the desk rooms and the lobby spots of the corporate set', () => {
        expect(hqSetMap('mansion')).toBe(HQ_MANSION_MAP)
        expect(HQ_MANSION_MAP.spots('dept', 3)).toEqual(HQ_CORPORATE_MAP.spots('dept', 3))
        expect(HQ_MANSION_MAP.spots('lobby', 0)).toEqual(HQ_CORPORATE_MAP.spots('lobby', 0))
        expect(HQ_MANSION_MAP.storeyHeight).toBe(HQ_CORPORATE_MAP.storeyHeight)
    })
})

describe('the living quarters', () => {
    const home = (setId: string): HqInput => ({
        workspaceName: 'Home',
        depts: [{ id: 'd0', name: 'Home Base', createdAt: '2026-01-01' }, { id: 'd1', name: 'Kitchen', createdAt: '2026-01-02' }],
        members: [member('m0', 'Butler', 'd0', BUTLER_DESCRIPTION), member('m1', 'Rosie', 'd1'), member('m2', 'Basil', 'd1'), member('m3', 'Stray', 'gone')],
        chiefOfStaff: null,
        healthy: true,
        setId,
    })

    it('are on the bottom floor of the mansion, beside the back hall, with a bed for Butler and each Crew Member drawn', () => {
        const plane = hqFloors(home('mansion'))
        const bottom = plane.floors[plane.floors.length - 1]!
        expect(bottom.rooms.map((room) => room.kind)).toEqual(['lobby', 'quarters'])
        const quarters = bottom.rooms[1]!
        expect(quarters.beds!.map((bed) => bed.memberId)).toEqual(['m0', 'm1', 'm2'])
        expect(quarters.desks).toEqual([])
        expect(quarters.x).toBe(bottom.rooms[0]!.x + bottom.rooms[0]!.width)
        expect(plane.width).toBeGreaterThanOrEqual(quarters.x + quarters.width)
    })

    it('stand every bed on the floor, inside the room, one after the other', () => {
        const plane = hqFloors(home('mansion'))
        const bottom = plane.floors[plane.floors.length - 1]!
        const quarters = bottom.rooms[1]!
        const xs = quarters.beds!.map((bed) => bed.x)
        expect(quarters.beds!.every((bed) => bed.y === bottom.floorLine && bed.x > quarters.x && bed.x < quarters.x + quarters.width)).toBe(true)
        expect(xs).toEqual([...xs].sort((a, b) => a - b))
        expect(new Set(xs).size).toBe(3)
        expect([...hqBeds(plane).keys()]).toEqual(['m0', 'm1', 'm2'])
    })

    it('are not in the corporate set, whose lobby stays as it was', () => {
        const plane = hqFloors(home('corporate'))
        expect(plane.floors[plane.floors.length - 1]!.rooms.map((room) => room.kind)).toEqual(['lobby'])
        expect(hqBeds(plane).size).toBe(0)
    })
})

describe('Wing walls', () => {
    const house = (names: (string | null)[]): HqInput => ({
        workspaceName: 'Home',
        depts: [{ id: 'd0', name: 'Home Base', createdAt: '2026-01-01' }, ...names.map((name, index) => ({ id: `d${index + 1}`, name, createdAt: `2026-01-${String(index + 2).padStart(2, '0')}` }))],
        members: [member('m0', 'Butler', 'd0', BUTLER_DESCRIPTION), ...names.map((_, index) => member(`m${index + 1}`, `Crew ${index + 1}`, `d${index + 1}`))],
        chiefOfStaff: null,
        healthy: true,
        setId: 'mansion',
    })
    const wallsOf = (names: (string | null)[]) => {
        const input = house(names)
        const plane = hqFloors(input)
        const walls = hqWingWalls(plane, input.depts)
        return new Map([...walls].map(([room, wall]) => [room.deptId, wall]))
    }

    it('gives a Wing of the Home Crew or a Home template its own wall, whatever its case', () => {
        const walls = wallsOf(['Kitchen', ' money ', 'PETS', 'Occasions'])
        expect(walls.get('d1')).toBe('kitchen')
        expect(walls.get('d2')).toBe('money')
        expect(walls.get('d3')).toBe('pets')
        expect(walls.get('d4')).toBe('occasions')
    })

    it('has a wall for every Wing the Home Crew and the Home templates make', () => {
        const names = ['Kitchen', 'Money', 'Calendar', 'Shopping', 'Entertainment', 'Wellness', 'Travel', 'Upkeep', 'Pets', 'Study', 'Career', 'Safety', 'Paperwork', 'Family', 'Occasions']
        expect([...wallsOf(names).values()].sort()).toEqual([...HQ_WING_WALLS].sort())
    })

    it('gives a Wing the person made up a plain wall, in turn, and none to Butler\'s own', () => {
        const walls = wallsOf(['Garage', 'Kitchen', null, 'Boat', 'Wine'])
        const plain = ['d1', 'd3', 'd4', 'd5'].map((id) => walls.get(id))
        expect(new Set(plain)).toEqual(new Set(HQ_PLAIN_WING_WALLS))
        expect(plain.every((wall) => (HQ_PLAIN_WING_WALLS as readonly string[]).includes(wall!))).toBe(true)
        expect(walls.get('d2')).toBe('kitchen')
        expect(walls.has('d0')).toBe(false)
    })

    it('never puts one plain wall on two made-up Wings side by side', () => {
        const input = house(['A', 'B', 'C', 'D', 'E', 'F', 'G'])
        const plane = hqFloors(input)
        const walls = hqWingWalls(plane, input.depts)
        for (const floor of plane.floors) {
            const row = floor.rooms.filter((room) => room.kind === 'dept').map((room) => walls.get(room))
            row.forEach((wall, index) => index > 0 && expect(wall).not.toBe(row[index - 1]))
        }
    })

    it('gives every room its own furniture: the Wing\'s, Butler\'s writing desk, and plain desks in an office', () => {
        const input = house(['Kitchen', 'Travel', 'Home Office', 'Garage'])
        const plane = hqFloors({ ...input, members: [...input.members, member('m9', 'Holly', 'd0')] })
        const stations = hqWingStations(plane, input.depts)
        const of = (kind: string, deptId: string) => stations.get(plane.floors.flatMap((floor) => floor.rooms).find((room) => room.kind === kind && room.deptId === deptId)!)
        expect(of('chiefs-desk', 'd0')).toBe('butler')
        expect(of('executive', 'd0')).toBe('parlour')
        expect(of('dept', 'd1')).toBe('kitchen')
        expect(of('dept', 'd2')).toBe('travel')
        expect(of('dept', 'd3')).toBeUndefined()
        expect(HQ_PLAIN_WING_WALLS as readonly string[]).toContain(of('dept', 'd4'))
    })
})
