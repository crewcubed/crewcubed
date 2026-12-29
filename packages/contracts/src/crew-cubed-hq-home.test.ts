import { describe, expect, it } from 'vitest'
import { BUTLER_DESCRIPTION } from './crew-cubed-chief.js'
import { hqFloors } from './crew-cubed-hq-floors.js'
import type { HqInput, HqMember } from './crew-cubed-hq-input.js'
import { HQ_HOME_ONLY_SCENES, HQ_SCENES, HQ_STAIRS_INSET, hqPlanOf, hqRoute, hqStairsPaths, type HqPlan } from './crew-cubed-hq-scenes.js'
import { HQ_MANSION_MAP } from './crew-cubed-hq-set.js'

const member = (id: string, name: string, deptId: string | null, description: string | null = null): HqMember => ({ id, name, deptId, status: 'idle', order: Number(id.slice(1)), picture: null, look: null, description })
const depts = ['home', 'kitchen', 'money'].map((id, index) => ({ id, name: id, createdAt: `2026-01-0${index + 1}` }))
const house = (setId: string, members: HqMember[]): HqInput => ({ workspaceName: 'The Smiths', depts, members, chiefOfStaff: null, healthy: true, setId })
const crew = [member('m1', 'Butler', 'home', BUTLER_DESCRIPTION), member('m2', 'Holly', 'home'), member('m3', 'Basil', 'kitchen'), member('m4', 'Cash', 'money')]
const home = hqFloors(house('mansion', crew))
const rides = (plan: HqPlan) => plan.parts.flatMap((part) => part.steps).filter((step) => step.kind === 'move' && step.ride).length

describe("a home's floors", () => {
    it("puts the family's floor on top, as wide as the house, with doors to deliver at", () => {
        const [top] = home.floors
        expect(top!.kind).toBe('family')
        expect(top!.rooms.map((room) => room.kind)).toEqual(['family'])
        const doors = top!.rooms[0]!.spots
        expect(doors.length).toBeGreaterThanOrEqual(1)
        expect(doors.every((door) => door.kind === 'family-door' && door.y === top!.floorLine && door.x < home.width)).toBe(true)
        expect(top).toMatchObject({ top: 0, height: HQ_MANSION_MAP.familyFloorHeight })
        expect(home.roofHeight).toBe(0)
        expect(top!.rooms[0]!.x + top!.rooms[0]!.width).toBeLessThanOrEqual(home.width)
    })

    it("has no Chief's Office: Butler has a small office of his own under the family, beside the rest of his Wing", () => {
        expect(home.floors.map((floor) => floor.kind)).toEqual(['family', 'executive', 'depts', 'lobby'])
        const [own, wing, breakroom] = home.floors[1]!.rooms
        expect(own).toMatchObject({ kind: 'chiefs-desk', width: HQ_MANSION_MAP.fixedRoomWidths['chiefs-desk'], desks: [{ memberId: 'm1' }] })
        expect(own!.width).toBeLessThan(HQ_MANSION_MAP.spots('dept', HQ_MANSION_MAP.minDeskColumns).length * 100)
        expect(wing).toMatchObject({ kind: 'executive', deptId: 'home' })
        expect(wing!.desks.map((desk) => desk.memberId).filter(Boolean)).toEqual(['m2'])
        expect(breakroom!.kind).toBe('breakroom')
    })

    it('keeps the small office when Butler is alone in his Wing', () => {
        const alone = hqFloors(house('mansion', crew.filter((each) => each.id !== 'm2')))
        expect(alone.floors[1]!.rooms.map((room) => room.kind)).toEqual(['chiefs-desk', 'breakroom'])
    })

    it("leaves the office set as it was: Chief's Office on top, no family", () => {
        const office = hqFloors(house('corporate', [member('m1', 'Chief', 'home'), ...crew.slice(1)]))
        expect(office.floors.map((floor) => floor.kind)).toEqual(['chiefs-office', 'executive', 'depts', 'lobby'])
        expect(office.floors.flatMap((floor) => floor.rooms).some((room) => room.kind === 'family')).toBe(false)
    })
})

describe('the trips upstairs', () => {
    it.each([0, 0.3, 0.6, 0.99])('send a Crew Member up to a door of the family and back to its desk (pick %s)', (pick) => {
        const plan = hqPlanOf('p', HQ_SCENES['upstairs-delivery'], { a: 'm3' }, home, () => pick)!
        expect(plan).not.toBeNull()
        const [part] = plan.parts
        const moves = part!.steps.filter((step) => step.kind === 'move')
        expect(moves.some((move) => move.kind === 'move' && move.to.floor === 0 && move.to.y === home.floors[0]!.floorLine)).toBe(true)
        expect(rides(plan)).toBe(2)
        expect(moves.at(-1)).toMatchObject({ to: part!.home })
        expect(part!.steps.some((step) => step.kind === 'prop' && step.prop !== null)).toBe(true)
    })

    it('send Butler up too, who is worn out only once back at his desk', () => {
        const plan = hqPlanOf('p', HQ_SCENES['butler-upstairs'], { chief: 'm1' }, home, () => 0.5)!
        const steps = plan.parts[0]!.steps
        const back = steps.findLastIndex((step) => step.kind === 'move')
        const sweat = steps.findIndex((step) => step.kind === 'emote' && (step.bubble === 'sweat' || step.bubble === 'steam'))
        expect(rides(plan)).toBe(0)
        expect(sweat).toBeGreaterThan(back)
    })

    it('take the stairs one floor up or down, and the elevator further', () => {
        const stairs = home.stairs!
        expect(stairs).toEqual({ x: HQ_MANSION_MAP.elevatorWidth, width: HQ_MANSION_MAP.stairsWidth })
        expect(home.floors.every((floor) => floor.rooms[0]!.x === stairs.x + stairs.width)).toBe(true)
        const desk = { x: 400, y: home.floors[1]!.floorLine, floor: 1 }
        const up = hqRoute(home, desk, { x: 400, y: home.floors[0]!.floorLine, floor: 0 })
        expect(up.some((move) => move.ride)).toBe(false)
        const climb = up.find((move) => move.to.floor === 0)!
        expect(climb.to).toEqual({ x: stairs.x + stairs.width - HQ_STAIRS_INSET, y: home.floors[0]!.floorLine, floor: 0 })
        const down = hqRoute(home, { x: 400, y: home.floors[0]!.floorLine, floor: 0 }, desk)
        expect(down.find((move) => move.to.floor === 1)!.to.x).toBe(stairs.x + HQ_STAIRS_INSET)
        expect(hqRoute(home, desk, { x: 400, y: home.floors[3]!.floorLine, floor: 3 }).filter((move) => move.ride)).toHaveLength(1)
    })

    it('draw a flight with a baluster on every step, under one handrail', () => {
        const paths = hqStairsPaths(72, 120)
        expect(paths.balusters.match(/M/g)).toHaveLength(10)
        expect(paths.runner.startsWith(`M${HQ_STAIRS_INSET} 120 V108`)).toBe(true)
        expect(paths.fill.endsWith('Z')).toBe(true)
        expect(paths.rail).toBe(`M${HQ_STAIRS_INSET} 92 L${72 - HQ_STAIRS_INSET} -28`)
    })

    it('leave the office set without stairs', () => {
        const office = hqFloors(house('corporate', [member('m1', 'Chief', 'home'), ...crew.slice(1)]))
        expect(office.stairs).toBeUndefined()
        expect(office.floors[1]!.rooms[0]!.x).toBe(office.elevator.width)
    })

    it('never play in a set without a family floor', () => {
        const office = hqFloors(house('corporate', [member('m1', 'Chief', 'home'), ...crew.slice(1)]))
        expect(HQ_HOME_ONLY_SCENES).toEqual(['upstairs-delivery', 'butler-upstairs'])
        expect(hqPlanOf('p', HQ_SCENES['upstairs-delivery'], { a: 'm3' }, office, () => 0.5)).toBeNull()
        expect(hqPlanOf('p', HQ_SCENES['butler-upstairs'], { chief: 'm1' }, office, () => 0.5)).toBeNull()
    })
})
