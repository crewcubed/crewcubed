import { describe, expect, it } from 'vitest'

import { HQ_BUBBLE_GLYPHS } from './crew-cubed-hq-emoji.js'
import { hqFloors } from './crew-cubed-hq-floors.js'
import type { HqDept, HqInput, HqMember } from './crew-cubed-hq-input.js'
import { HQ_POSES } from './crew-cubed-hq-poses.js'
import { HQ_AMBIENT_SCENES, HQ_HOME_ONLY_SCENES, HQ_SCENES, hqDeskOf, hqPlanOf, type HqPlan } from './crew-cubed-hq-scenes.js'

const dept = (i: number): HqDept => ({ id: `d${i}`, name: `Dept ${i}`, createdAt: `2026-01-01T00:00:${String(i).padStart(2, '0')}Z` })
const member = (i: number, deptId: string): HqMember => ({ id: `m${i}`, name: `M ${i}`, deptId, status: 'idle', order: i, picture: null, look: null })
const depts = Array.from({ length: 6 }, (_, i) => dept(i))
const input: HqInput = { workspaceName: 'Acme', depts, members: Array.from({ length: 24 }, (_, i) => member(i, depts[i % 6].id)), chiefOfStaff: { status: 'idle' }, healthy: true, setId: 'corporate' }
const plane = hqFloors(input)
const chief = plane.chief!.id
const steps = (plan: HqPlan, actor: string) => plan.parts.find((part) => part.actor === actor)!.steps
const poses = (plan: HqPlan, actor: string) => steps(plan, actor).flatMap((step) => (step.kind === 'pose' ? [step.pose] : []))

describe('Crew HQ acts (2026-12-15)', () => {
    it('are ambient and in the rotation', () => {
        for (const id of ['chief-walkabout', 'dance-off', 'whoopee-cushion', 'paper-plane'] as const) expect(HQ_AMBIENT_SCENES).toContain(id)
    })

    it('sends Chief down the elevator to the guest, who stays at its own desk', () => {
        const plan = hqPlanOf('p', HQ_SCENES['chief-walkabout'], { chief, 'guest-1': 'm6' }, plane, () => 0)!
        expect(plan.elevator).toBe(true)
        expect(steps(plan, 'm6').some((step) => step.kind === 'move')).toBe(false)
        const visitor = hqDeskOf(plane, 'm6')!.visitor
        expect(steps(plan, chief).some((step) => step.kind === 'move' && step.to.x === visitor.x && step.to.floor === visitor.floor)).toBe(true)
    })

    it('crowns one dancer: both read the same seeded outcome', () => {
        for (const pick of [0, 0.9]) {
            const plan = hqPlanOf('p', HQ_SCENES['dance-off'], { a: 'm0', b: 'm6' }, plane, () => pick)!
            const won = (actor: string) => poses(plan, actor).includes('celebrate')
            expect(won('m0')).not.toBe(won('m6'))
            expect(poses(plan, 'm0').filter((pose) => pose.startsWith('dance-')).length).toBeGreaterThanOrEqual(4)
        }
    })

    it('takes every whoopee cushion off the desks by the end', () => {
        const plan = hqPlanOf('p', HQ_SCENES['whoopee-cushion'], { a: 'm0', b: 'm6' }, plane, () => 0)!
        // Each owner clears its own desk last, after the other has put the cushion there.
        for (const id of ['m0', 'm6']) {
            const own = steps(plan, id).flatMap((step) => (step.kind === 'desk-item' && step.memberId === id ? [step.prop] : []))
            expect(own.at(-1), id).toBeNull()
        }
    })

    it('flies the paper airplane as its own extra, the same outcome for all three parts', () => {
        for (const pick of [0, 0.9]) {
            const plan = hqPlanOf('p', HQ_SCENES['paper-plane'], { a: 'm0', b: 'm6' }, plane, () => pick)!
            expect(plan.extras).toEqual(['plane'])
            const bonked = poses(plan, 'm6').includes('jump')
            const laughed = poses(plan, 'm0').includes('laugh')
            expect(bonked).toBe(laughed)
        }
    })

    it('has a pose for every dance move and a glyph for every new bubble', () => {
        expect(HQ_POSES['dance-a'].leftArm).not.toBe(HQ_POSES['dance-b'].leftArm)
        for (const bubble of ['dancer', 'music', 'fist-bump'] as const) expect(HQ_BUBBLE_GLYPHS[bubble]).toBeTruthy()
    })

    it('never shows the off "Zzz" in an ambient scene, but for a doze on a couch', () => {
        for (const id of HQ_AMBIENT_SCENES.filter((each) => !HQ_HOME_ONLY_SCENES.includes(each))) {
            for (const pick of [0, 0.5, 0.99]) {
                const plan = hqPlanOf('p', HQ_SCENES[id], id.startsWith('chief') ? { chief, 'guest-1': 'm1', 'guest-2': 'm2' } : { a: 'm0', b: 'm6' }, plane, () => pick)!
                for (const part of plan.parts) {
                    let last = 'stand'
                    for (const step of part.steps) {
                        if (step.kind === 'pose') last = step.pose
                        const bubble = step.kind === 'emote' || step.kind === 'pose' ? step.bubble : null
                        if (bubble === 'zzz') expect(['lounge', 'nap'], `${id} ${pick} ${part.actor}`).toContain(last)
                    }
                }
            }
        }
    })
})
