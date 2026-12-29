import { describe, expect, it } from 'vitest'

import { HQ_BUBBLE_GLYPHS, HQ_CHEER_BUBBLES } from './crew-cubed-hq-emoji.js'
import { hqFloors } from './crew-cubed-hq-floors.js'
import type { HqDept, HqInput, HqMember } from './crew-cubed-hq-input.js'
import { HQ_AMBIENT_SCENES, HQ_HOME_ONLY_SCENES, HQ_SCENES, hqDeskOf, hqElevatorX, hqExtraActor, hqNeighbours, hqPlanOf, hqRoute, hqWithChimers, type HqPlan, type HqPoint } from './crew-cubed-hq-scenes.js'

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
    it('plans every ambient scene and brings every Crew Member home', () => {
        const castOf = (id: (typeof HQ_AMBIENT_SCENES)[number]) => {
            const scene = HQ_SCENES[id]
            if (scene.kind === 'solo') return { a: 'm0' }
            if (scene.kind === 'floor') return { a: 'm0', b: 'm6' }
            return { chief: plane.chief!.id, 'guest-1': 'm1', 'guest-2': 'm2' }
        }
        expect(HQ_AMBIENT_SCENES.length).toBeGreaterThan(20)
        for (const id of HQ_AMBIENT_SCENES.filter((each) => !HQ_HOME_ONLY_SCENES.includes(each))) {
            for (const pick of [0, 0.4, 0.99]) {
                const plan = hqPlanOf('p', HQ_SCENES[id], castOf(id), plane, () => pick)
                expect(plan, id).not.toBeNull()
                for (const part of plan!.parts.filter((each) => !each.extra)) {
                    const end = lastPoint(plan!, part.actor)
                    if (end) expect(end, `${id} ${part.actor}`).toEqual(part.home)
                }
                const signals = new Set(plan!.parts.flatMap((part) => part.steps.flatMap((step) => (step.kind === 'signal' ? [step.cue] : []))))
                for (const part of plan!.parts) for (const step of part.steps) if (step.kind === 'await') expect(signals.has(step.cue), `${id} ${pick} awaits ${step.cue}`).toBe(true)
            }
        }
    })

    it('plays one outcome for every part of a putt: in, lip-out or short', () => {
        const outcomeOf = (pick: number) => {
            const plan = hqPlanOf('p', HQ_SCENES['chief-putt'], { chief: plane.chief!.id }, plane, () => pick)!
            const ball = plan.parts.find((part) => part.extra === 'ball')!
            const chief = plan.parts.find((part) => part.actor === plane.chief!.id)!
            return { vanished: ball.steps.some((step) => step.kind === 'vanish'), groaned: chief.steps.some((step) => step.kind === 'pose' && step.pose === 'groan') }
        }
        expect(outcomeOf(0)).toEqual({ vanished: true, groaned: false })
        expect(outcomeOf(0.9)).toEqual({ vanished: false, groaned: true })
    })

    it('lets bystanders chime in from their seats, never moving', () => {
        const scene = HQ_SCENES['desk-chat']
        const cast = { a: 'm0', b: 'm6' }
        const near = hqNeighbours(plane, scene, cast)
        expect(near).not.toContain('m6')
        expect(near.length).toBeGreaterThan(0)
        const plan = hqWithChimers(hqPlanOf('p', scene, cast, plane, zero)!, scene, near.slice(0, 2), plane, zero)
        expect(plan.chimers).toEqual(near.slice(0, 2))
        for (const id of plan.chimers) {
            const steps = plan.parts.find((part) => part.actor === id)!.steps
            expect(steps.some((step) => step.kind === 'move')).toBe(false)
            expect(steps.filter((step) => step.kind === 'emote')).toHaveLength(2)
        }
    })

    it('names the extras a plan uses', () => {
        expect(hqPlanOf('p', HQ_SCENES['paper-ball'], { a: 'm0' }, plane, zero)!.extras.sort()).toEqual(['bin', 'paper'])
        expect(hqPlanOf('p', HQ_SCENES['chief-hoop'], { chief: plane.chief!.id }, plane, zero)!.extras).toEqual(['basketball'])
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

describe('Crew HQ bubbles', () => {
    const bubbles = (plan: HqPlan, actor?: string) =>
        plan.parts.filter((part) => !actor || part.actor === actor).flatMap((part) => part.steps.flatMap((step) => (step.kind === 'emote' || (step.kind === 'pose' && step.bubble) ? [step.bubble!] : [])))
    const seeded = (seed: number) => () => {
        seed = (seed * 16807) % 2147483647
        return seed / 2147483647
    }

    it('shows only bubbles that have a glyph, picked the same way for the same seed', () => {
        const cast = { a: 'm0', b: 'm6' }
        const first = hqPlanOf('p', HQ_SCENES['desk-chat'], cast, plane, seeded(7))!
        const again = hqPlanOf('p', HQ_SCENES['desk-chat'], cast, plane, seeded(7))!
        expect(again).toEqual(first)
        for (const bubble of bubbles(first)) expect(HQ_BUBBLE_GLYPHS[bubble], bubble).toBeTruthy()
    })

    it('trades bubbles back and forth, each side waiting less than the other shows so they overlap', () => {
        const plan = hqPlanOf('p', HQ_SCENES['desk-chat'], { a: 'm0', b: 'm6' }, plane, seeded(3))!
        for (const actor of ['m0', 'm6']) expect(plan.parts.find((part) => part.actor === actor)!.steps.filter((step) => step.kind === 'emote').length, actor).toBeGreaterThanOrEqual(2)
        const steps = plan.parts.flatMap((part) => part.steps)
        const longestWait = Math.max(...steps.flatMap((step) => (step.kind === 'wait' && step.ms < 1000 ? [step.ms] : [])))
        const shortestEmote = Math.min(...steps.flatMap((step) => (step.kind === 'emote' ? [step.ms] : [])))
        expect(longestWait).toBeLessThan(shortestEmote)
    })

    it('never cheers on a hand-off receiver', () => {
        for (const id of ['handoff', 'handoff-courier'] as const) {
            const plan = hqPlanOf('p', HQ_SCENES[id], { a: 'm0', b: 'm6' }, plane, seeded(1))!
            expect(bubbles(plan, 'm6').filter((bubble) => HQ_CHEER_BUBBLES.includes(bubble)), id).toEqual([])
        }
    })
})
