// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
// The scene library as data (docs/crew-cubed/crew-hq.md, "Scenes"), and the planner that turns a scene
// and its cast into a plan: every walk resolved to moves along the walkway and rides in the elevator.
// First cut: seven ambient scenes and the hand-off. No scene shows words, a task or a message.

import type { HqPlane, HqRoom } from './crew-cubed-hq-floors.js'
import type { HqPose, HqProp } from './crew-cubed-hq-poses.js'
import type { HqActivity, HqCoreSpot } from './crew-cubed-hq-set.js'
import type { HqBubble } from './crew-cubed-hq-emoji.js'

export type HqSceneId = 'desk-chat' | 'coffee' | 'sticky-note' | 'chief-putt' | 'chief-lift' | 'chief-balcony' | 'conference' | 'handoff' | 'handoff-courier'
export type { HqBubble } from './crew-cubed-hq-emoji.js'
export type HqRole = 'a' | 'b' | 'chief' | 'guest-1' | 'guest-2' | 'courier' | 'ball'
export type HqExtra = 'courier' | 'ball'

// `where` names the room the spot is in: the breakroom of the actor's own floor, Chief's Office or the lobby.
type Target = { at: 'home' } | { at: 'visitor'; of: HqRole } | { at: 'spot'; kind: HqActivity | HqCoreSpot; where: 'breakroom' | 'chiefs-office' | 'lobby'; index?: number; dx?: number }

// One bubble, or a few for the seeded pick to choose from.
type Bubbles = HqBubble | readonly HqBubble[]

type SceneStep =
    | { do: 'walk'; to: Target }
    | { do: 'appear'; at: Target }
    | { do: 'pose'; pose: HqPose; ms: number; swings?: number; bubble?: Bubbles }
    | { do: 'emote'; bubble: Bubbles; ms: number }
    | { do: 'wait'; ms: number; jitter?: boolean }
    | { do: 'prop'; where: 'hand' | 'back'; prop: HqProp | readonly HqProp[] | null; on?: HqRole }
    | { do: 'give'; prop: HqProp; to: HqRole }
    | { do: 'desk-folder'; of: HqRole }
    | { do: 'signal'; cue: string }
    | { do: 'await'; cue: string }

// `kind`: who is cast. `floor`: a and b, idle, on one floor. `chief`: Chief, idle, with guests from
// anywhere. `event`: cast by the event itself.
export type HqScene = { id: HqSceneId; ambient: boolean; kind: 'floor' | 'chief' | 'event'; guests: { min: number; max: number }; parts: Partial<Record<HqRole, readonly SceneStep[]>> }

const home: Target = { at: 'home' }
const visitorOf = (of: HqRole): Target => ({ at: 'visitor', of })
const office = (kind: HqActivity, index = 0, dx = 0): Target => ({ at: 'spot', kind, where: 'chiefs-office', index, dx })
const walk = (to: Target): SceneStep => ({ do: 'walk', to })
const pose = (name: HqPose, ms: number, extra: { swings?: number; bubble?: Bubbles } = {}): SceneStep => ({ do: 'pose', pose: name, ms, ...extra })
const emote = (bubble: Bubbles, ms = 1100): SceneStep => ({ do: 'emote', bubble, ms })
// A back-and-forth of `beats` bubbles between two actors: each side shows its bubble on its own beats and
// waits through the other's, the waits shorter than a bubble so the two overlap, every time jittered by
// the seeded pick (`planned` below). `first`: whether this side opens.
const banter = (beats: number, mine: Bubbles, first: boolean): SceneStep[] =>
    Array.from({ length: beats }, (_, beat): SceneStep => (beat % 2 === 0) === first ? emote(mine) : { do: 'wait', ms: 650, jitter: true })
const signal = (cue: string): SceneStep => ({ do: 'signal', cue })
const wait = (cue: string): SceneStep => ({ do: 'await', cue })
const hold = (prop: HqProp | readonly HqProp[] | null, on?: HqRole): SceneStep => ({ do: 'prop', where: 'hand', prop, on })

const putt = (n: number): SceneStep[] => [pose('putt', 900, { bubble: n === 1 ? 'golf' : 'sneaky' }), signal(`putt-${n}`), wait(`rolled-${n}`), pose('celebrate', 1000, { bubble: n === 1 ? ['party', 'fire'] : ['party', 'hundred', 'trophy'] })]
const roll = (n: number): SceneStep[] => [{ do: 'appear', at: office('putting-green', 0, 14) }, wait(`putt-${n}`), walk(office('putting-green', 0, 74)), signal(`rolled-${n}`)]
const cheer = (n: number): SceneStep[] => [wait(`rolled-${n}`), pose('celebrate', 900, { bubble: n === 1 ? ['clap', 'thumbs-up'] : ['clap', 'high-five', 'shocked'] })]

export const HQ_SCENES: Record<HqSceneId, HqScene> = {
    'desk-chat': {
        id: 'desk-chat',
        ambient: true,
        kind: 'floor',
        guests: { min: 0, max: 0 },
        parts: {
            a: [walk(visitorOf('b')), signal('arrived'), pose('talk', 1800, { swings: 3, bubble: ['idea', 'wave', 'chart-up'] }), ...banter(4, ['idea', 'question', 'mind-blown', 'fire', 'chart-up'], false), wait('laughed'), pose('talk', 700, { bubble: ['high-five', 'thumbs-up'] }), walk(home)],
            b: [wait('arrived'), pose('sit-idle', 1200, { bubble: ['wave', 'sneaky'] }), ...banter(4, ['laugh', 'thumbs-up', 'mind-blown', 'clap', 'shocked'], true), signal('laughed')],
        },
    },
    coffee: {
        id: 'coffee',
        ambient: true,
        kind: 'floor',
        guests: { min: 0, max: 0 },
        parts: {
            a: [walk({ at: 'spot', kind: 'coffee-machine', where: 'breakroom' }), pose('stand', 1200, { bubble: 'coffee' }), hold('mug'), walk(visitorOf('b')), signal('arrived'), wait('stood'), { do: 'give', prop: 'mug', to: 'b' }, signal('given'), pose('talk', 1000, { swings: 1, bubble: ['laugh', 'wave'] }), ...banter(3, ['coffee', 'laugh', 'sparkles'], false), walk(home)],
            b: [wait('arrived'), pose('stand', 300), signal('stood'), wait('given'), pose('sip', 1600, { bubble: ['heart', 'coffee'] }), ...banter(3, ['heart', 'thumbs-up', 'laugh'], true), pose('stand', 300)],
        },
    },
    'sticky-note': {
        id: 'sticky-note',
        ambient: true,
        kind: 'floor',
        guests: { min: 0, max: 0 },
        parts: {
            a: [walk(visitorOf('b')), emote('sneaky', 800), pose('carry', 700, { bubble: 'note' }), { do: 'prop', where: 'back', prop: 'sticky-note', on: 'b' }, signal('stuck'), walk(home), pose('celebrate', 1200, { bubble: ['prank-grin', 'laugh'] }), emote('laugh', 900)],
            b: [wait('stuck'), { do: 'wait', ms: 600 }, pose('stand', 300), walk({ at: 'spot', kind: 'water-cooler', where: 'breakroom' }), pose('sip', 1400), walk(home), pose('groan', 1400, { bubble: ['shocked', 'steam'] }), emote(['steam', 'eye-roll'], 1000), { do: 'prop', where: 'back', prop: null }],
        },
    },
    'chief-putt': {
        id: 'chief-putt',
        ambient: true,
        kind: 'chief',
        guests: { min: 0, max: 1 },
        parts: {
            chief: [walk(office('putting-green')), hold('golf-club'), ...putt(1), ...putt(2), hold(null), walk(home)],
            ball: [...roll(1), ...roll(2)],
            'guest-1': [walk(office('putting-green', 0, -44)), ...cheer(1), ...cheer(2), walk(home)],
        },
    },
    'chief-lift': {
        id: 'chief-lift',
        ambient: true,
        kind: 'chief',
        guests: { min: 0, max: 1 },
        parts: {
            chief: [walk(office('weight-bench')), hold('dumbbell'), pose('lift', 2400, { swings: 4, bubble: 'muscle' }), pose('stand', 600, { bubble: ['sweat', 'fire'] }), pose('lift', 1800, { swings: 3, bubble: ['muscle', 'hundred'] }), hold(null), walk(home)],
            'guest-1': [walk(office('weight-bench', 0, -40)), hold('dumbbell'), pose('lift', 1800, { swings: 3, bubble: 'sweat' }), pose('celebrate', 900, { bubble: ['muscle', 'clap'] }), pose('lift', 1800, { swings: 3 }), hold(null), walk(home)],
        },
    },
    'chief-balcony': {
        id: 'chief-balcony',
        ambient: true,
        kind: 'chief',
        guests: { min: 0, max: 1 },
        parts: {
            chief: [walk(office('balcony-rail')), hold(['cigar', 'can']), pose('sip', 1500, { bubble: ['smoke', 'sparkles'] }), pose('stand', 2600, { bubble: ['idea', 'money-bag'] }), ...banter(3, ['laugh', 'idea', 'sparkles'], false), pose('sip', 1500), { do: 'wait', ms: 1500 }, hold(null), walk(home)],
            'guest-1': [walk(office('balcony-rail', 0, -44)), hold('can'), pose('sip', 1500, { bubble: 'can' }), pose('talk', 2000, { swings: 2, bubble: ['laugh', 'wave'] }), ...banter(3, ['thumbs-up', 'laugh', 'heart'], true), pose('sip', 1500), hold(null), walk(home)],
        },
    },
    conference: {
        id: 'conference',
        ambient: true,
        kind: 'chief',
        guests: { min: 2, max: 2 },
        parts: {
            chief: [walk(office('conference-chair', 0)), pose('sit-idle', 300), wait('seated-1'), wait('seated-2'), pose('sit-talk', 1800, { swings: 3, bubble: ['idea', 'chart-up'] }), signal('opened'), wait('answered'), pose('sit-talk', 1200, { swings: 2, bubble: ['money-bag', 'handshake'] }), ...banter(3, ['thumbs-up', 'chart-up', 'check'], true), signal('closed'), walk(home)],
            'guest-1': [walk(office('conference-chair', 2)), pose('sit-idle', 300), signal('seated-1'), wait('opened'), pose('sit-talk', 1500, { swings: 2, bubble: ['question', 'idea'] }), signal('asked'), ...banter(3, ['thumbs-up', 'money-bag', 'clap'], false), wait('closed'), walk(home)],
            'guest-2': [walk(office('conference-chair', 3)), pose('sit-idle', 300), signal('seated-2'), wait('asked'), pose('sit-talk', 1500, { swings: 2, bubble: ['idea', 'chart-up'] }), signal('answered'), emote(['thumbs-up', 'mind-blown'], 900), wait('closed'), walk(home)],
        },
    },
    handoff: {
        id: 'handoff',
        ambient: false,
        kind: 'event',
        guests: { min: 0, max: 0 },
        parts: {
            a: [hold('folder'), walk(visitorOf('b')), pose('carry', 600), hold(null), { do: 'desk-folder', of: 'b' }, pose('talk', 800, { bubble: ['handshake', 'check'] }), walk(home)],
        },
    },
    'handoff-courier': {
        id: 'handoff-courier',
        ambient: false,
        kind: 'event',
        guests: { min: 0, max: 0 },
        parts: {
            courier: [{ do: 'appear', at: { at: 'spot', kind: 'mail-desk', where: 'lobby' } }, hold('folder'), walk(visitorOf('b')), pose('carry', 600), hold(null), { do: 'desk-folder', of: 'b' }, walk({ at: 'spot', kind: 'mail-desk', where: 'lobby' })],
        },
    },
}

export const HQ_AMBIENT_SCENES: readonly HqSceneId[] = ['desk-chat', 'coffee', 'sticky-note', 'chief-putt', 'chief-lift', 'chief-balcony', 'conference']

// A place in the plane: `floor` indexes plane.floors; y is where the feet are.
export type HqPoint = { x: number; y: number; floor: number }

export type HqPlanStep =
    | { kind: 'move'; to: HqPoint; ms: number; ride: boolean }
    | { kind: 'appear'; at: HqPoint }
    | { kind: 'pose'; pose: HqPose; ms: number; swings: number; bubble: HqBubble | null }
    | { kind: 'emote'; bubble: HqBubble; ms: number }
    | { kind: 'wait'; ms: number }
    | { kind: 'prop'; where: 'hand' | 'back'; prop: HqProp | null; actor: string }
    | { kind: 'desk-folder'; memberId: string }
    | { kind: 'signal'; cue: string }
    | { kind: 'await'; cue: string }

// `actor`: a Crew Member's id, or `extra:<kind>` for an extra. `home` is where the part starts and ends.
// `cast` holds the Crew Members with a part (the movers besides the extras), not one only visited.
export type HqPlanPart = { actor: string; extra: HqExtra | null; home: HqPoint; steps: HqPlanStep[] }

export type HqPlan = { id: string; sceneId: HqSceneId; ambient: boolean; parts: HqPlanPart[]; elevator: boolean; cast: string[] }

export const hqExtraActor = (extra: HqExtra) => `extra:${extra}`

const WALK_MS_PER_UNIT = 6
const ROLL_MS_PER_UNIT = 5
const DEPTH_STEP_MS = 300
const RIDE_MS = 400
const RIDE_MS_PER_UNIT = 2.5
const STAND_UP_MS = 250

export const hqRoomKey = (floor: number, room: HqRoom) => `${floor}:${room.x}`

export function hqDeskOf(plane: HqPlane, memberId: string): { floor: number; room: HqRoom; seat: HqPoint; visitor: HqPoint } | null {
    for (const [floor, { rooms }] of plane.floors.entries()) {
        for (const room of rooms) {
            const desk = room.desks.find((each) => each.memberId === memberId)
            if (!desk) continue
            const visitor = room.spots.find((spot) => spot.kind === 'desk-visitor' && spot.index === desk.index) ?? room.spots.find((spot) => spot.kind === 'desk-visitor')
            return { floor, room, seat: { x: desk.x, y: desk.y, floor }, visitor: visitor ? { x: visitor.x, y: visitor.y, floor } : { x: desk.x + 24, y: desk.y, floor } }
        }
    }
    return null
}

function spotIn(plane: HqPlane, homeFloor: number, target: Extract<Target, { at: 'spot' }>): HqPoint | null {
    const floorIndex =
        target.where === 'chiefs-office' ? plane.floors.findIndex((floor) => floor.kind === 'chiefs-office')
        : target.where === 'lobby' ? plane.floors.findIndex((floor) => floor.kind === 'lobby')
        : plane.floors[homeFloor]?.rooms.some((room) => room.kind === 'breakroom') ? homeFloor
        : plane.floors.findIndex((floor) => floor.kind === 'lobby')
    const floor = plane.floors[floorIndex]
    if (!floor) return null
    const spots = floor.rooms.flatMap((room) => room.spots)
    const spot = spots.find((each) => each.kind === target.kind && each.index === (target.index ?? 0)) ?? spots.find((each) => each.kind === target.kind) ?? spots.find((each) => each.kind === 'coffee-machine')
    return spot ? { x: spot.x + (target.dx ?? 0), y: spot.y, floor: floorIndex } : null
}

const floorLine = (plane: HqPlane, floor: number) => plane.floors[floor].floorLine
export const hqElevatorX = (plane: HqPlane) => plane.elevator.x + plane.elevator.width / 2

// Walk to the walkway, along it to the elevator, ride, along the walkway, and step to the spot. No
// path-finding: a side view with floors and one elevator needs none.
export function hqRoute(plane: HqPlane, from: HqPoint, to: HqPoint, msPerUnit = WALK_MS_PER_UNIT): (HqPlanStep & { kind: 'move' })[] {
    const moves: (HqPlanStep & { kind: 'move' })[] = []
    let at = from
    const go = (next: HqPoint, ms: number, ride = false) => {
        if (next.x === at.x && next.y === at.y && next.floor === at.floor) return
        moves.push({ kind: 'move', to: next, ms: Math.round(ms), ride })
        at = next
    }
    const walkTo = (x: number) => go({ x, y: at.y, floor: at.floor }, Math.max(200, Math.abs(x - at.x) * msPerUnit))
    go({ x: at.x, y: floorLine(plane, at.floor), floor: at.floor }, DEPTH_STEP_MS)
    if (to.floor !== from.floor) {
        walkTo(hqElevatorX(plane))
        const y = floorLine(plane, to.floor)
        go({ x: at.x, y, floor: to.floor }, RIDE_MS + Math.abs(y - at.y) * RIDE_MS_PER_UNIT, true)
    }
    walkTo(to.x)
    go(to, DEPTH_STEP_MS)
    return moves
}

export type HqCast = Partial<Record<HqRole, string>>

// The plan for a scene and its cast, or null when a part has nowhere to go. `pick` is the seeded
// choice in [0, 1), for scenes with a choice of prop.
export function hqPlanOf(id: string, scene: HqScene, cast: HqCast, plane: HqPlane, pick: () => number): HqPlan | null {
    const choose = (bubble: Bubbles): HqBubble => (typeof bubble === 'string' ? bubble : (bubble[Math.floor(pick() * bubble.length)] ?? bubble[0]!))
    const jittered = (ms: number) => Math.round(ms * (0.8 + 0.4 * pick()))
    const homes = new Map<HqRole, { point: HqPoint; floor: number }>()
    for (const [role, memberId] of Object.entries(cast) as [HqRole, string][]) {
        const desk = hqDeskOf(plane, memberId)
        if (!desk) return null
        homes.set(role, { point: desk.seat, floor: desk.floor })
    }
    const actorOf = (role: HqRole) => (role === 'courier' || role === 'ball' ? hqExtraActor(role) : cast[role])
    const parts: HqPlanPart[] = []
    for (const [role, steps] of Object.entries(scene.parts) as [HqRole, readonly SceneStep[]][]) {
        const extra: HqExtra | null = role === 'courier' || role === 'ball' ? role : null
        const actor = actorOf(role)
        if (!actor) continue
        const own = homes.get(role)
        const appear = steps.find((step) => step.do === 'appear')
        const start = own?.point ?? (appear?.do === 'appear' && appear.at.at === 'spot' ? spotIn(plane, 0, appear.at) : null)
        if (!start) return null
        const resolve = (target: Target): HqPoint | null => {
            if (target.at === 'home') return start
            if (target.at === 'visitor') {
                const of = cast[target.of]
                return of ? (hqDeskOf(plane, of)?.visitor ?? null) : null
            }
            return spotIn(plane, own?.floor ?? start.floor, target)
        }
        let at = start
        const planned: HqPlanStep[] = []
        for (const step of steps) {
            if (step.do === 'walk') {
                const to = resolve(step.to)
                if (!to) return null
                const moves = hqRoute(plane, at, to, extra === 'ball' ? ROLL_MS_PER_UNIT : WALK_MS_PER_UNIT)
                if (moves.length > 0 && !extra && planned.every((each) => each.kind !== 'move')) planned.push({ kind: 'pose', pose: 'stand', ms: STAND_UP_MS, swings: 0, bubble: null })
                planned.push(...moves)
                at = to
            } else if (step.do === 'appear') {
                const to = resolve(step.at)
                if (!to) return null
                planned.push({ kind: 'appear', at: to })
                at = to
            } else if (step.do === 'pose') planned.push({ kind: 'pose', pose: step.pose, ms: step.ms, swings: step.swings ?? 0, bubble: step.bubble ? choose(step.bubble) : null })
            else if (step.do === 'emote') planned.push({ kind: 'emote', bubble: choose(step.bubble), ms: jittered(step.ms) })
            else if (step.do === 'wait') planned.push({ kind: 'wait', ms: step.jitter ? jittered(step.ms) : step.ms })
            else if (step.do === 'prop') {
                const prop = Array.isArray(step.prop) ? (step.prop[Math.floor(pick() * step.prop.length)] ?? null) : (step.prop as HqProp | null)
                const on = step.on ? actorOf(step.on) : actor
                if (on) planned.push({ kind: 'prop', where: step.where, prop, actor: on })
            } else if (step.do === 'give') {
                const to = actorOf(step.to)
                if (to) planned.push({ kind: 'prop', where: 'hand', prop: null, actor }, { kind: 'prop', where: 'hand', prop: step.prop, actor: to })
            } else if (step.do === 'desk-folder') {
                const of = cast[step.of]
                if (of) planned.push({ kind: 'desk-folder', memberId: of })
            } else planned.push({ kind: step.do, cue: step.cue })
        }
        if (!extra && (at.x !== start.x || at.y !== start.y || at.floor !== start.floor)) planned.push(...hqRoute(plane, at, start))
        parts.push({ actor, extra, home: start, steps: planned })
    }
    const members = parts.filter((part) => !part.extra).map((part) => part.actor)
    return { id, sceneId: scene.id, ambient: scene.ambient, parts, elevator: parts.some((part) => part.steps.some((step) => step.kind === 'move' && step.ride)), cast: members }
}
