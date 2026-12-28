import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { CUBE_NAMES, HOME_CUBE_NAMES, HQ_CORPORATE_MAP, HQ_MANSION_MAP, HQ_PLAIN_WING_WALLS, HQ_WING_WALLS, HQ_DEPTS_PER_FLOOR, type HqFloor, type HqPlane, type HqRoom, type HqRoomKind } from '@rerun/contracts'
import { describe, expect, it } from 'vitest'
import bodies from '../src/renderer/src/crew-blocks/hq/cube-bodies.json'
import { ROOM_ART, ROOM_FURNITURE, WING_WALLS } from '../src/renderer/src/crew-blocks/hq/art'
import { DEPT_WALL_COUNT, deptWalls } from '../src/renderer/src/crew-blocks/hq/walls'

const ART = join(__dirname, '../src/renderer/src/crew-blocks/hq/art/corporate')
const svg = (name: string) => readFileSync(join(ART, `${name}.svg`), 'utf8')
const anchor = (text: string, kind: string, index: number) => {
    const found = new RegExp(`id="spot-${kind}-${index}" cx="([\\d.]+)" cy="([\\d.]+)"`).exec(text)
    return found ? { x: Number(found[1]), y: Number(found[2]) } : null
}
const fileOf = (url: string) => join(ART, '..', ...url.split('?')[0]!.split('/').slice(-2))

describe('the corporate set art', () => {
    it('stays under 450 KB in all', () => {
        const total = readdirSync(ART).reduce((sum, name) => sum + statSync(join(ART, name)).size, 0)
        expect(total).toBeLessThan(450 * 1024)
    })

    it.each(Object.keys(ROOM_ART) as HqRoomKind[])('has a picture for every %s room', (kind) => {
        expect(statSync(fileOf(ROOM_ART[kind])).size).toBeGreaterThan(0)
    })

    it.each(Object.entries(ROOM_FURNITURE))('stands the %s furniture at spots the map has, inside its floor', (kind, items) => {
        const spots = kind === 'quarters' ? HQ_MANSION_MAP.spots('quarters', 1) : HQ_CORPORATE_MAP.spots(kind as HqRoomKind, 0)
        const storeys = kind === 'breakroom' || kind === 'lobby' || kind === 'quarters' ? 1 : 2
        for (const item of items!) {
            expect(spots.some((spot) => spot.kind === item.spot), `${kind} ${item.spot}`).toBe(true)
            expect(item.height + (item.rise ?? 0)).toBeLessThanOrEqual(storeys * HQ_CORPORATE_MAP.storeyHeight)
            expect(statSync(fileOf(item.src)).size).toBeLessThan(40 * 1024)
        }
    })

    it('draws the door spot where the map puts it', () => {
        const columns = 3
        const door = HQ_CORPORATE_MAP.spots('dept', columns).find((spot) => spot.kind === 'room-door')!
        const width = 2 * HQ_CORPORATE_MAP.roomPadding + columns * HQ_CORPORATE_MAP.deskColumnWidth
        expect(anchor(svg('door'), 'room-door', 0)?.x).toBe(24 - (width - door.x))
    })
})

describe('the mansion set art', () => {
    const MANSION = join(__dirname, '../src/renderer/src/crew-blocks/hq/art/mansion')

    it('stays under 360 KB in all', () => {
        const total = readdirSync(MANSION).reduce((sum, name) => sum + statSync(join(MANSION, name)).size, 0)
        expect(total).toBeLessThan(360 * 1024)
    })

    it.each([...HQ_WING_WALLS, ...HQ_PLAIN_WING_WALLS])('has a wall for the %s Wing', (wall) => {
        expect(statSync(fileOf(WING_WALLS[wall])).size).toBeGreaterThan(0)
    })
})

describe("the Home Crew's cube art", () => {
    const HQ = join(__dirname, '../src/renderer/src/crew-blocks/hq/art')
    const CUBES = join(__dirname, '../resources/crew-cubed/cubes')

    it.each(HOME_CUBE_NAMES.map((name) => name.toLowerCase()))('ships a face, a body and four limbs for %s, each small', (cube) => {
        expect(statSync(join(CUBES, `${cube}.png`)).size).toBeLessThan(30 * 1024)
        expect(statSync(join(HQ, 'bodies', `${cube}.webp`)).size).toBeLessThan(30 * 1024)
        for (const part of ['arm-l', 'arm-r', 'leg-l', 'leg-r']) expect(statSync(join(HQ, 'limbs', cube, `${part}.webp`)).size).toBeLessThan(8 * 1024)
    })

    it('has body art for no other cube', () => {
        expect(readdirSync(join(HQ, 'bodies')).sort()).toEqual(HOME_CUBE_NAMES.map((name) => `${name.toLowerCase()}.webp`).sort())
    })
})

describe('cube bodies', () => {
    it('measures every shipped cube and the Chief of Staff', () => {
        expect(Object.keys(bodies.cubes).sort()).toEqual([...CUBE_NAMES].sort())
        for (const cube of [...Object.values(bodies.cubes), bodies.chiefOfStaff]) {
            expect(cube.colour).toMatch(/^#[0-9a-f]{6}$/)
            for (const inset of [cube.l, cube.r, cube.t]) expect(inset).toBeGreaterThanOrEqual(0)
            expect(cube.l + cube.r).toBeLessThan(60)
        }
    })
})

describe('Dept. walls', () => {
    const room = (kind: HqRoomKind, x: number): HqRoom => ({ kind, deptId: kind === 'dept' ? `d${x}` : null, x, width: 100, desks: [], spots: [] })
    const floor = (rooms: HqRoom[]): HqFloor => ({ kind: 'depts', top: 0, height: 120, floorLine: 120, rooms, elevatorStop: { kind: 'elevator-stop', index: 0, x: 0, y: 0 } })
    const plane = (floors: HqFloor[]) => ({ floors }) as HqPlane

    it('ships one small picture per wall', () => {
        for (let wall = 0; wall < DEPT_WALL_COUNT; wall++) expect(statSync(join(ART, `dept-${wall}.webp`)).size).toBeLessThan(40 * 1024)
    })

    it('counts Depts. down the building, left to right, and wraps after the last wall', () => {
        const floors = Array.from({ length: 5 }, (_, f) => floor([...[0, 1, 2, 3].map((k) => room('dept', f * 10 + k)), room('breakroom', f * 10 + 9)]))
        const walls = deptWalls(plane(floors))
        expect(floors.flatMap((each) => each.rooms.filter((r) => r.kind === 'dept').map((r) => walls.get(r)))).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 0, 1, 2, 3, 4, 5, 6, 7, 0, 1, 2, 3])
        expect(walls.size).toBe(20)
    })

    it('never gives a Dept. the wall of its neighbour, beside it or one floor up', () => {
        const floors = Array.from({ length: 6 }, (_, f) => floor(Array.from({ length: HQ_DEPTS_PER_FLOOR }, (_, k) => room('dept', f * 10 + k))))
        const walls = deptWalls(plane(floors))
        floors.forEach((each, f) =>
            each.rooms.forEach((r, k) => {
                if (k > 0) expect(walls.get(r)).not.toBe(walls.get(each.rooms[k - 1]))
                if (f > 0) expect(walls.get(r)).not.toBe(walls.get(floors[f - 1].rooms[k]))
            }),
        )
    })
})
