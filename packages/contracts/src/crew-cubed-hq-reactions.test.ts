// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
import { describe, expect, it } from 'vitest'

import { HQ_CAP, HQ_FIDGET_COOLDOWN_MS, HQ_MAX_FIDGETS, HQ_REACTION_ROOM_COOLDOWN_MS, HQ_STINT_MIN_MS, HQ_STINT_SETTLE_MS, hqDirectorStart, hqStep, type HqDirectorInput, type HqDirectorState } from './crew-cubed-hq-director.js'
import { hqFloors } from './crew-cubed-hq-floors.js'
import type { HqDept, HqInput, HqMember, HqStatus } from './crew-cubed-hq-input.js'
import { HQ_AMBIENT_SCENES, hqDeskOf } from './crew-cubed-hq-scenes.js'

const dept = (i: number): HqDept => ({ id: `d${i}`, name: `Dept ${i}`, createdAt: `2026-01-01T00:00:${String(i).padStart(2, '0')}Z` })
const depts = Array.from({ length: 4 }, (_, i) => dept(i))
const members: HqMember[] = Array.from({ length: 24 }, (_, i) => ({ id: `m${i}`, name: `M ${i}`, deptId: depts[i % 4].id, status: 'idle', order: i, picture: null, look: null }))
const hqInput: HqInput = { workspaceName: 'Acme', depts, members, chiefOfStaff: { status: 'idle' }, healthy: true, setId: 'corporate' }
const plane = hqFloors(hqInput)
const view = { x: 0, y: 0, width: plane.width, height: plane.height }
const idle = (): Record<string, HqStatus> => Object.fromEntries(members.map((m) => [m.id, 'idle' as HqStatus]))
const roomOf = (id: string) => hqDeskOf(plane, id)!.room
const T0 = 1_000_000

function input(over: Partial<HqDirectorInput> = {}): HqDirectorInput {
    return { plane, planeKey: 'k', statuses: idle(), healthy: true, handoffs: [], done: [], view, now: T0, seed: 1, cap: HQ_CAP.desktop, ambient: true, reducedMotion: false, shown: false, ...over }
}

// One read with every status as given, no ambient scene, so the next read sees the change.
const seen = (statuses: Record<string, HqStatus>, now = T0, from: HqDirectorState = hqDirectorStart()) => hqStep(from, input({ statuses, now, ambient: false })).state

describe('Crew HQ live reactions', () => {
    it('are not in the ambient rotation', () => {
        for (const id of ['heads-up', 'unblocked', 'stint-stretch'] as const) expect(HQ_AMBIENT_SCENES).not.toContain(id)
    })

    it('turns the neighbours toward a Crew Member who began waiting', () => {
        const out = hqStep(seen(idle()), input({ statuses: { ...idle(), m0: 'waiting' }, now: T0 + 1000 }))
        expect(out.plan?.sceneId).toBe('heads-up')
        expect(out.plan!.cast).toEqual([])
        expect(out.plan!.chimers.length).toBeGreaterThan(0)
        expect(out.plan!.chimers.length).toBeLessThanOrEqual(2)
        expect(out.plan!.chimers).not.toContain('m0')
        for (const id of out.plan!.chimers) expect(roomOf(id)).toBe(roomOf('m0'))
        expect(out.state.playing[0].watch).toEqual({ id: 'm0', status: 'waiting' })
    })

    it('gives a thumbs up when a waiting Crew Member goes back to work', () => {
        const out = hqStep(seen({ ...idle(), m0: 'waiting' }), input({ statuses: { ...idle(), m0: 'working' }, now: T0 + 1000 }))
        expect(out.plan?.sceneId).toBe('unblocked')
    })

    it('does not react to the first read, nor to Crew HQ being shown again', () => {
        expect(hqStep(hqDirectorStart(), input({ statuses: { ...idle(), m0: 'waiting' }, shown: true })).plan?.sceneId).not.toBe('heads-up')
        const state = seen({ ...idle(), m0: 'waiting' })
        expect(hqStep(state, input({ statuses: { ...idle(), m0: 'waiting' }, shown: true, now: T0 + 1000 })).plan?.sceneId).not.toBe('heads-up')
    })

    it('ends when the watched Crew Member stops waiting', () => {
        const first = hqStep(seen(idle()), input({ statuses: { ...idle(), m0: 'waiting' }, now: T0 + 1000 }))
        const next = hqStep(first.state, input({ statuses: idle(), now: T0 + 2000, ambient: false }))
        expect(next.cancel.map((each) => each.id)).toContain(first.plan!.id)
    })

    it('lets a room react once in two minutes', () => {
        const first = hqStep(seen(idle()), input({ statuses: { ...idle(), m0: 'waiting' }, now: T0 + 1000 }))
        const done = hqStep(first.state, input({ statuses: { ...idle(), m0: 'waiting' }, done: [first.plan!.id], now: T0 + 5000, ambient: false })).state
        const again = { ...idle(), m0: 'waiting' as HqStatus, m4: 'waiting' as HqStatus }
        expect(hqStep(done, input({ statuses: again, now: T0 + 10_000 })).plan?.sceneId).not.toBe('heads-up')
        const later = seen({ ...idle(), m0: 'waiting' }, T0 + HQ_REACTION_ROOM_COOLDOWN_MS, done)
        expect(hqStep(later, input({ statuses: again, now: T0 + HQ_REACTION_ROOM_COOLDOWN_MS + 2000 })).plan?.sceneId).toBe('heads-up')
    })

    it('ignores a change made while Crew HQ was hidden', () => {
        expect(hqStep(seen(idle()), input({ statuses: { ...idle(), m0: 'waiting' }, shown: true, now: T0 + 1000 })).plan?.sceneId).not.toBe('heads-up')
    })

    it('starts nothing when walk-backs already hold more than the cap', () => {
        expect(hqStep(seen(idle()), input({ statuses: { ...idle(), m0: 'waiting' }, now: T0 + 1000, cap: -1 })).plan).toBeNull()
    })

    it('is dropped, not queued, when the cap is full', () => {
        const full = hqStep(seen(idle()), input({ statuses: { ...idle(), m0: 'waiting' }, now: T0 + 1000, cap: 0 }))
        expect(full.plan).toBeNull()
        expect(hqStep(full.state, input({ statuses: { ...idle(), m0: 'waiting' }, now: T0 + 2000 })).plan?.sceneId).not.toBe('heads-up')
    })
})

describe('Crew HQ stretch after a stint', () => {
    const stint = (minutes: number) => {
        let state = seen({ ...idle(), m0: 'working' }, T0)
        state = seen({ ...idle(), m0: 'working' }, T0 + minutes * 60_000, state)
        return seen(idle(), T0 + minutes * 60_000 + 1000, state)
    }

    it('stretches a few seconds after a long stint ends, not at once', () => {
        const state = stint(HQ_STINT_MIN_MS / 60_000)
        const end = T0 + HQ_STINT_MIN_MS + 1000
        const soon = hqStep(state, input({ now: end + 1000, ambient: false }))
        expect(soon.plan).toBeNull()
        expect(soon.wait).not.toBeNull()
        expect(soon.wait!).toBeLessThanOrEqual(HQ_STINT_SETTLE_MS)
        const out = hqStep(soon.state, input({ now: end + HQ_STINT_SETTLE_MS }))
        expect(out.plan?.sceneId).toBe('stint-stretch')
        expect(out.plan!.cast).toEqual(['m0'])
    })

    it('does nothing after a short stint, or when work starts again before it settles', () => {
        const short = stint(9)
        expect(hqStep(short, input({ now: T0 + 9 * 60_000 + 1000 + HQ_STINT_SETTLE_MS })).plan?.sceneId).not.toBe('stint-stretch')
        const back = seen({ ...idle(), m0: 'working' }, T0 + HQ_STINT_MIN_MS + 2000, stint(HQ_STINT_MIN_MS / 60_000))
        expect(back.stints).toEqual({})
    })

    it('stretches once in fifteen minutes', () => {
        const end = T0 + HQ_STINT_MIN_MS + 1000
        const first = hqStep(stint(HQ_STINT_MIN_MS / 60_000), input({ now: end + HQ_STINT_SETTLE_MS }))
        expect(first.plan?.sceneId).toBe('stint-stretch')
        let state = hqStep(first.state, input({ done: [first.plan!.id], now: end + 20_000, ambient: false })).state
        state = seen({ ...idle(), m0: 'working' }, end + 30_000, state)
        state = seen({ ...idle(), m0: 'working' }, end + 30_000 + HQ_STINT_MIN_MS, state)
        state = seen(idle(), end + 31_000 + HQ_STINT_MIN_MS, state)
        expect(hqStep(state, input({ now: end + 31_000 + HQ_STINT_MIN_MS + HQ_STINT_SETTLE_MS })).plan?.sceneId).not.toBe('stint-stretch')
    })

    it('never holds back an ambient scene while a stint settles', () => {
        const state = stint(HQ_STINT_MIN_MS / 60_000)
        const out = hqStep(state, input({ now: T0 + HQ_STINT_MIN_MS + 2000 }))
        expect(out.plan).not.toBeNull()
        expect(HQ_AMBIENT_SCENES).toContain(out.plan!.sceneId)
    })
})

describe('Crew HQ working fidget', () => {
    const working = (...ids: string[]) => ({ ...idle(), ...Object.fromEntries(ids.map((id) => [id, 'working' as HqStatus])) })
    const allWorking = () => Object.fromEntries(members.map((m) => [m.id, 'working' as HqStatus]))

    it('lets a busy Crew Member fidget at its desk, watched for as long as it works', () => {
        const out = hqStep(seen(allWorking()), input({ statuses: allWorking(), now: T0 + 1000 }))
        expect(out.plan?.sceneId).toBe('fidget')
        expect(out.plan!.cast).toEqual([])
        const actor = out.plan!.parts[0].actor
        expect(out.state.playing[0].watch).toEqual({ id: actor, status: 'working' })
        expect(out.plan!.parts[0].steps.some((step) => step.kind === 'move')).toBe(false)
        const stopped = hqStep(out.state, input({ statuses: { ...allWorking(), [actor]: 'idle' }, now: T0 + 2000, ambient: false }))
        expect(stopped.cancel.map((each) => each.id)).toContain(out.plan!.id)
    })

    it('keeps at most two fidgets at once, each Crew Member once a minute', () => {
        let state = seen(allWorking())
        const actors: string[] = []
        for (let i = 1; i <= 6; i++) {
            const out = hqStep(state, input({ statuses: allWorking(), now: T0 + i * 1000, seed: i }))
            state = out.state
            if (out.plan) actors.push(out.plan.parts[0].actor)
        }
        expect(state.playing.filter((each) => each.sceneId === 'fidget').length).toBeLessThanOrEqual(HQ_MAX_FIDGETS)
        expect(actors.length).toBe(HQ_MAX_FIDGETS)
        const done = hqStep(state, input({ statuses: allWorking(), now: T0 + 7000, done: state.playing.map((each) => each.id), ambient: false })).state
        const again = hqStep(done, input({ statuses: { ...idle(), [actors[0]]: 'working' }, now: T0 + 8000, ambient: true }))
        expect(again.plan?.sceneId === 'fidget' && again.plan.parts[0].actor === actors[0]).toBe(false)
        const later = hqStep(done, input({ statuses: { ...allWorking() }, now: T0 + 7000 + HQ_FIDGET_COOLDOWN_MS + 1000 }))
        expect(later.plan?.sceneId).toBe('fidget')
    })

    it('gives way to the ambient scenes and keeps room in the cap', () => {
        const mixed = hqStep(seen(working('m0', 'm1')), input({ statuses: working('m0', 'm1'), now: T0 + 1000 }))
        expect(mixed.plan).not.toBeNull()
        expect(mixed.plan!.sceneId).not.toBe('fidget')
        expect(hqStep(seen(allWorking()), input({ statuses: allWorking(), now: T0 + 1000, cap: 3 })).plan).toBeNull()
    })

    it('asks again while only busy Crew Members are on screen', () => {
        expect(hqStep(seen(allWorking()), input({ statuses: allWorking(), now: T0 + 1000 })).wait).not.toBeNull()
    })
})

describe('Crew HQ fidget and the other runs', () => {
    it('keeps a fidgeting Crew Member out of other scenes while its fidget walks back', () => {
        const working = { ...idle(), m0: 'working' as HqStatus }
        let state = seen(working)
        let fidget = null as ReturnType<typeof hqStep>['plan']
        for (let i = 1; i < 40 && !fidget; i++) {
            const out = hqStep(state, input({ statuses: working, now: T0 + i * 1000, seed: i }))
            state = out.state
            if (out.plan?.sceneId === 'fidget' && out.state.playing.some((each) => each.watch?.id === 'm0')) fidget = out.plan
            else if (out.plan) state = hqStep(state, input({ statuses: working, done: [out.plan.id], now: T0 + i * 1000 + 1, ambient: false })).state
        }
        expect(fidget).not.toBeNull()
        for (let seed = 1; seed < 30; seed++) {
            const out = hqStep(state, input({ statuses: idle(), now: T0 + 60_000, demo: true, seed }))
            expect(out.plan?.cast ?? []).not.toContain('m0')
            expect(out.plan?.chimers ?? []).not.toContain('m0')
        }
    })
})
