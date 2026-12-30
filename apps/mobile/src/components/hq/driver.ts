// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The phone's driver for the shared player (docs/crew-cubed/crew-hq.md, "Phone stage"), as the
// desktop's HQ/driver.ts: the only place that animates. It writes Reanimated values that feed
// `transform` and `opacity` alone; every animation is finite (a timing, or a repeat with a count), so
// between steps nothing runs. A step's end is kept by a timer on the JS side, which `halt` clears.

import { HQ_POSES, type HqDriver, type HqPoint, type HqPose, type HqProp, type HqRect } from '@rerun/contracts'
import { cancelAnimation, Easing, withRepeat, withSequence, withTiming, type SharedValue } from 'react-native-reanimated'

import { setPose } from './Character'
import type { HqCast, HqLimbValues, HqRig } from './cast'

const STRIDE_MS = 420
const WALK_SWING = 24
const ARM_SWING = 20
const PULSE_MS = 600
const PULSE_COUNT = 3
const ON_SCREEN_MARGIN = 60
const JOLT_DEGREES = 14
const WALKERS = new Set(['extra:courier', 'extra:delivery'])

type Motion = { from: HqPoint; to: HqPoint; ms: number; ride: boolean; startedAt: number }
type Actor = { at: HqPoint | null; timers: Map<ReturnType<typeof setTimeout>, () => void>; motion: Motion | null }

export type PhoneDriver = HqDriver & { pulse(ids: readonly string[]): void; clear(): void; running(): number }

type Options = {
    cast: HqCast
    view: () => HqRect | null
    onFolder: (memberId: string) => void
    onDeskItem: (memberId: string, prop: HqProp | null) => void
    now?: () => number
}

const limbValues = (limbs: HqLimbValues): SharedValue<number>[] => Object.values(limbs)
const rigValues = (rig: HqRig): SharedValue<number>[] => [rig.x, rig.y, rig.lift, rig.flip, rig.opacity, ...(rig.mark ? [rig.mark] : []), ...(rig.limbs ? limbValues(rig.limbs) : [])]

export function phoneDriver({ cast, view, onFolder, onDeskItem, now = Date.now }: Options): PhoneDriver {
    const actors = new Map<string, Actor>()
    // Values with an animation started and not yet ended: what `running` counts and `clear` stops.
    const live = new Map<SharedValue<number>, ReturnType<typeof setTimeout>>()
    const stopValue = (value: SharedValue<number>) => {
        cancelAnimation(value)
        clearTimeout(live.get(value))
        live.delete(value)
    }

    const actor = (id: string): Actor => {
        let state = actors.get(id)
        if (!state) actors.set(id, (state = { at: null, timers: new Map(), motion: null }))
        return state
    }

    const animate = (value: SharedValue<number>, animation: number, ms: number) => {
        clearTimeout(live.get(value))
        value.set(animation)
        live.set(
            value,
            setTimeout(() => live.delete(value), ms)
        )
    }

    const after = (state: Actor, ms: number) =>
        new Promise<void>(done => {
            const timer = setTimeout(() => {
                state.timers.delete(timer)
                done()
            }, ms)
            state.timers.set(timer, done)
        })

    const halt = (id: string, state: Actor) => {
        for (const [timer, done] of state.timers) {
            clearTimeout(timer)
            done()
        }
        state.timers.clear()
        state.motion = null
        const rig = cast.rig(id)
        if (rig) rigValues(rig).forEach(stopValue)
    }

    const place = (rig: HqRig, at: HqPoint) => {
        rig.x.set(at.x - rig.base.x)
        rig.y.set(at.y - rig.base.y)
    }

    const swing = (value: SharedValue<number>, degrees: number, iterations: number) =>
        animate(value, withSequence(withTiming(degrees, { duration: 0 }), withRepeat(withSequence(withTiming(-degrees, { duration: STRIDE_MS / 2 }), withTiming(degrees, { duration: STRIDE_MS / 2 })), iterations, false), withTiming(0, { duration: 0 })), STRIDE_MS * iterations)

    const driver: PhoneDriver = {
        async move(id, from, to, ms, ride, arc = 0) {
            const rig = cast.rig(id)
            if (!rig) return
            const state = actor(id)
            halt(id, state)
            cast.hold(id, { acting: true })
            if (to.x !== from.x) rig.flip.set(to.x < from.x ? -1 : 1)
            place(rig, from)
            state.motion = { from, to, ms, ride, startedAt: now() }
            const easing = ride ? Easing.inOut(Easing.ease) : Easing.linear
            animate(rig.x, withTiming(to.x - rig.base.x, { duration: ms, easing }), ms)
            animate(rig.y, withTiming(to.y - rig.base.y, { duration: ms, easing }), ms)
            if (arc > 0) animate(rig.lift, withSequence(withTiming(-arc, { duration: ms / 2, easing: Easing.out(Easing.quad) }), withTiming(0, { duration: ms / 2, easing: Easing.in(Easing.quad) })), ms)
            const car = ride ? cast.rig('extra:car') : null
            if (car) {
                car.opacity.set(1)
                place(car, from)
                animate(car.x, withTiming(to.x - car.base.x, { duration: ms, easing }), ms)
                animate(car.y, withTiming(to.y - car.base.y, { duration: ms, easing }), ms)
            } else if (!ride && rig.limbs && (!id.startsWith('extra:') || WALKERS.has(id))) {
                const iterations = Math.max(1, Math.round(ms / STRIDE_MS))
                const limbs = rig.limbs
                // The body too: somebody who leaves a chair without standing up first would walk lowered, on shorter legs.
                for (const value of [limbs.leftLeg, limbs.rightLeg, limbs.leftArm, limbs.drop, limbs.tilt]) value.set(0)
                swing(limbs.swingLeftLeg, WALK_SWING, iterations)
                swing(limbs.swingRightLeg, -WALK_SWING, iterations)
                swing(limbs.swingLeftArm, -ARM_SWING, iterations)
                if (!cast.heldBy(id).hand) {
                    limbs.rightArm.set(0)
                    swing(limbs.swingRightArm, ARM_SWING, iterations)
                }
            }
            await after(state, ms)
            if (car) car.opacity.set(0)
            if (state.motion?.to === to) state.motion = null
            state.at = to
        },
        async pose(id, pose, ms, swings, bubble) {
            const rig = cast.rig(id)
            if (!rig?.limbs) return
            const state = actor(id)
            cast.hold(id, bubble ? { acting: true, bubble: { glyph: bubble, ms } } : { acting: true })
            setPose(rig.limbs, pose)
            const angle = HQ_POSES[pose].rightArm
            if (swings > 0) animate(rig.limbs.rightArm, withRepeat(withSequence(withTiming(angle - 40, { duration: ms / swings / 2 }), withTiming(angle, { duration: ms / swings / 2 })), swings, false), ms)
            await after(state, ms)
            if (bubble) cast.hold(id, { bubble: null })
        },
        async emote(id, bubble, ms) {
            if (!cast.rig(id)) return
            cast.hold(id, { bubble: { glyph: bubble, ms } })
            await after(actor(id), ms)
            cast.hold(id, { bubble: null })
        },
        wait: (id, ms) => after(actor(id), ms),
        place(id, at) {
            const rig = cast.rig(id)
            if (!rig) return
            const state = actor(id)
            halt(id, state)
            cast.hold(id, { acting: true })
            place(rig, at)
            rig.opacity.set(1)
            state.at = at
        },
        prop(id, where, prop) {
            cast.hold(id, where === 'hand' ? { hand: prop } : { back: prop })
        },
        deskFolder: onFolder,
        deskItem: onDeskItem,
        jolt(_id, fixture, ms, swings) {
            const rig = cast.fixture(fixture)
            if (!rig) return
            stopValue(rig.turn)
            const each = ms / swings
            animate(rig.turn, withRepeat(withSequence(withTiming(JOLT_DEGREES, { duration: each / 3, easing: Easing.out(Easing.quad) }), withTiming(-JOLT_DEGREES / 3, { duration: each / 3 }), withTiming(0, { duration: each / 3 })), swings, false), ms)
        },
        onScreen(from, to) {
            const seen = view()
            if (!seen) return false
            const left = Math.min(from.x, to.x) - ON_SCREEN_MARGIN
            const right = Math.max(from.x, to.x) + ON_SCREEN_MARGIN
            const top = Math.min(from.y, to.y) - ON_SCREEN_MARGIN
            const bottom = Math.max(from.y, to.y)
            return left < seen.x + seen.width && right > seen.x && top < seen.y + seen.height && bottom > seen.y
        },
        stop(id) {
            const state = actors.get(id)
            if (!state) return null
            const motion = state.motion
            let at = state.at
            if (motion) {
                if (motion.ride) at = null
                else {
                    const progress = Math.min(1, Math.max(0, (now() - motion.startedAt) / motion.ms))
                    at = { x: motion.from.x + (motion.to.x - motion.from.x) * progress, y: motion.from.y + (motion.to.y - motion.from.y) * progress, floor: motion.to.floor }
                }
            }
            halt(id, state)
            const rig = cast.rig(id)
            if (rig && at) {
                place(rig, at)
                rig.lift.set(0)
                if (rig.limbs) setPose(rig.limbs, 'stand' satisfies HqPose)
            }
            state.at = at
            return at
        },
        rest(id) {
            const state = actors.get(id)
            if (state) halt(id, state)
            actors.delete(id)
            const rig = cast.rig(id)
            const extra = id.startsWith('extra:')
            if (!extra) onDeskItem(id, null)
            cast.hold(id, { acting: false, hand: null, back: null, bubble: null })
            if (!rig) return
            rig.x.set(0)
            rig.y.set(0)
            rig.lift.set(0)
            rig.flip.set(1)
            if (rig.limbs) for (const value of [rig.limbs.swingLeftArm, rig.limbs.swingRightArm, rig.limbs.swingLeftLeg, rig.limbs.swingRightLeg]) value.set(0)
            if (extra) rig.opacity.set(0)
            else rig.rest?.()
        },
        pulse(ids) {
            for (const id of ids) {
                const mark = cast.rig(id)?.mark
                if (mark) animate(mark, withRepeat(withSequence(withTiming(1.35, { duration: PULSE_MS / 2 }), withTiming(1, { duration: PULSE_MS / 2 })), PULSE_COUNT, false), PULSE_MS * PULSE_COUNT)
            }
        },
        clear() {
            for (const id of [...actors.keys()]) driver.rest(id)
            for (const value of [...live.keys()]) stopValue(value)
        },
        running: () => live.size,
    }
    return driver
}
