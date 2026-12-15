// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
import { describe, expect, it } from 'vitest'

import { HQ_CAP, hqDirectorStart, hqInHours, hqStep, type HqDirectorInput } from './crew-cubed-hq-director.js'
import { hqFloors } from './crew-cubed-hq-floors.js'
import type { HqDept, HqInput, HqMember, HqStatus } from './crew-cubed-hq-input.js'
import { HQ_AMBIENT_SCENES, HQ_SCENES, type HqSceneId } from './crew-cubed-hq-scenes.js'

const depts: HqDept[] = Array.from({ length: 4 }, (_, i) => ({ id: `d${i}`, name: `Dept ${i}`, createdAt: `2026-01-01T00:00:0${i}Z` }))
const members: HqMember[] = Array.from({ length: 24 }, (_, i) => ({ id: `m${i}`, name: `M ${i}`, deptId: depts[i % 4].id, status: 'idle', order: i, picture: null, look: null }))
const hqInput: HqInput = { workspaceName: 'Acme', depts: [...depts, { id: 'd9', name: 'Crew HQ', createdAt: '2026-01-01T00:00:09Z' }], members, chiefOfStaff: { status: 'idle' }, healthy: true, setId: 'corporate' }
const plane = hqFloors(hqInput)
const statuses: Record<string, HqStatus> = Object.fromEntries([...members.map((m) => [m.id, 'idle' as HqStatus]), [plane.chief!.id, 'idle' as HqStatus]])
const view = { x: 0, y: 0, width: plane.width, height: plane.height }
const input = (over: Partial<HqDirectorInput>): HqDirectorInput => ({ plane, planeKey: 'k', statuses, healthy: true, handoffs: [], done: [], view, now: 1_000_000, seed: 1, cap: HQ_CAP.desktop, ambient: true, reducedMotion: false, shown: false, ...over })

// Every plan finishes before the next ask; time moves past the cooldowns.
function rotate(times: number, hour: number | undefined) {
    let state = hqDirectorStart()
    const started: HqSceneId[] = []
    let now = 1_000_000
    for (let i = 0; i < times; i++) {
        const out = hqStep(state, input({ seed: i + 1, now, hour, done: state.playing.map((each) => each.id) }))
        state = out.state
        if (out.plan) started.push(out.plan.sceneId)
        now += 30_000
    }
    return { started, state }
}

describe('Crew HQ hours and rarity', () => {
    it('reads an hour window as [start, end), wrapping past midnight', () => {
        expect(hqInHours([12, 14], 12)).toBe(true)
        expect(hqInHours([12, 14], 13)).toBe(true)
        expect(hqInHours([12, 14], 14)).toBe(false)
        expect(hqInHours([22, 2], 23)).toBe(true)
        expect(hqInHours([22, 2], 1)).toBe(true)
        expect(hqInHours([22, 2], 2)).toBe(false)
        expect(hqInHours([12, 14], undefined)).toBe(false)
    })

    it('has only sound windows and rarities', () => {
        for (const id of HQ_AMBIENT_SCENES) {
            const { hours, rarity } = HQ_SCENES[id]
            if (hours) {
                expect(hours[0]).not.toBe(hours[1])
                for (const h of hours) expect(Number.isInteger(h) && h >= 0 && h <= 23).toBe(true)
            }
            if (rarity !== undefined) expect(rarity > 0 && rarity < 1).toBe(true)
        }
        expect(HQ_SCENES['lunch-pizza'].hours).toEqual([12, 14])
        expect(HQ_SCENES['chief-disco'].rarity).toBe(0.2)
    })

    it('plays the lunch scene at lunch and never outside it', () => {
        expect(rotate(300, 9).started).not.toContain('lunch-pizza')
        expect(rotate(300, undefined).started).not.toContain('lunch-pizza')
        expect(rotate(300, 12).started).toContain('lunch-pizza')
    })

    it('plays the rare scene now and then, and stamps a miss apart from the played scenes', () => {
        const { started, state } = rotate(600, 15)
        const disco = started.filter((id) => id === 'chief-disco').length
        const chief = started.filter((id) => HQ_SCENES[id].kind === 'chief').length
        expect(disco).toBeGreaterThan(0)
        expect(disco).toBeLessThan(chief / 4)
        expect(Object.keys(state.rolledAt)).toContain('chief-disco')
    })

    it('plays a rare or out-of-hours scene every time it is asked for by name', () => {
        for (const force of ['chief-disco', 'lunch-pizza'] as const) {
            const out = hqStep(hqDirectorStart(), input({ force, hour: 3 }))
            expect(out.plan?.sceneId).toBe(force)
        }
    })
})
