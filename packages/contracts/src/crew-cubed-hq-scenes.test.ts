import { describe, expect, it } from 'vitest'

import { hqFloors } from './crew-cubed-hq-floors.js'
import type { HqDept, HqInput, HqMember } from './crew-cubed-hq-input.js'
import { HQ_AMBIENT_SCENES, HQ_SCENES, hqDeskOf, hqElevatorX, hqExtraActor, hqPlanOf, hqRoute, type HqPlan, type HqPoint } from './crew-cubed-hq-scenes.js'

const dept = (i: number): HqDept => ({ id: `d${i}`, name: `Dept ${i}`, createdAt: `2026-01-01T00:00:${String(i).padStart(2, '0')}Z` })
const member = (i: number, deptId: string): HqMember => ({ id: `m${i}`, name: `M ${i}`, deptId, status: 'idle', order: i, picture: null, look: null })
const depts = Array.from({ length: 6 }, (_, i) => dept(i))
const input: HqInput = { workspaceName: 'Acme', depts, members: Array.from({ length: 24 }, (_, i) => member(i, depts[i % 6].id)), chiefOfStaff: { status: 'idle' }, healthy: true, setId: 'corporate' }
const plane = hqFloors(input)
const zero = () => 0

const moves = (plan: HqPlan, actor: string) => plan.parts.find((part) => part.actor === actor)?.steps.filter((step) => step.kind === 'move') ?? []
const lastPoint = (plan: HqPlan, actor: string) => moves(plan, actor).at(-1)?.to

describe('hqRoute', () => {
    it('walks the walkway on one floor and steps into the back row', () => {
        const from = hqDeskOf(plane, 'm6')!.seat
        const to = hqDeskOf(plane, 'm18')!.visitor
        const route = hqRoute(plane, from, to)
        expect(route.every((move) => !move.ride)).toBe(true)
        expect(route.at(-1)?.to).toEqual(to)
        expect(route.slice(0, -1).every((move) => move.to.y === plane.floors[from.floor].floorLine)).toBe(true)
    })

    it('changes floors only by the elevator, at its shaft', () => {
        const from = hqDeskOf(plane, 'm0')!.seat
        const to: HqPoint = { x: 300, y: plane.floors[0].floorLine, floor: 0 }
        const route = hqRoute(plane, from, to)
        const rides = route.filter((move) => move.ride)
        expect(rides).toHaveLength(1)
        expect(rides[0].to).toEqual({ x: hqElevatorX(plane), y: plane.floors[0].floorLine, floor: 0 })
        expect(route.at(-1)?.to).toEqual(to)
    })
})

describe('hqPlanOf', () => {
    it('plans every first-cut ambient scene and brings every Crew Member home', () => {
        const casts = {
            'desk-chat': { a: 'm0', b: 'm6' },
            coffee: { a: 'm0', b: 'm6' },
            'sticky-note': { a: 'm0', b: 'm6' },
            'chief-putt': { chief: plane.chief!.id, 'guest-1': 'm1' },
            'chief-balcony': { chief: plane.chief!.id },
            conference: { chief: plane.chief!.id, 'guest-1': 'm1', 'guest-2': 'm2' },
        } as const
        for (const id of HQ_AMBIENT_SCENES) {
            const plan = hqPlanOf('p', HQ_SCENES[id], casts[id], plane, zero)
            expect(plan, id).not.toBeNull()
            for (const part of plan!.parts.filter((each) => !each.extra)) {
                const end = lastPoint(plan!, part.actor)
                if (end) expect(end, `${id} ${part.actor}`).toEqual(part.home)
            }
        }
    })

    it('needs the elevator for guests, not for Chief alone', () => {
        expect(hqPlanOf('p', HQ_SCENES['chief-balcony'], { chief: plane.chief!.id }, plane, zero)!.elevator).toBe(false)
        expect(hqPlanOf('p', HQ_SCENES.conference, { chief: plane.chief!.id, 'guest-1': 'm1', 'guest-2': 'm2' }, plane, zero)!.elevator).toBe(true)
    })

    it('picks the balcony treat by the seeded choice', () => {
        const treat = (pick: number) => hqPlanOf('p', HQ_SCENES['chief-balcony'], { chief: plane.chief!.id }, plane, () => pick)!.parts[0].steps.find((step) => step.kind === 'prop' && step.prop)
        expect(treat(0)).toMatchObject({ prop: 'cigar' })
        expect(treat(0.9)).toMatchObject({ prop: 'can' })
    })

    it('sends a courier from the mail desk and leaves the folder on the receiver desk', () => {
        const plan = hqPlanOf('p', HQ_SCENES['handoff-courier'], { b: 'm6' }, plane, zero)!
        expect(plan.cast).toEqual([])
        expect(plan.parts.map((part) => part.actor)).toEqual([hqExtraActor('courier')])
        expect(plan.parts[0].steps).toContainEqual({ kind: 'desk-folder', memberId: 'm6' })
        expect(plan.parts[0].home.floor).toBe(plane.floors.length - 1)
    })

    it('gives the sticky note to the other Crew Member and takes it off at the end', () => {
        const plan = hqPlanOf('p', HQ_SCENES['sticky-note'], { a: 'm0', b: 'm6' }, plane, zero)!
        const props = plan.parts.flatMap((part) => part.steps.filter((step) => step.kind === 'prop'))
        expect(props).toEqual([
            { kind: 'prop', where: 'back', prop: 'sticky-note', actor: 'm6' },
            { kind: 'prop', where: 'back', prop: null, actor: 'm6' },
        ])
    })

    it('is null when a cast member is not drawn', () => {
        expect(hqPlanOf('p', HQ_SCENES['desk-chat'], { a: 'm0', b: 'nobody' }, plane, zero)).toBeNull()
    })
})
