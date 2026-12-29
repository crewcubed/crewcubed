// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
// The scene library (docs/crew-cubed/crew-hq.md, "Scenes"): the first cut here, the second in
// crew-cubed-hq-life.ts, both written in the language of crew-cubed-hq-script.ts. And the planner that
// turns a scene and its cast into a plan: every walk resolved to moves along the walkway and rides in
// the elevator, every outcome picked. No scene shows words, a task or a message.

import type { HqBubble } from './crew-cubed-hq-emoji.js'
import type { HqPlane, HqRoom } from './crew-cubed-hq-floors.js'
import { HQ_ACTS_SCENES } from './crew-cubed-hq-acts.js'
import { HQ_REACTION_SCENES } from './crew-cubed-hq-reactions.js'
import { HQ_LIFE_SCENES } from './crew-cubed-hq-life.js'
import type { HqPose, HqProp } from './crew-cubed-hq-poses.js'
import {
    banter,
    emote,
    hold,
    home,
    hqIsExtra,
    office,
    outcome,
    pose,
    signal,
    vanish,
    visitorOf,
    wait,
    walk,
    appear,
    type HqBubbles,
    type HqExtra,
    type HqRole,
    type HqScene,
    type HqSceneId,
    type HqSceneStep,
    type HqTarget,
} from './crew-cubed-hq-script.js'

import { HQ_HOME_SCENES } from './crew-cubed-hq-home.js'

export type { HqBubble } from './crew-cubed-hq-emoji.js'
export type { HqChime, HqExtra, HqRole, HqScene, HqSceneId } from './crew-cubed-hq-script.js'
export { HQ_EXTRAS, hqIsExtra } from './crew-cubed-hq-script.js'

// A putt: in (half the time), off the lip and past the hole, or short of it. The hole is HOLE units
// from the green's spot.
const HOLE = 74
const putt = (n: number): HqSceneStep[] => [
    pose('putt', 900, { bubble: n === 1 ? 'golf' : 'sneaky' }),
    signal(`putt-${n}`),
    wait(`rolled-${n}`),
    outcome(
        `putt-${n}`,
        [pose('celebrate', 1000, { bubble: n === 1 ? ['party', 'fire'] : ['party', 'hundred', 'trophy'] })],
        [pose('celebrate', 1000, { bubble: ['fire', 'golf', 'party'] })],
        [pose('groan', 1100, { bubble: ['facepalm', 'shocked'] }), emote(['steam', 'grimace'], 900)],
        [pose('groan', 1000, { bubble: ['sweat', 'eye-roll'] }), emote(['grimace', 'facepalm'], 800)],
    ),
]
const roll = (n: number): HqSceneStep[] => [
    appear(office('putting-green', 0, 14)),
    wait(`putt-${n}`),
    outcome(
        `putt-${n}`,
        [walk(office('putting-green', 0, HOLE)), signal(`rolled-${n}`), vanish],
        [walk(office('putting-green', 0, HOLE)), signal(`rolled-${n}`), vanish],
        [walk(office('putting-green', 0, HOLE)), walk(office('putting-green', 0, HOLE + 14)), signal(`rolled-${n}`)],
        [walk(office('putting-green', 0, HOLE - 20)), signal(`rolled-${n}`)],
    ),
]
const cheer = (n: number): HqSceneStep[] => [
    wait(`rolled-${n}`),
    outcome(
        `putt-${n}`,
        [pose('celebrate', 900, { bubble: n === 1 ? ['clap', 'thumbs-up'] : ['clap', 'high-five', 'shocked'] })],
        [pose('celebrate', 900, { bubble: ['clap', 'fire'] })],
        [pose('laugh', 1000, { swings: 2, bubble: ['laugh', 'prank-grin'] })],
        [emote(['sweat', 'grimace', 'laugh'], 900)],
    ),
]

const FIRST_CUT: Partial<Record<HqSceneId, HqScene>> = {
    'desk-chat': {
        id: 'desk-chat',
        ambient: true,
        kind: 'floor',
        guests: { min: 0, max: 0 },
        chime: { near: 'b', cue: 'arrived', bubbles: ['sneaky', 'laugh', 'question', 'eye-roll'] },
        parts: {
            a: [walk(visitorOf('b')), signal('arrived'), pose('talk', 1800, { swings: 3, bubble: ['idea', 'wave', 'chart-up'] }), ...banter(4, ['idea', 'question', 'mind-blown', 'fire', 'chart-up'], false), wait('laughed'), pose('talk', 700, { bubble: ['high-five', 'thumbs-up'] }), walk(home())],
            b: [wait('arrived'), pose('sit-idle', 1200, { bubble: ['wave', 'sneaky'] }), ...banter(4, ['laugh', 'thumbs-up', 'mind-blown', 'clap', 'shocked'], true), signal('laughed')],
        },
    },
    coffee: {
        id: 'coffee',
        ambient: true,
        kind: 'floor',
        guests: { min: 0, max: 0 },
        parts: {
            a: [walk({ at: 'spot', kind: 'coffee-machine', where: 'breakroom' }), pose('stand', 1200, { bubble: 'coffee' }), hold('mug'), walk(visitorOf('b')), signal('arrived'), wait('stood'), { do: 'give', prop: 'mug', to: 'b' }, signal('given'), pose('talk', 1000, { swings: 1, bubble: ['laugh', 'wave'] }), ...banter(3, ['coffee', 'laugh', 'sparkles'], false), walk(home())],
            b: [wait('arrived'), pose('stand', 300), signal('stood'), wait('given'), pose('sip', 1600, { bubble: ['heart', 'coffee'] }), ...banter(3, ['heart', 'thumbs-up', 'laugh'], true), pose('stand', 300)],
        },
    },
    'sticky-note': {
        id: 'sticky-note',
        ambient: true,
        kind: 'floor',
        guests: { min: 0, max: 0 },
        chime: { near: 'b', cue: 'stuck', bubbles: ['sneaky', 'laugh', 'prank-grin'] },
        parts: {
            a: [walk(visitorOf('b')), emote('sneaky', 800), pose('carry', 700, { bubble: 'note' }), { do: 'prop', where: 'back', prop: 'sticky-note', on: 'b' }, signal('stuck'), walk(home()), pose('celebrate', 1200, { bubble: ['prank-grin', 'laugh'] }), emote('laugh', 900)],
            b: [wait('stuck'), { do: 'wait', ms: 600 }, pose('stand', 300), walk({ at: 'spot', kind: 'water-cooler', where: 'breakroom' }), pose('sip', 1400), walk(home()), pose('groan', 1400, { bubble: ['shocked', 'steam'] }), emote(['steam', 'eye-roll'], 1000), { do: 'prop', where: 'back', prop: null }],
        },
    },
    'chief-putt': {
        id: 'chief-putt',
        ambient: true,
        kind: 'chief',
        guests: { min: 0, max: 1 },
        parts: {
            chief: [walk(office('putting-green')), hold('golf-club'), ...putt(1), ...putt(2), hold(null), walk(home())],
            ball: [...roll(1), ...roll(2)],
            'guest-1': [walk(office('putting-green', 0, -44)), ...cheer(1), ...cheer(2), walk(home())],
        },
    },
    'chief-lift': {
        id: 'chief-lift',
        ambient: true,
        kind: 'chief',
        guests: { min: 0, max: 1 },
        parts: {
            chief: [walk(office('weight-bench')), hold('dumbbell'), pose('lift', 2400, { swings: 4, bubble: 'muscle' }), pose('stand', 600, { bubble: ['sweat', 'fire'] }), pose('lift', 1800, { swings: 3, bubble: ['muscle', 'hundred'] }), hold(null), walk(home())],
            'guest-1': [walk(office('weight-bench', 0, -40)), hold('dumbbell'), pose('lift', 1800, { swings: 3, bubble: 'sweat' }), pose('celebrate', 900, { bubble: ['muscle', 'clap'] }), pose('lift', 1800, { swings: 3 }), hold(null), walk(home())],
        },
    },
    'chief-balcony': {
        id: 'chief-balcony',
        ambient: true,
        kind: 'chief',
        guests: { min: 0, max: 1 },
        parts: {
            chief: [walk(office('balcony-rail')), hold(['cigar', 'can']), pose('sip', 1500, { bubble: ['smoke', 'sparkles'] }), pose('stand', 2600, { bubble: ['idea', 'money-bag'] }), ...banter(3, ['laugh', 'idea', 'sparkles'], false), pose('sip', 1500), { do: 'wait', ms: 1500 }, hold(null), walk(home())],
            'guest-1': [walk(office('balcony-rail', 0, -44)), hold('can'), pose('sip', 1500, { bubble: 'can' }), pose('talk', 2000, { swings: 2, bubble: ['laugh', 'wave'] }), ...banter(3, ['thumbs-up', 'laugh', 'heart'], true), pose('sip', 1500), hold(null), walk(home())],
        },
    },
    conference: {
        id: 'conference',
        ambient: true,
        kind: 'chief',
        guests: { min: 2, max: 2 },
        parts: {
            chief: [walk(office('conference-chair', 0)), pose('sit-idle', 300), wait('seated-1'), wait('seated-2'), pose('sit-talk', 1800, { swings: 3, bubble: ['idea', 'chart-up'] }), signal('opened'), wait('answered'), pose('sit-talk', 1200, { swings: 2, bubble: ['money-bag', 'handshake'] }), ...banter(3, ['thumbs-up', 'chart-up', 'check'], true), signal('closed'), walk(home())],
            'guest-1': [walk(office('conference-chair', 2)), pose('sit-idle', 300), signal('seated-1'), wait('opened'), pose('sit-talk', 1500, { swings: 2, bubble: ['question', 'idea'] }), signal('asked'), ...banter(3, ['thumbs-up', 'money-bag', 'clap'], false), wait('closed'), walk(home())],
            'guest-2': [walk(office('conference-chair', 3)), pose('sit-idle', 300), signal('seated-2'), wait('asked'), pose('sit-talk', 1500, { swings: 2, bubble: ['idea', 'chart-up'] }), signal('answered'), emote(['thumbs-up', 'mind-blown'], 900), wait('closed'), walk(home())],
        },
    },
    handoff: {
        id: 'handoff',
        ambient: false,
        kind: 'event',
        guests: { min: 0, max: 0 },
        chime: { near: 'b', bubbles: ['sneaky', 'wave', 'question'] },
        parts: {
            a: [hold('folder'), walk(visitorOf('b')), pose('carry', 600), hold(null), { do: 'desk-folder', of: 'b' }, pose('talk', 800, { bubble: ['handshake', 'check'] }), walk(home())],
        },
    },
    'handoff-courier': {
        id: 'handoff-courier',
        ambient: false,
        kind: 'event',
        guests: { min: 0, max: 0 },
        chime: { near: 'b', bubbles: ['sneaky', 'wave', 'question'] },
        parts: {
            courier: [{ do: 'appear', at: { at: 'spot', kind: 'mail-desk', where: 'lobby' } }, hold('folder'), walk(visitorOf('b')), pose('carry', 600), hold(null), { do: 'desk-folder', of: 'b' }, walk({ at: 'spot', kind: 'mail-desk', where: 'lobby' })],
        },
    },
}

export const HQ_SCENES = { ...FIRST_CUT, ...HQ_LIFE_SCENES, ...HQ_ACTS_SCENES, ...HQ_REACTION_SCENES, ...HQ_HOME_SCENES } as Record<HqSceneId, HqScene>

// The scenes of a home alone: they need the family's floor, so no other set plays them.
export const HQ_HOME_ONLY_SCENES = Object.keys(HQ_HOME_SCENES) as readonly HqSceneId[]

export const HQ_AMBIENT_SCENES: readonly HqSceneId[] = (Object.keys(HQ_SCENES) as HqSceneId[]).filter((id) => HQ_SCENES[id].ambient)

// A place in the plane: `floor` indexes plane.floors; y is where the feet are.
export type HqPoint = { x: number; y: number; floor: number }

// `arc`: a move through the air, `arc` units high at its middle (a thrown ball). `fixture`: a piece of
// the set by `floor:kind`, which the stage finds in its art.
export type HqPlanStep =
    | { kind: 'move'; to: HqPoint; ms: number; ride: boolean; arc?: number }
    | { kind: 'appear'; at: HqPoint }
    | { kind: 'vanish' }
    | { kind: 'inside'; ms: number }
    | { kind: 'pose'; pose: HqPose; ms: number; swings: number; bubble: HqBubble | null }
    | { kind: 'emote'; bubble: HqBubble; ms: number }
    | { kind: 'wait'; ms: number }
    | { kind: 'prop'; where: 'hand' | 'back'; prop: HqProp | null; actor: string }
    | { kind: 'desk-folder'; memberId: string }
    | { kind: 'desk-item'; memberId: string; prop: HqProp | null }
    | { kind: 'jolt'; fixture: string; ms: number; swings: number }
    | { kind: 'signal'; cue: string }
    | { kind: 'await'; cue: string }

// `actor`: a Crew Member's id, or `extra:<kind>` for an extra. `home` is where the part starts and ends.
// `cast` holds the Crew Members with a part (the movers besides the extras and the bystanders), not
// one only visited. `chimers`: bystanders who only react from their desks. `extras`: the extras used.
export type HqPlanPart = { actor: string; extra: HqExtra | null; home: HqPoint; steps: HqPlanStep[] }

export type HqPlan = { id: string; sceneId: HqSceneId; ambient: boolean; parts: HqPlanPart[]; elevator: boolean; cast: string[]; chimers: string[]; extras: HqExtra[] }

export const hqExtraActor = (extra: HqExtra) => `extra:${extra}`
export const hqFixtureKey = (floor: number, kind: string) => `${floor}:${kind}`

const WALK_MS_PER_UNIT = 6
const ROLL_MS_PER_UNIT = 5
const DEPTH_STEP_MS = 300
const RIDE_MS = 400
const CLIMB_MS_PER_UNIT = 11
export const HQ_STAIRS_INSET = 10
const RIDE_MS_PER_UNIT = 2.5
const STAND_UP_MS = 250
const CHIME_DELAY_MS = 500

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

const floorOf = (plane: HqPlane, where: 'chiefs-office' | 'lobby' | 'family') => plane.floors.findIndex((floor) => floor.kind === where)

function spotIn(plane: HqPlane, homeFloor: number, target: Extract<HqTarget, { at: 'spot' }>): HqPoint | null {
    const floorIndex =
        target.where !== 'breakroom' ? floorOf(plane, target.where)
        : plane.floors[homeFloor]?.rooms.some((room) => room.kind === 'breakroom') ? homeFloor
        : floorOf(plane, 'lobby')
    const floor = plane.floors[floorIndex]
    if (!floor) return null
    const spots = floor.rooms.flatMap((room) => room.spots)
    const spot = spots.find((each) => each.kind === target.kind && each.index === (target.index ?? 0)) ?? spots.find((each) => each.kind === target.kind) ?? (target.where === 'family' ? undefined : spots.find((each) => each.kind === 'coffee-machine'))
    return spot ? { x: spot.x + (target.dx ?? 0), y: spot.y - (target.dy ?? 0), floor: floorIndex } : null
}

const floorLine = (plane: HqPlane, floor: number) => plane.floors[floor].floorLine
export const hqElevatorX = (plane: HqPlane) => plane.elevator.x + plane.elevator.width / 2

// Walk to the walkway, along it to the elevator, ride, along the walkway, and step to the spot; one
// floor up or down in a house with stairs is climbed. No path-finding: a side view with floors needs none.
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
    if (plane.stairs && Math.abs(to.floor - from.floor) === 1) {
        // A flight runs from the left of the lower floor up to the right of the floor above.
        const foot = plane.stairs.x + HQ_STAIRS_INSET
        const head = plane.stairs.x + plane.stairs.width - HQ_STAIRS_INSET
        const up = to.floor < from.floor
        walkTo(up ? foot : head)
        const y = floorLine(plane, to.floor)
        go({ x: up ? head : foot, y, floor: to.floor }, Math.hypot(head - foot, y - at.y) * CLIMB_MS_PER_UNIT)
    } else if (to.floor !== from.floor) {
        walkTo(hqElevatorX(plane))
        const y = floorLine(plane, to.floor)
        go({ x: at.x, y, floor: to.floor }, RIDE_MS + Math.abs(y - at.y) * RIDE_MS_PER_UNIT, true)
    }
    walkTo(to.x)
    go(to, DEPTH_STEP_MS)
    return moves
}

// The drawing of one flight in a stairwell `width` wide and `height` tall, as SVG paths: the steps as a
// filled shape with a panel under them, the carpet runner along their edge, the balusters, the handrail
// they hold and the newel post at the foot.
export type HqStairsPaths = { fill: string; panel: string; runner: string; balusters: string; rail: string; newel: string }

const STAIR_RAIL_HEIGHT = 22

export function hqStairsPaths(width: number, height: number, steps = 10): HqStairsPaths {
    const run = (width - 2 * HQ_STAIRS_INSET) / steps
    const rise = height / steps
    const flight = Array.from({ length: steps }, (_, at) => `V${height - (at + 1) * rise} H${HQ_STAIRS_INSET + (at + 1) * run}`).join(' ')
    const runner = `M${HQ_STAIRS_INSET} ${height} ${flight} H${width}`
    const railAt = (x: number) => height - rise * ((x - HQ_STAIRS_INSET) / run + 0.5) - STAIR_RAIL_HEIGHT
    const balusters = Array.from({ length: steps }, (_, at) => {
        const x = HQ_STAIRS_INSET + (at + 0.5) * run
        return `M${x} ${height - (at + 1) * rise} V${railAt(x)}`
    }).join(' ')
    const foot = HQ_STAIRS_INSET
    return {
        fill: `${runner} V${height} Z`,
        panel: `M${foot + 4 * run} ${height - 5} H${width - 5} V${height - 4 * rise + 5} Z`,
        runner,
        balusters,
        rail: `M${foot} ${railAt(foot)} L${width - HQ_STAIRS_INSET} ${railAt(width - HQ_STAIRS_INSET)}`,
        newel: `M${foot} ${height} V${railAt(foot) - 4}`,
    }
}

export type HqCast = Partial<Record<HqRole, string>>

// A home has a living room where the office has its lobby: no door out, no mail desk, no coffee cart. So an
// office scene that goes to the lobby has nowhere to go there.
function usesTheLobby(scene: HqScene): boolean {
    const inLobby = (target: HqTarget | undefined) => target?.at === 'spot' && target.where === 'lobby'
    return Object.values(scene.parts).some((steps) => steps.some((step) => ((step.do === 'walk' || step.do === 'fly') && inLobby(step.to)) || (step.do === 'appear' && inLobby(step.at))))
}

// The plan for a scene and its cast, or null when a part has nowhere to go. `pick` is the seeded
// choice in [0, 1): a bubble out of a few, a prop, an outcome.
export function hqPlanOf(id: string, scene: HqScene, cast: HqCast, plane: HqPlane, pick: () => number): HqPlan | null {
    const inAHome = plane.floors.some((floor) => floor.kind === 'family')
    if (scene.home ? !inAHome : inAHome && usesTheLobby(scene)) return null
    const choose = (bubble: HqBubbles): HqBubble => (typeof bubble === 'string' ? bubble : (bubble[Math.floor(pick() * bubble.length)] ?? bubble[0]!))
    const jittered = (ms: number) => Math.round(ms * (0.8 + 0.4 * pick()))
    const outcomes = new Map<string, number>()
    const outcomeOf = (key: string) => {
        if (!outcomes.has(key)) outcomes.set(key, pick())
        return outcomes.get(key)!
    }
    const homes = new Map<HqRole, { point: HqPoint; floor: number }>()
    for (const [role, memberId] of Object.entries(cast) as [HqRole, string][]) {
        const desk = hqDeskOf(plane, memberId)
        if (!desk) return null
        homes.set(role, { point: desk.seat, floor: desk.floor })
    }
    const actorOf = (role: HqRole) => (hqIsExtra(role) ? hqExtraActor(role) : cast[role])
    const flat = (steps: readonly HqSceneStep[]): HqSceneStep[] => steps.flatMap((step) => (step.do === 'outcome' ? flat(step.of[Math.floor(outcomeOf(step.key) * step.of.length)] ?? step.of[0] ?? []) : [step]))
    const parts: HqPlanPart[] = []
    for (const [role, script] of Object.entries(scene.parts) as [HqRole, readonly HqSceneStep[]][]) {
        const extra = hqIsExtra(role) ? role : null
        const actor = actorOf(role)
        if (!actor) continue
        const steps = flat(script)
        const own = homes.get(role)
        const placeOf = (target: HqTarget, from: HqPoint | null): HqPoint | null => {
            const lift = (point: HqPoint | null | undefined) => (point ? { x: point.x + (target.dx ?? 0), y: point.y - (target.dy ?? 0), floor: point.floor } : null)
            if (target.at === 'home') return lift(from)
            if (target.at === 'visitor' || target.at === 'desk') {
                const of = cast[target.of]
                const desk = of ? hqDeskOf(plane, of) : null
                return lift(desk ? (target.at === 'visitor' ? desk.visitor : desk.seat) : null)
            }
            return spotIn(plane, own?.floor ?? from?.floor ?? 0, target)
        }
        const firstAppear = steps.find((step) => step.do === 'appear')
        const start = own?.point ?? (firstAppear?.do === 'appear' ? placeOf(firstAppear.at, null) : null)
        if (!start) return null
        let at = start
        const planned: HqPlanStep[] = []
        for (const step of steps) {
            if (step.do === 'walk') {
                const to = placeOf(step.to, start)
                if (!to) return null
                const moves = hqRoute(plane, at, to, extra === 'ball' ? ROLL_MS_PER_UNIT : WALK_MS_PER_UNIT)
                if (moves.length > 0 && !extra && planned.every((each) => each.kind !== 'move')) planned.push({ kind: 'pose', pose: 'stand', ms: STAND_UP_MS, swings: 0, bubble: null })
                planned.push(...moves)
                at = to
            } else if (step.do === 'fly') {
                const to = placeOf(step.to, start)
                if (!to) return null
                planned.push({ kind: 'move', to, ms: step.ms, ride: false, arc: step.arc })
                at = to
            } else if (step.do === 'appear') {
                const to = placeOf(step.at, start)
                if (!to) return null
                planned.push({ kind: 'appear', at: to })
                at = to
            } else if (step.do === 'vanish') planned.push({ kind: 'vanish' })
            else if (step.do === 'inside') planned.push({ kind: 'inside', ms: jittered(step.ms) })
            else if (step.do === 'pose') planned.push({ kind: 'pose', pose: step.pose, ms: step.ms, swings: step.swings ?? 0, bubble: step.bubble ? choose(step.bubble) : null })
            else if (step.do === 'emote') planned.push({ kind: 'emote', bubble: choose(step.bubble), ms: jittered(step.ms) })
            else if (step.do === 'wait') planned.push({ kind: 'wait', ms: step.jitter ? jittered(step.ms) : step.ms })
            else if (step.do === 'prop') {
                const prop = Array.isArray(step.prop) ? (step.prop[Math.floor(pick() * step.prop.length)] ?? null) : (step.prop as HqProp | null)
                const on = step.on ? actorOf(step.on) : actor
                if (on) planned.push({ kind: 'prop', where: step.where, prop, actor: on })
            } else if (step.do === 'give') {
                const to = actorOf(step.to)
                if (to) planned.push({ kind: 'prop', where: 'hand', prop: null, actor }, { kind: 'prop', where: 'hand', prop: step.prop, actor: to })
            } else if (step.do === 'desk-folder' || step.do === 'desk-item') {
                const of = cast[step.of]
                if (of) planned.push(step.do === 'desk-folder' ? { kind: 'desk-folder', memberId: of } : { kind: 'desk-item', memberId: of, prop: step.prop })
            } else if (step.do === 'jolt') {
                const floor = floorOf(plane, 'chiefs-office')
                if (floor >= 0) planned.push({ kind: 'jolt', fixture: hqFixtureKey(floor, step.kind), ms: step.ms, swings: step.swings })
            } else if (step.do === 'signal' || step.do === 'await') planned.push({ kind: step.do, cue: step.cue })
        }
        if (!extra && (at.x !== start.x || at.y !== start.y || at.floor !== start.floor)) planned.push(...hqRoute(plane, at, start))
        parts.push({ actor, extra, home: start, steps: planned })
    }
    const members = parts.filter((part) => !part.extra).map((part) => part.actor)
    const extras = parts.flatMap((part) => (part.extra ? [part.extra] : []))
    return { id, sceneId: scene.id, ambient: scene.ambient, parts, elevator: parts.some((part) => part.steps.some((step) => step.kind === 'move' && step.ride)), cast: members, chimers: [], extras }
}

// Bystanders join a plan: each reacts from its seat with its own bubbles, after the scene's cue when it
// has one, never moving. The caller picks who (idle, near, free) and keeps them under the cap.
export function hqWithChimers(plan: HqPlan, scene: HqScene, chimers: readonly string[], plane: HqPlane, pick: () => number): HqPlan {
    const chime = scene.chime
    if (!chime || chimers.length === 0) return plan
    const bubble = () => chime.bubbles[Math.floor(pick() * chime.bubbles.length)] ?? chime.bubbles[0]!
    const parts = chimers.flatMap((id): HqPlanPart[] => {
        const desk = hqDeskOf(plane, id)
        if (!desk) return []
        const steps: HqPlanStep[] = [
            ...(chime.cue ? [{ kind: 'await' as const, cue: chime.cue }] : []),
            { kind: 'wait', ms: Math.round(CHIME_DELAY_MS + pick() * 1400) },
            { kind: 'emote', bubble: bubble(), ms: 1000 + Math.round(pick() * 300) },
            { kind: 'wait', ms: Math.round(200 + pick() * 700) },
            { kind: 'emote', bubble: bubble(), ms: 1000 + Math.round(pick() * 300) },
        ]
        return [{ actor: id, extra: null, home: desk.seat, steps }]
    })
    return { ...plan, parts: [...plan.parts, ...parts], chimers: parts.map((part) => part.actor) }
}

// Who could chime in: the idle Crew Members at desks in the room of the scene's `near` role.
export function hqNeighbours(plane: HqPlane, scene: HqScene, cast: HqCast): string[] {
    const near = scene.chime ? cast[scene.chime.near] : undefined
    const room = near ? hqDeskOf(plane, near)?.room : undefined
    const taken = new Set(Object.values(cast))
    return room ? room.desks.flatMap((desk) => (desk.memberId && !taken.has(desk.memberId) ? [desk.memberId] : [])) : []
}
