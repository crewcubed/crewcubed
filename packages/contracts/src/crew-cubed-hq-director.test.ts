import { describe, expect, it } from 'vitest'

import { HQ_AMBIENT_GAP_MS, HQ_CAP, HQ_MAX_PULSES, hqDirectorStart, hqStep, type HqDirectorInput, type HqDirectorState } from './crew-cubed-hq-director.js'
import { hqFloors } from './crew-cubed-hq-floors.js'
import type { HqDept, HqInput, HqMember, HqStatus } from './crew-cubed-hq-input.js'
import { HQ_AMBIENT_SCENES, HQ_HOME_ONLY_SCENES, HQ_SCENES, type HqSceneId } from './crew-cubed-hq-scenes.js'

const dept = (i: number, name = `Dept ${i}`): HqDept => ({ id: `d${i}`, name, createdAt: `2026-01-01T00:00:${String(i).padStart(2, '0')}Z` })
const member = (i: number, deptId: string): HqMember => ({ id: `m${i}`, name: `M ${i}`, deptId, status: 'idle', order: i, picture: null, look: null })

function building(memberCount = 40, deptCount = 4, executive = false) {
    const depts = [...Array.from({ length: deptCount }, (_, i) => dept(i)), ...(executive ? [dept(9, 'Crew HQ')] : [])]
    const members = Array.from({ length: memberCount }, (_, i) => member(i, depts[i % depts.length].id))
    const input: HqInput = { workspaceName: 'Acme', depts, members, chiefOfStaff: { status: 'idle' }, healthy: true, setId: 'corporate' }
    return hqFloors(input)
}

const plane = building()
const everything = { x: 0, y: 0, width: plane.width, height: plane.height }
const idle = (p = plane): Record<string, HqStatus> => Object.fromEntries(p.floors.flatMap((floor) => floor.rooms.flatMap((room) => room.desks.flatMap((desk) => (desk.memberId ? [[desk.memberId, 'idle' as HqStatus]] : [])))))

function input(over: Partial<HqDirectorInput> = {}): HqDirectorInput {
    return { plane, planeKey: 'k', statuses: idle(), healthy: true, handoffs: [], done: [], view: everything, now: 1_000_000, seed: 1, cap: HQ_CAP.desktop, ambient: true, reducedMotion: false, shown: false, ...over }
}

// Steps the director the way the stage does, with a new seed each time.
function run(times: number, over: Partial<HqDirectorInput> = {}, from: HqDirectorState = hqDirectorStart()) {
    let state = from
    const plans = []
    for (let i = 0; i < times; i++) {
        const out = hqStep(state, input({ seed: i + 1, now: 1_000_000 + i * 1000, ...over }))
        state = out.state
        if (out.plan) plans.push(out.plan)
    }
    return { state, plans }
}

const moversOf = (state: HqDirectorState) => state.playing.reduce((sum, each) => sum + each.movers, 0)

describe('hqStep', () => {
    it('never goes over the cap: 10, 5 on battery, 6 on the phone', () => {
        for (const cap of [HQ_CAP.desktop, HQ_CAP.battery, HQ_CAP.phone]) {
            const { state, plans } = run(40, { cap, demo: true })
            expect(plans.length).toBeGreaterThan(1)
            expect(moversOf(state)).toBeLessThanOrEqual(cap)
        }
    })

    it('gives the same plan for the same seed', () => {
        const a = hqStep(hqDirectorStart(), input({ seed: 7 }))
        const b = hqStep(hqDirectorStart(), input({ seed: 7 }))
        expect(a.plan).toEqual(b.plan)
        expect(a.wait).toBe(b.wait)
        expect(a.wait).toBeGreaterThanOrEqual(4000)
        expect(a.wait).toBeLessThan(8000)
    })

    it('starts a scene only in a room on screen, and waits for nothing when no idle one is on screen', () => {
        const out = hqStep(hqDirectorStart(), input({ view: null }))
        expect(out.plan).toBeNull()
        expect(out.wait).toBeNull()
    })

    it('casts only idle Crew Members', () => {
        const statuses = Object.fromEntries(Object.keys(idle()).map((id, i) => [id, (i % 3 === 0 ? 'idle' : 'working') as HqStatus]))
        const { plans } = run(30, { statuses, demo: true })
        for (const plan of plans) for (const id of plan.cast) expect(statuses[id]).toBe('idle')
    })

    it('walks a scene back when one of its cast stops being idle, and keeps it counted until done', () => {
        const first = hqStep(hqDirectorStart(), input())
        const plan = first.plan!
        const statuses = { ...idle(), [plan.cast[0]]: 'working' as HqStatus }
        const next = hqStep(first.state, input({ statuses, now: 1_001_000 }))
        expect(next.cancel).toEqual([{ id: plan.id, walkBack: true }])
        expect(next.state.playing.find((each) => each.id === plan.id)?.ending).toBe(true)
        const done = hqStep(next.state, input({ statuses, now: 1_002_000, done: [plan.id] }))
        expect(done.state.playing.some((each) => each.id === plan.id)).toBe(false)
    })

    it('ends everything at once when the data is not healthy, and a repeated healthy push ends nothing', () => {
        const first = hqStep(hqDirectorStart(), input())
        expect(hqStep(first.state, input({ now: 1_000_500 })).cancel).toEqual([])
        const sick = hqStep(first.state, input({ healthy: false, now: 1_000_500 }))
        expect(sick.cancel).toEqual([{ id: first.plan!.id, walkBack: false }])
        expect(sick.plan).toBeNull()
    })

    it('returns no plan and no pulse under reduced motion, and shows a still folder for a hand-off', () => {
        const statuses = { ...idle(), m0: 'waiting' as HqStatus }
        const first = hqStep(hqDirectorStart(), input({ reducedMotion: true }))
        const out = hqStep(first.state, input({ reducedMotion: true, statuses, shown: true, handoffs: [{ key: 'h', fromAgentId: 'm1', fromName: 'M 1', toAgentId: 'm2', at: new Date(1_000_000).toISOString() }] }))
        expect(out.plan).toBeNull()
        expect(out.pulses).toEqual([])
        expect(out.folders).toEqual(['m2'])
    })

    it('pulses at most six badges, when a hand goes up and when the view is shown again', () => {
        const first = hqStep(hqDirectorStart(), input({ ambient: false }))
        const statuses = Object.fromEntries(Object.keys(idle()).map((id) => [id, 'waiting' as HqStatus]))
        const out = hqStep(first.state, input({ statuses, ambient: false, now: 1_000_100 }))
        expect(out.pulses).toHaveLength(HQ_MAX_PULSES)
        expect(hqStep(out.state, input({ statuses, ambient: false, now: 1_000_200 })).pulses).toEqual([])
        expect(hqStep(out.state, input({ statuses, ambient: false, now: 1_010_000, shown: true })).pulses).toHaveLength(HQ_MAX_PULSES)
    })

    it('plays a hand-off first, carried by an idle sender, and ends the newest ambient scene to make room', () => {
        const full = run(30, { cap: 4, demo: true }).state
        const at = new Date(1_040_000).toISOString()
        const busy = full.playing.flatMap((each) => each.cast)
        const sender = Object.keys(idle()).find((id) => !busy.includes(id))!
        const receiver = Object.keys(idle()).find((id) => id !== sender && !busy.includes(id))!
        const out = hqStep(full, input({ cap: 4, now: 1_040_000, handoffs: [{ key: 'h1', fromAgentId: sender, fromName: 'x', toAgentId: receiver, at }] }))
        expect(moversOf(full)).toBeGreaterThanOrEqual(3)
        if (moversOf(full) >= 4) {
            expect(out.plan).toBeNull()
            expect(out.cancel.filter((each) => each.walkBack)).toHaveLength(1)
            expect(out.state.pending.map((each) => each.key)).toEqual(['h1'])
        }
        const ended = out.state.playing.filter((each) => each.ending).map((each) => each.id)
        const next = hqStep(out.state, input({ cap: 4, now: 1_041_000, done: ended }))
        const plan = out.plan ?? next.plan
        expect(plan?.sceneId).toBe('handoff')
        expect(plan?.cast).toEqual([sender])
    })

    it('sends a courier when the sender is busy, and drops a hand-off older than two minutes', () => {
        const statuses = { ...idle(), m1: 'working' as HqStatus }
        const fresh = hqStep(hqDirectorStart(), input({ statuses, ambient: false, handoffs: [{ key: 'h', fromAgentId: 'm1', fromName: 'M 1', toAgentId: 'm2', at: new Date(1_000_000).toISOString() }] }))
        expect(fresh.plan?.sceneId).toBe('handoff-courier')
        const stale = hqStep(hqDirectorStart(), input({ ambient: false, handoffs: [{ key: 'h', fromAgentId: 'm1', fromName: 'M 1', toAgentId: 'm2', at: new Date(1_000_000 - 121_000).toISOString() }] }))
        expect(stale.plan).toBeNull()
        expect(stale.state.pending).toEqual([])
    })

    it('shows a still folder when the receiver desk is off screen', () => {
        const lobbyOnly = { x: 0, y: plane.floors.at(-1)!.top, width: plane.width, height: 120 }
        const out = hqStep(hqDirectorStart(), input({ view: lobbyOnly, handoffs: [{ key: 'h', fromAgentId: null, fromName: 'X', toAgentId: 'm2', at: new Date(1_000_000).toISOString() }] }))
        expect(out.plan).toBeNull()
        expect(out.folders).toEqual(['m2'])
    })

    it('does not start a second elevator scene while the elevator is in use', () => {
        const office = building(40, 4, true)
        const statuses = idle(office)
        const view = { x: 0, y: 0, width: office.width, height: office.height }
        const first = hqStep(hqDirectorStart(), { ...input({ plane: office, statuses, view }), force: 'conference' })
        expect(first.plan?.elevator).toBe(true)
        const second = hqStep(first.state, { ...input({ plane: office, statuses, view, now: 1_001_000 }), demo: true })
        expect(second.plan?.elevator ?? false).toBe(false)
    })

    it("lets the guest's room chime in on Chief's walkabout", () => {
        const office = building(40, 4, true)
        const statuses = idle(office)
        const view = { x: 0, y: 0, width: office.width, height: office.height }
        const out = hqStep(hqDirectorStart(), { ...input({ plane: office, statuses, view }), force: 'chief-walkabout' })
        expect(out.plan?.sceneId).toBe('chief-walkabout')
        expect(out.plan!.chimers.length).toBeGreaterThan(0)
        expect(out.plan!.chimers.every((id) => !out.plan!.cast.includes(id))).toBe(true)
    })

    it('invites guests by rank: the Executive Suite first, at most two', () => {
        const office = building(40, 4, true)
        const statuses = idle(office)
        const view = { x: 0, y: 0, width: office.width, height: office.height }
        const executive = new Set(office.floors.find((floor) => floor.kind === 'executive')!.rooms.flatMap((room) => room.desks.flatMap((desk) => (desk.memberId ? [desk.memberId] : []))))
        const out = hqStep(hqDirectorStart(), { ...input({ plane: office, statuses, view }), force: 'conference' })
        const guests = out.plan!.cast.filter((id) => id !== office.chief!.id)
        expect(guests).toHaveLength(2)
        for (const id of guests) expect(executive.has(id)).toBe(true)
    })

    it('ranks guests by recent work, then the pinned Crew Members, then desk order', () => {
        const statuses = idle()
        const conference = (over: Partial<HqDirectorInput>, from = hqDirectorStart()) => hqStep(from, { ...input({ statuses, ...over }), force: 'conference' }).plan!.cast.filter((id) => id !== plane.chief!.id)
        const byOrder = conference({})
        expect(byOrder).toHaveLength(2)
        const pinned = ['m37', 'm38']
        expect(new Set(conference({ pinned }))).toEqual(new Set(pinned))
        const worked = hqStep(hqDirectorStart(), input({ statuses: { ...statuses, m20: 'working' }, ambient: false })).state
        const guests = conference({ pinned, now: 1_000_500 }, worked)
        expect(guests).toContain('m20')
        expect(guests.filter((id) => pinned.includes(id))).toHaveLength(1)
    })

    it('keeps Chief at his desk for a third of his time away after a roam', () => {
        const office = building(4, 1)
        const statuses = idle(office)
        const first = hqStep(hqDirectorStart(), { ...input({ plane: office, statuses, view: everything }), force: 'chief-balcony' })
        expect(first.plan?.cast).toContain(office.chief!.id)
        const back = hqStep(first.state, input({ plane: office, statuses, now: 1_030_000, done: [first.plan!.id] }))
        expect(back.state.chiefDeskUntil).toBe(1_040_000)
        expect(HQ_SCENES[back.plan?.sceneId ?? 'desk-chat'].kind).not.toBe('chief')
    })

    it('starts no ambient scene while the window is behind another', () => {
        const out = hqStep(hqDirectorStart(), input({ ambient: false }))
        expect(out.plan).toBeNull()
        expect(out.wait).toBeNull()
    })

    it('ends every scene at once when the plane changes', () => {
        const first = hqStep(hqDirectorStart(), input())
        const out = hqStep(first.state, input({ planeKey: 'other', now: 1_000_100 }))
        expect(out.cancel).toContainEqual({ id: first.plan!.id, walkBack: false })
    })

    it('leaves a calm gap between two ambient scenes, however often it is asked', () => {
        const first = hqStep(hqDirectorStart(), input())
        expect(first.plan).not.toBeNull()
        expect(hqStep(first.state, input({ now: 1_001_000, seed: 2 })).plan).toBeNull()
        expect(hqStep(first.state, input({ now: 1_000_000 + HQ_AMBIENT_GAP_MS, seed: 2 })).plan).not.toBeNull()
    })

    it('walks a confirmed new hire in from the lobby door before any ambient scene', () => {
        const out = hqStep(hqDirectorStart(), input({ hires: ['m3'] }))
        expect(out.plan?.sceneId).toBe('new-hire')
        expect(out.plan?.cast).toEqual(['m3'])
        expect(out.plan?.parts[0].steps[0]).toMatchObject({ kind: 'appear' })
        expect(hqStep(hqDirectorStart(), input({ hires: ['m3'], reducedMotion: true })).plan).toBeNull()
    })

    it('never plays two plans with the same extra at once', () => {
        const { state } = run(60, { demo: true })
        const extras = state.playing.flatMap((each) => each.extras)
        expect(new Set(extras).size).toBe(extras.length)
    })

    it('keeps bystanders who chime in under the cap and out of other casts', () => {
        const { state, plans } = run(60, { demo: true })
        expect(moversOf(state)).toBeLessThanOrEqual(HQ_CAP.desktop)
        expect(plans.some((plan) => plan.chimers.length > 0)).toBe(true)
        const busy = state.playing.flatMap((each) => [...each.cast, ...each.chimers])
        expect(new Set(busy).size).toBe(busy.length)
    })

    // Every plan finishes before the next ask, and time moves past Chief's desk time and the cool-downs.
    function rotate(times: number) {
        let state = hqDirectorStart()
        const started: HqSceneId[] = []
        let now = 1_000_000
        for (let i = 0; i < times; i++) {
            const out = hqStep(state, input({ seed: i + 1, now, done: state.playing.map((each) => each.id) }))
            state = out.state
            if (out.plan) started.push(out.plan.sceneId)
            now += 30_000
        }
        return started
    }

    // Rare scenes and scenes tied to an hour are left out of the turn on purpose (crew-cubed-hq-hours.test.ts).
    const everyTime = (id: HqSceneId) => HQ_SCENES[id].rarity === undefined && !HQ_SCENES[id].hours

    it('plays every Chief scene in turn, chief-tv included, before any comes back', () => {
        const chiefScenes = HQ_AMBIENT_SCENES.filter((id) => HQ_SCENES[id].kind === 'chief' && everyTime(id) && !HQ_HOME_ONLY_SCENES.includes(id))
        const played = rotate(200).filter((id) => HQ_SCENES[id].kind === 'chief' && everyTime(id))
        expect(played.length).toBeGreaterThanOrEqual(chiefScenes.length)
        expect(new Set(played.slice(0, chiefScenes.length))).toEqual(new Set(chiefScenes))
        expect(played).toContain('chief-tv')
    })

    it('starts the one-person scenes on their own, not only when asked', () => {
        const solo = HQ_AMBIENT_SCENES.filter((id) => HQ_SCENES[id].kind === 'solo' && !HQ_HOME_ONLY_SCENES.includes(id))
        const played = new Set(rotate(200))
        for (const id of solo) expect(played).toContain(id)
    })

    it('frees a roaming Chief for a Chief scene asked by name, then starts it', () => {
        const office = building(4, 1)
        const statuses = idle(office)
        const roaming = hqStep(hqDirectorStart(), { ...input({ plane: office, statuses, view: everything }), force: 'chief-balcony' })
        expect(roaming.plan?.sceneId).toBe('chief-balcony')
        const asked = hqStep(roaming.state, { ...input({ plane: office, statuses, view: everything, now: 1_005_000 }), force: 'chief-tv' })
        expect(asked.plan).toBeNull()
        expect(asked.cancel).toEqual([{ id: roaming.plan!.id, walkBack: true }])
        const back = hqStep(asked.state, { ...input({ plane: office, statuses, view: everything, now: 1_010_000, done: [roaming.plan!.id] }), force: 'chief-tv' })
        expect(back.plan?.sceneId).toBe('chief-tv')
        expect(back.plan?.cast).toContain(office.chief!.id)
    })
})
