// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
// The director (docs/crew-cubed/crew-hq.md, "The director"): what happens next, as a pure step over a
// state the stage holds and passes back. It returns at most one plan, the plans to end, the badge
// pulses to start, the still folders to show and how long to wait before asking again. No clock, no
// timer: the time and the seed come in the input.

import { hashText } from './crew-cubed-hash.js'
import { HQ_HANDOFF_MAX_AGE_MS, type HqHandoff } from './crew-cubed-hq-events.js'
import type { HqPlane } from './crew-cubed-hq-floors.js'
import type { HqStatus } from './crew-cubed-hq-input.js'
import { HQ_AMBIENT_SCENES, HQ_SCENES, hqNeighbours, hqPlanOf, hqWithChimers, type HqCast, type HqExtra, type HqPlan, type HqScene, type HqSceneId } from './crew-cubed-hq-scenes.js'

// Movers at once (Jason's answers, 2026-12-14): 10 on the desktop, 5 on battery power, 6 on the phone.
export const HQ_CAP = { desktop: 10, battery: 5, phone: 6 } as const
export const HQ_SCENE_COOLDOWN_MS = 180_000
// Chief is mostly playing (answer 6): his own scenes come back sooner than the others.
export const HQ_CHIEF_SCENE_COOLDOWN_MS = 60_000
export const HQ_MEMBER_COOLDOWN_MS = 60_000
// Two ambient scenes never start closer than this, however often the director is asked.
export const HQ_AMBIENT_GAP_MS = 4_000
export const HQ_PULSE_MS = 1_800
export const HQ_MAX_PULSES = 6
export const HQ_MAX_GUESTS = 2
// A hand-off with no walk (reduced motion, or the receiver off screen) shows a folder on the desk this long.
export const HQ_DESK_FOLDER_MS = 10_000
// Bystanders who chime in on one scene, at most.
export const HQ_MAX_CHIMERS = 2
const KEPT_EVENT_KEYS = 200
// Live reactions (crew-cubed-hq-reactions.ts): a room reacts at most this often.
export const HQ_REACTION_ROOM_COOLDOWN_MS = 120_000
// A stint of work this long, then idle for HQ_STINT_SETTLE_MS, earns a stretch; one per Crew Member
// per HQ_STINT_COOLDOWN_MS.
export const HQ_STINT_MIN_MS = 10 * 60_000
export const HQ_STINT_SETTLE_MS = 5_000
export const HQ_STINT_COOLDOWN_MS = 15 * 60_000
// The working fidget: at most this many at once, each Crew Member at most once in HQ_FIDGET_COOLDOWN_MS,
// and only while this much of the cap stays free for everything else.
export const HQ_MAX_FIDGETS = 2
export const HQ_FIDGET_COOLDOWN_MS = 60_000
const FIDGET_RESERVE = 3

export type HqRect = { x: number; y: number; width: number; height: number }

// `ending`: told to end, its cast walking back; still counted as movers until the stage reports it done.
// `chimers` react from their desks: not ended by their own status, but cast in nothing else meanwhile.
// `watch`: a live reaction's Crew Member (not in the cast); the plan ends when its status moves on from
// `status`, or when a chimer stops being idle.
export type HqPlaying = { id: string; sceneId: HqSceneId; cast: string[]; chimers: string[]; extras: HqExtra[]; movers: number; elevator: boolean; startedAt: number; ending: boolean; watch?: { id: string; status: HqStatus } }

// A new hire waiting to walk in (crew-cubed-hq-events.ts, hqNewHires), from `at` (ms).
export type HqPendingHire = { id: string; at: number }

export type HqDirectorState = {
    playing: HqPlaying[]
    sceneAt: Record<string, number>
    memberAt: Record<string, number>
    played: string[]
    pending: HqHandoff[]
    hires: HqPendingHire[]
    chiefDeskUntil: number
    statuses: Record<string, HqStatus>
    workedAt: Record<string, number>
    pulses: Record<string, number>
    planeKey: string | null
    serial: number
    // Live reactions: when each room last reacted; when each working stint began; stints that ended
    // (idle since) waiting to settle; when each Crew Member last stretched after one.
    roomAt: Record<string, number>
    workingSince: Record<string, number>
    stints: Record<string, number>
    stretchAt: Record<string, number>
    // When a rare scene's roll last missed: it waits out its cooldown again, without holding others back.
    rolledAt: Record<string, number>
    // When each busy Crew Member last fidgeted.
    fidgetAt: Record<string, number>
}

export function hqDirectorStart(): HqDirectorState {
    return { playing: [], sceneAt: {}, memberAt: {}, played: [], pending: [], hires: [], chiefDeskUntil: 0, statuses: {}, workedAt: {}, pulses: {}, planeKey: null, serial: 0, roomAt: {}, workingSince: {}, stints: {}, stretchAt: {}, rolledAt: {}, fidgetAt: {} }
}

// `statuses`: every drawn character, Chief included. `handoffs` and `hires` (new hires to walk in, desktop
// only): new since the last call. `done`: plans
// the player finished (or finished walking back). `view`: the visible part of the plane, null when none.
// `ambient`: false while the window is behind another (no new ambient scene). `shown`: the view was
// just shown again. `pinned`: the Crew Members the customer pinned, the guests' third rank (the desktop
// has none). `force` and `demo` are for captures and measurements only.
export type HqDirectorInput = {
    plane: HqPlane
    planeKey: string
    statuses: Readonly<Record<string, HqStatus>>
    healthy: boolean
    handoffs: readonly HqHandoff[]
    hires?: readonly string[]
    done: readonly string[]
    view: HqRect | null
    now: number
    seed: number
    cap: number
    ambient: boolean
    reducedMotion: boolean
    shown: boolean
    pinned?: readonly string[]
    force?: HqSceneId | null
    demo?: boolean
    // The local hour (0 to 23) of the clock the sky follows; scenes with `hours` wait for it. Without it,
    // no scene with `hours` plays.
    hour?: number
}

export type HqCancel = { id: string; walkBack: boolean }

export type HqDirectorOutput = { state: HqDirectorState; plan: HqPlan | null; cancel: HqCancel[]; pulses: string[]; folders: string[]; wait: number | null }

function random(seed: number): () => number {
    let a = seed >>> 0
    return () => {
        a = (a + 0x6d2b79f5) >>> 0
        let t = a
        t = Math.imul(t ^ (t >>> 15), t | 1)
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
}

function shuffled<T>(items: readonly T[], rng: () => number): T[] {
    const out = [...items]
    for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1))
        ;[out[i], out[j]] = [out[j], out[i]]
    }
    return out
}

type Seat = { floor: number; roomKey: string; onScreen: boolean; executive: boolean; order: number }

function seatsOf(plane: HqPlane, view: HqRect | null): Map<string, Seat> {
    const seats = new Map<string, Seat>()
    let order = 0
    for (const [floor, { rooms, top, height, kind }] of plane.floors.entries()) {
        for (const room of rooms) {
            const onScreen = !!view && room.x < view.x + view.width && room.x + room.width > view.x && top < view.y + view.height && top + height > view.y
            for (const desk of room.desks) if (desk.memberId) seats.set(desk.memberId, { floor, roomKey: `${floor}:${room.x}`, onScreen, executive: kind === 'executive', order: order++ })
        }
    }
    return seats
}

// Whether `hour` falls in [start, end), wrapping past midnight. No hour: never.
export function hqInHours([start, end]: readonly [number, number], hour: number | undefined): boolean {
    if (hour === undefined) return false
    return start < end ? hour >= start && hour < end : hour >= start || hour < end
}

const movers = (playing: readonly HqPlaying[]) => playing.reduce((sum, each) => sum + each.movers, 0)

export function hqStep(previous: HqDirectorState, input: HqDirectorInput): HqDirectorOutput {
    const { plane, statuses, now, cap } = input
    const rng = random(hashText(`${input.seed}`))
    const state: HqDirectorState = { ...previous, playing: [...previous.playing], sceneAt: { ...previous.sceneAt }, memberAt: { ...previous.memberAt }, played: [...previous.played], pending: [...previous.pending], hires: [...(previous.hires ?? [])], workedAt: { ...previous.workedAt }, pulses: {}, roomAt: { ...previous.roomAt }, workingSince: { ...previous.workingSince }, stints: { ...previous.stints }, stretchAt: { ...previous.stretchAt }, rolledAt: { ...previous.rolledAt }, fidgetAt: { ...previous.fidgetAt } }
    const cancel: HqCancel[] = []
    const pulses: string[] = []
    const folders: string[] = []
    const chiefId = plane.chief?.id ?? null
    const seats = seatsOf(plane, input.view)

    for (const id of input.done) {
        const ended = state.playing.find((each) => each.id === id)
        if (!ended) continue
        state.playing = state.playing.filter((each) => each !== ended)
        if (chiefId && ended.cast.includes(chiefId) && HQ_SCENES[ended.sceneId].kind === 'chief') state.chiefDeskUntil = now + (now - ended.startedAt) / 3
    }

    const endAll = () => {
        for (const each of state.playing) cancel.push({ id: each.id, walkBack: false })
        state.playing = []
    }
    if (state.planeKey !== input.planeKey) {
        if (state.planeKey !== null) endAll()
        state.planeKey = input.planeKey
        state.roomAt = {}
        state.stints = {}
        state.workingSince = {}
    }

    const played = new Set(state.played)
    for (const handoff of input.handoffs) if (!played.has(handoff.key) && !state.pending.some((each) => each.key === handoff.key)) state.pending.push(handoff)
    const markPlayed = (key: string) => {
        state.played = [...state.played, key].slice(-KEPT_EVENT_KEYS)
        state.pending = state.pending.filter((each) => each.key !== key)
    }

    const record = () => {
        for (const [id, status] of Object.entries(statuses)) {
            if (status === 'working') {
                state.workedAt[id] = now
                state.workingSince[id] ??= now
                delete state.stints[id]
                continue
            }
            const since = state.workingSince[id]
            delete state.workingSince[id]
            if (status === 'idle' && previous.statuses[id] === 'working' && since !== undefined && now - since >= HQ_STINT_MIN_MS) state.stints[id] = now
            else if (status !== 'idle') delete state.stints[id]
        }
        state.statuses = { ...statuses }
    }

    for (const id of input.hires ?? []) if (!state.hires.some((each) => each.id === id)) state.hires.push({ id, at: now })
    state.hires = state.hires.filter((each) => now - each.at <= HQ_HANDOFF_MAX_AGE_MS)

    if (!input.healthy || input.reducedMotion) {
        endAll()
        if (input.reducedMotion) {
            for (const handoff of state.pending) {
                if (seats.has(handoff.toAgentId)) folders.push(handoff.toAgentId)
                markPlayed(handoff.key)
            }
        }
        record()
        if (input.reducedMotion) {
            state.hires = []
            state.stints = {}
            state.workingSince = {}
        }
        return { state, plan: null, cancel, pulses, folders, wait: null }
    }

    for (const each of state.playing) {
        const holds = each.watch ? statuses[each.watch.id] === each.watch.status && each.chimers.every((id) => statuses[id] === 'idle') : each.cast.every((id) => statuses[id] === 'idle')
        if (each.ending || holds) continue
        each.ending = true
        cancel.push({ id: each.id, walkBack: true })
    }

    let running = 0
    for (const [id, until] of Object.entries(previous.pulses)) {
        if (until <= now) continue
        state.pulses[id] = until
        running++
    }
    for (const [id, status] of Object.entries(statuses)) {
        if (status !== 'waiting' || !seats.get(id)?.onScreen || state.pulses[id]) continue
        const began = previous.statuses[id] !== undefined && previous.statuses[id] !== 'waiting'
        if (!began && !input.shown) continue
        if (running >= HQ_MAX_PULSES) break
        pulses.push(id)
        state.pulses[id] = now + HQ_PULSE_MS
        running++
    }
    record()

    // A watched Crew Member (a fidget's) counts as cast: no other run may drive it while its plan lasts.
    const inCast = new Set(state.playing.flatMap((each) => [...each.cast, ...(each.chimers ?? []), ...(each.watch ? [each.watch.id] : [])]))
    const elevatorBusy = () => state.playing.some((each) => each.elevator)
    const extrasBusy = (plan: HqPlan) => plan.extras.some((extra) => state.playing.some((each) => (each.extras ?? []).includes(extra)))
    // Bystanders near the scene chime in, as many as the cap leaves room for.
    const withChimers = (plan: HqPlan, scene: HqScene, cast: HqCast): HqPlan => {
        const room = cap - movers(state.playing) - plan.parts.length
        if (room <= 0 || !scene.chime) return plan
        const near = shuffled(hqNeighbours(plane, scene, cast).filter((id) => statuses[id] === 'idle' && !inCast.has(id) && seats.get(id)?.onScreen), rng)
        return hqWithChimers(plan, scene, near.slice(0, Math.min(room, HQ_MAX_CHIMERS)), plane, rng)
    }
    const start = (plan: HqPlan, watch?: HqPlaying['watch']): HqPlan => {
        state.serial += 1
        state.playing.push({ id: plan.id, sceneId: plan.sceneId, cast: plan.cast, chimers: plan.chimers, extras: plan.extras, movers: plan.parts.length, elevator: plan.elevator, startedAt: now, ending: false, ...(watch ? { watch } : {}) })
        for (const id of [...plan.cast, ...plan.chimers]) inCast.add(id)
        return plan
    }
    const makeRoom = () => {
        const newest = [...state.playing].reverse().find((each) => !each.ending && HQ_SCENES[each.sceneId].ambient)
        if (!newest) return
        newest.ending = true
        cancel.push({ id: newest.id, walkBack: true })
    }
    const nextId = () => `plan-${state.serial + 1}`
    let plan: HqPlan | null = null

    state.pending = state.pending.filter((each) => now - Date.parse(each.at) <= HQ_HANDOFF_MAX_AGE_MS)
    for (const handoff of [...state.pending]) {
        const seat = seats.get(handoff.toAgentId)
        if (!seat || !seat.onScreen) {
            if (seat) folders.push(handoff.toAgentId)
            markPlayed(handoff.key)
            continue
        }
        if (plan) continue
        const sender = handoff.fromAgentId
        const carries = !!sender && sender !== handoff.toAgentId && statuses[sender] === 'idle' && seats.has(sender) && !inCast.has(sender)
        const scene = HQ_SCENES[carries ? 'handoff' : 'handoff-courier']
        const cast: HqCast = carries ? { a: sender, b: handoff.toAgentId } : { b: handoff.toAgentId }
        const candidate = hqPlanOf(nextId(), scene, cast, plane, rng)
        if (!candidate) {
            markPlayed(handoff.key)
            continue
        }
        if ((candidate.elevator && elevatorBusy()) || extrasBusy(candidate)) continue
        if (movers(state.playing) + candidate.parts.length > cap) {
            makeRoom()
            continue
        }
        markPlayed(handoff.key)
        plan = start(withChimers(candidate, scene, cast))
    }

    // A new hire walks in from the lobby door, if idle and its desk is on screen; otherwise it simply sits there.
    for (const hire of [...state.hires]) {
        if (plan) break
        const drop = () => (state.hires = state.hires.filter((each) => each !== hire))
        if (!seats.get(hire.id)?.onScreen || statuses[hire.id] !== 'idle' || inCast.has(hire.id)) {
            drop()
            continue
        }
        const scene = HQ_SCENES['new-hire']
        const candidate = hqPlanOf(nextId(), scene, { a: hire.id }, plane, rng)
        if (!candidate) {
            drop()
            continue
        }
        if (candidate.elevator && elevatorBusy()) continue
        if (movers(state.playing) + candidate.parts.length > cap) {
            makeRoom()
            continue
        }
        drop()
        plan = start(withChimers(candidate, scene, { a: hire.id }))
    }

    // Live reactions to a real status change (not to Crew HQ being shown again, not to the first read):
    // the idle neighbours of a Crew Member who began waiting look over; of one who went from waiting back
    // to work, a thumbs up. Lowest priority: never makes room, dropped when there is none.
    // `shown`: the statuses changed while Crew HQ was hidden are not news.
    if (!plan && input.ambient && !input.shown) {
        for (const [id, status] of Object.entries(statuses)) {
            const before = previous.statuses[id]
            const sceneId = before === undefined ? null : status === 'waiting' && before !== 'waiting' ? 'heads-up' : status === 'working' && before === 'waiting' ? 'unblocked' : null
            const seat = seats.get(id)
            if (!sceneId || !seat?.onScreen || now - (state.roomAt[seat.roomKey] ?? -Infinity) < HQ_REACTION_ROOM_COOLDOWN_MS) continue
            const scene = HQ_SCENES[sceneId]
            const room = cap - movers(state.playing)
            if (room <= 0) break
            const near = shuffled(hqNeighbours(plane, scene, { a: id }).filter((other) => statuses[other] === 'idle' && !inCast.has(other) && seats.get(other)?.onScreen), rng).slice(0, Math.min(room, HQ_MAX_CHIMERS))
            if (near.length === 0) continue
            const candidate = hqWithChimers({ id: nextId(), sceneId, ambient: false, parts: [], elevator: false, cast: [], chimers: [], extras: [] }, scene, near, plane, rng)
            if (candidate.parts.length === 0) continue
            state.roomAt[seat.roomKey] = now
            plan = start(candidate, { id, status })
            break
        }
    }

    // A stretch after a long stint, once the Crew Member has been idle a few seconds. Never makes room.
    for (const [id, at] of Object.entries(state.stints)) {
        if (plan) break
        if (now - at < HQ_STINT_SETTLE_MS) continue
        delete state.stints[id]
        if (statuses[id] !== 'idle' || inCast.has(id) || !seats.get(id)?.onScreen || !input.ambient) continue
        if (now - (state.stretchAt[id] ?? -Infinity) < HQ_STINT_COOLDOWN_MS) continue
        const candidate = hqPlanOf(nextId(), HQ_SCENES['stint-stretch'], { a: id }, plane, rng)
        if (!candidate || movers(state.playing) + candidate.parts.length > cap) continue
        state.stretchAt[id] = now
        state.memberAt[id] = now
        plan = start(candidate)
    }

    // A Chief's scene asked for by name (crewHqDebug.play) while Chief roams: his current scene ends and
    // he walks back, so the asked one can start once he is free. The stage keeps asking until then.
    const forcedChief = input.force && HQ_SCENES[input.force].kind === 'chief' ? state.playing.find((each) => !each.ending && each.sceneId !== input.force && !!chiefId && each.cast.includes(chiefId) && HQ_SCENES[each.sceneId].ambient) : undefined
    if (forcedChief) {
        forcedChief.ending = true
        cancel.push({ id: forcedChief.id, walkBack: true })
    }

    const calm = now - Math.max(-Infinity, ...Object.values(state.sceneAt)) >= HQ_AMBIENT_GAP_MS
    if (!plan && (input.force || input.demo || (input.ambient && calm)) && state.pending.length === 0 && state.hires.length === 0 && movers(state.playing) < cap) {
        const free = (id: string) => statuses[id] === 'idle' && !inCast.has(id) && seats.has(id) && (input.demo || id === chiefId || now - (state.memberAt[id] ?? -Infinity) >= HQ_MEMBER_COOLDOWN_MS)
        const ready = (id: HqSceneId) => input.demo || input.force === id || now - Math.max(state.sceneAt[id] ?? -Infinity, state.rolledAt[id] ?? -Infinity) >= (HQ_SCENES[id].kind === 'chief' ? HQ_CHIEF_SCENE_COOLDOWN_MS : HQ_SCENE_COOLDOWN_MS)
        const fits = (candidate: HqPlan | null): candidate is HqPlan => !!candidate && movers(state.playing) + candidate.parts.length <= cap && !(candidate.elevator && elevatorBusy()) && !extrasBusy(candidate)
        const chiefFree = !!chiefId && free(chiefId) && !!seats.get(chiefId)?.onScreen && (input.demo || input.force || now >= state.chiefDeskUntil)
        // Least recently played first, ties in a seeded order: a plain shuffle left a scene out of a whole
        // recording (chief-tv, eight Chief's scenes in the 3b recording), the rotation reaches every one.
        const rotation = (kinds: HqScene['kind'][]) =>
            shuffled(HQ_AMBIENT_SCENES.filter((id) => kinds.includes(HQ_SCENES[id].kind)), rng).sort((a, b) => (state.sceneAt[a] ?? -1) - (state.sceneAt[b] ?? -1))
        const scenes = input.force ? [input.force] : [...rotation(['chief']), ...rotation(['floor', 'solo'])]
        const pinned = new Set(input.pinned ?? [])
        const guestsByRank = () =>
            [...seats.entries()]
                .filter(([id]) => id !== chiefId && free(id))
                .sort(([a, seatA], [b, seatB]) => Number(seatB.executive) - Number(seatA.executive) || (state.workedAt[b] ?? 0) - (state.workedAt[a] ?? 0) || Number(pinned.has(b)) - Number(pinned.has(a)) || seatA.order - seatB.order)
                .map(([id]) => id)
        for (const sceneId of scenes) {
            const scene = HQ_SCENES[sceneId]
            if (!scene.ambient || !ready(sceneId)) continue
            if (scene.kind === 'chief' && (!chiefFree || !chiefId)) continue
            if (!input.force && !input.demo) {
                if (scene.hours && !hqInHours(scene.hours, input.hour)) continue
                // Rolled from the scene and the step, not from the plan's pick, so other seeded choices
                // stay as they were.
                if (scene.rarity !== undefined && hashText(`${sceneId}:${state.serial}:${input.seed}`) / 4294967296 >= scene.rarity) {
                    state.rolledAt[sceneId] = now
                    continue
                }
            }
            if (scene.kind === 'chief') {
                if (!chiefFree || !chiefId) continue
                const ranked = guestsByRank()
                const wanted = Math.min(HQ_MAX_GUESTS, scene.guests.max, scene.guests.min + (rng() < 0.5 ? 1 : 0))
                for (let count = Math.min(wanted, ranked.length); count >= scene.guests.min && !plan; count--) {
                    const cast: HqCast = { chief: chiefId }
                    if (count >= 1) cast['guest-1'] = ranked[0]
                    if (count >= 2) cast['guest-2'] = ranked[1]
                    const candidate = hqPlanOf(nextId(), scene, cast, plane, rng)
                    if (fits(candidate)) plan = start(withChimers(candidate, scene, cast))
                }
            } else if (scene.kind === 'floor' || scene.kind === 'solo') {
                const starters = shuffled([...seats.entries()].filter(([id, seat]) => id !== chiefId && seat.onScreen && free(id)), rng).slice(0, 6)
                for (const [a, seat] of starters) {
                    const partner = scene.kind === 'floor' ? shuffled([...seats.entries()].filter(([id, other]) => id !== a && id !== chiefId && other.floor === seat.floor && free(id)), rng)[0] : null
                    if (scene.kind === 'floor' && !partner) continue
                    const cast: HqCast = partner ? { a, b: partner[0] } : { a }
                    const candidate = hqPlanOf(nextId(), scene, cast, plane, rng)
                    if (!fits(candidate)) continue
                    plan = start(withChimers(candidate, scene, cast))
                    break
                }
            }
            if (plan) {
                state.sceneAt[sceneId] = now
                for (const id of plan.cast) state.memberAt[id] = now
                break
            }
        }
    }

    // A busy Crew Member on screen fidgets now and then, after everything else and never in its way.
    const fidgeting = state.playing.filter((each) => each.sceneId === 'fidget').length
    if (!plan && input.ambient && fidgeting < HQ_MAX_FIDGETS && movers(state.playing) + 1 + FIDGET_RESERVE <= cap) {
        const busy = shuffled([...seats.entries()].filter(([id, seat]) => seat.onScreen && statuses[id] === 'working' && !inCast.has(id) && now - (state.fidgetAt[id] ?? -Infinity) >= HQ_FIDGET_COOLDOWN_MS), rng)
        for (const [id] of busy) {
            const candidate = hqPlanOf(nextId(), HQ_SCENES.fidget, { a: id }, plane, rng)
            if (!candidate) continue
            state.fidgetAt[id] = now
            plan = start({ ...candidate, cast: [] }, { id, status: 'working' })
            break
        }
    }

    const idleOnScreen = [...seats.entries()].some(([id, seat]) => seat.onScreen && statuses[id] === 'idle' && !state.playing.some((each) => each.cast.includes(id)))
    const busyOnScreen = [...seats.entries()].some(([id, seat]) => id !== chiefId && seat.onScreen && statuses[id] === 'working')
    const wanted = state.pending.length > 0 || state.hires.length > 0 || (input.ambient && (idleOnScreen || busyOnScreen))
    const settling = Object.values(state.stints).map((at) => Math.max(250, at + HQ_STINT_SETTLE_MS - now))
    const regular = wanted ? (input.demo ? 600 : 4000 + Math.floor(rng() * 4000)) : null
    const wait = settling.length > 0 ? Math.min(regular ?? Infinity, ...settling) : regular
    return { state, plan, cancel, pulses, folders, wait }
}

