// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The desktop driver for the shared player (docs/crew-cubed/crew-hq.md, "Desktop stage"): the only place
// that animates. Web Animations on `transform` and `opacity` only; every animation is finite, and when
// it ends its last frame is written into the style and the animation is cancelled, so between steps
// nothing runs. A character moves by a translate from where it sits at its desk.

import { HQ_BUBBLE_GLYPHS, HQ_POSES, hqPoseFor, type HqBubble, type HqDriver, type HqPoint, type HqPose, type HqProp, type HqRect, type HqStatus } from '@rerun/contracts'
import { characterDomId, handTop, limbTransform, torsoTransform } from './Character'
import { propSymbol } from './Props'

const STRIDE_MS = 420
const WALK_SWING = 24
const ARM_SWING = 20
const PULSE_MS = 600
const ON_SCREEN_MARGIN = 60
const ARC_FRAMES = 8
const JOLT_DEGREES = 14
const WALKERS = new Set(['courier', 'delivery'])

type Motion = { from: HqPoint; to: HqPoint; ms: number; ride: boolean; animation: Animation }
type Actor = { at: HqPoint | null; flip: boolean; animations: Set<Animation>; timers: Map<number, () => void>; motion: Motion | null }

export type WebDriver = HqDriver & { pulse(ids: readonly string[]): void; effects(): number; clear(): void }

export function webDriver(root: () => HTMLElement | null, view: () => HqRect | null, onFolder: (memberId: string) => void, onDeskItem: (memberId: string, prop: HqProp | null) => void): WebDriver {
    const actors = new Map<string, Actor>()
    const pulses = new Set<Animation>()
    const actor = (id: string): Actor => {
        let state = actors.get(id)
        if (!state) actors.set(id, (state = { at: null, flip: false, animations: new Set(), timers: new Map(), motion: null }))
        return state
    }
    const elementOf = (id: string): HTMLElement | null => {
        if (id.startsWith('extra:')) return root()?.querySelector<HTMLElement>(`[data-extra="${id.slice(6)}"]`) ?? null
        if (id.startsWith('fixture:')) return root()?.querySelector<HTMLElement>(`[data-fixture="${id.slice(8)}"]`) ?? null
        return document.getElementById(characterDomId(id))
    }
    const part = (el: HTMLElement, selector: string) => el.querySelector<HTMLElement>(selector)
    const transformAt = (el: HTMLElement, at: HqPoint, flip: boolean) => `translate(${at.x - el.offsetWidth / 2 - el.offsetLeft}px, ${at.y - el.offsetHeight - el.offsetTop}px)${flip ? ' scaleX(-1)' : ''}`

    // Plays one finite animation, then writes its last frame and cancels it. Resolves also on stop.
    const play = (state: Actor | null, el: Element, keyframes: Keyframe[], options: KeyframeAnimationOptions, end?: string): Promise<void> => {
        const animation = el.animate(keyframes, { fill: 'none', ...options })
        state?.animations.add(animation)
        return animation.finished.then(
            () => {
                const last = end ?? (keyframes[keyframes.length - 1].transform as string | undefined)
                if (last !== undefined) (el as HTMLElement).style.transform = last
                animation.cancel()
                state?.animations.delete(animation)
            },
            () => void state?.animations.delete(animation),
        )
    }

    const after = (state: Actor, ms: number) =>
        new Promise<void>((done) => {
            const timer = window.setTimeout(() => {
                state.timers.delete(timer)
                done()
            }, ms)
            state.timers.set(timer, done)
        })

    const setLimbs = (el: HTMLElement, pose: HqPose) => {
        const limbs = HQ_POSES[pose]
        const set = (selector: string, transform: string) => {
            const node = part(el, selector)
            if (node) node.style.transform = transform
        }
        set('.hq-leg-l', limbTransform(limbs.leftLeg))
        set('.hq-leg-r', limbTransform(limbs.rightLeg))
        set('.hq-arm-l', limbTransform(limbs.leftArm))
        set('.hq-arm-r', limbTransform(limbs.rightArm))
        set('.hq-torso', torsoTransform(limbs))
        const hand = part(el, '[data-slot="hand"]')
        if (hand) hand.style.top = `${handTop(limbs.rightArm)}%`
    }

    const bubbleOf = (el: HTMLElement, bubble: HqBubble | null, ms = 0) => {
        const node = el.querySelector<HTMLElement>('[data-slot="bubble"]')
        if (!node) return
        node.textContent = bubble ? HQ_BUBBLE_GLYPHS[bubble] : ''
        node.style.setProperty('--hq-bubble-ms', `${ms}ms`)
        node.toggleAttribute('data-empty', !bubble)
    }

    const slot = (el: HTMLElement, name: 'hand' | 'back', symbol: string | null) => {
        const node = el.querySelector<SVGSVGElement>(`[data-slot="${name}"]`)
        if (!node) return
        node.querySelector('use')?.setAttribute('href', symbol ? `#${symbol}` : '')
        node.toggleAttribute('data-empty', !symbol)
    }

    const halt = (state: Actor) => {
        for (const animation of state.animations) animation.cancel()
        state.animations.clear()
        for (const [timer, done] of state.timers) {
            window.clearTimeout(timer)
            done()
        }
        state.timers.clear()
        state.motion = null
    }

    const lift = (el: HTMLElement) => {
        el.style.zIndex = el.dataset.extra === 'car' ? '5' : '6'
        el.classList.add('is-acting')
    }

    const driver: WebDriver = {
        async move(id, from, to, ms, ride, arc = 0) {
            const el = elementOf(id)
            if (!el) return
            const state = actor(id)
            halt(state)
            lift(el)
            if (to.x !== from.x) state.flip = to.x < from.x
            const along = (t: number) => ({ x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t - arc * 4 * t * (1 - t), floor: to.floor })
            const frames = arc > 0 ? Array.from({ length: ARC_FRAMES + 1 }, (_, i) => ({ transform: transformAt(el, along(i / ARC_FRAMES), state.flip) })) : [{ transform: transformAt(el, from, state.flip) }, { transform: transformAt(el, to, state.flip) }]
            const moving = play(state, el, frames, { duration: ms, easing: ride ? 'ease-in-out' : arc > 0 ? 'ease-in' : 'linear' })
            const animation = [...state.animations].at(-1)
            if (animation) state.motion = { from, to, ms, ride, animation }
            const all = [moving]
            if (ride) {
                const car = elementOf('extra:car')
                if (car) {
                    lift(car)
                    car.style.opacity = '1'
                    all.push(play(actor('extra:car'), car, [{ transform: transformAt(car, from, false) }, { transform: transformAt(car, to, false) }], { duration: ms, easing: 'ease-in-out' }))
                }
            } else if (!el.dataset.extra || WALKERS.has(el.dataset.extra)) {
                // Somebody who leaves a chair without standing up first would walk with the body lowered, on shorter legs.
                const torso = part(el, '.hq-torso')
                if (torso) torso.style.transform = torsoTransform(HQ_POSES.stand)
                const iterations = Math.max(1, Math.round(ms / STRIDE_MS))
                const swing = (selector: string, degrees: number) => {
                    const node = part(el, selector)
                    if (node) all.push(play(state, node, [{ transform: `rotate(${degrees}deg)` }, { transform: `rotate(${-degrees}deg)` }, { transform: `rotate(${degrees}deg)` }], { duration: STRIDE_MS, iterations }, limbTransform(0)))
                }
                swing('.hq-leg-l', WALK_SWING)
                swing('.hq-leg-r', -WALK_SWING)
                swing('.hq-arm-l', -ARM_SWING)
                if (!part(el, '[data-slot="hand"]:not([data-empty])')) swing('.hq-arm-r', ARM_SWING)
            }
            await Promise.all(all)
            if (ride) {
                const car = elementOf('extra:car')
                if (car) car.style.opacity = '0'
            }
            state.motion = null
            state.at = to
        },
        async pose(id, pose, ms, swings, bubble) {
            const el = elementOf(id)
            if (!el) return
            const state = actor(id)
            lift(el)
            setLimbs(el, pose)
            if (bubble) bubbleOf(el, bubble, ms)
            const arm = part(el, '.hq-arm-r')
            const angle = HQ_POSES[pose].rightArm
            if (swings > 0 && arm) await play(state, arm, [{ transform: limbTransform(angle) }, { transform: limbTransform(angle - 40) }, { transform: limbTransform(angle) }], { duration: ms / swings, iterations: swings })
            else await after(state, ms)
            if (bubble) bubbleOf(el, null)
        },
        async emote(id, bubble, ms) {
            const el = elementOf(id)
            if (!el) return
            bubbleOf(el, bubble, ms)
            await after(actor(id), ms)
            bubbleOf(el, null)
        },
        wait: (id, ms) => after(actor(id), ms),
        place(id, at) {
            const el = elementOf(id)
            if (!el) return
            const state = actor(id)
            halt(state)
            lift(el)
            el.style.transform = transformAt(el, at, state.flip)
            el.style.opacity = '1'
            state.at = at
        },
        prop(id, where, prop: HqProp | null) {
            const el = elementOf(id)
            if (el) slot(el, where, prop ? propSymbol(prop) : null)
        },
        deskFolder: onFolder,
        deskItem: onDeskItem,
        jolt(_id, fixture, ms, swings) {
            const el = elementOf(`fixture:${fixture}`)
            if (!el) return
            const state = actor(`fixture:${fixture}`)
            halt(state)
            const frames = [{ transform: 'rotate(0deg)' }, { transform: `rotate(${JOLT_DEGREES}deg)` }, { transform: `rotate(${-JOLT_DEGREES / 3}deg)` }, { transform: 'rotate(0deg)' }]
            void play(state, el, frames, { duration: ms / swings, iterations: swings, easing: 'ease-out' }, '')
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
                    const progress = Math.min(1, Math.max(0, Number(motion.animation.currentTime ?? 0) / motion.ms))
                    at = { x: motion.from.x + (motion.to.x - motion.from.x) * progress, y: motion.from.y + (motion.to.y - motion.from.y) * progress, floor: motion.to.floor }
                }
            }
            halt(state)
            const el = elementOf(id)
            if (el && at) {
                el.style.transform = transformAt(el, at, state.flip)
                setLimbs(el, 'stand')
            }
            state.at = at
            return at
        },
        rest(id) {
            const state = actors.get(id)
            if (state) halt(state)
            actors.delete(id)
            const el = elementOf(id)
            if (!id.startsWith('extra:') && !id.startsWith('fixture:')) onDeskItem(id, null)
            if (!el) return
            el.style.transform = ''
            if (id.startsWith('fixture:')) return
            // Back to its own layer, behind its desk (data-rest-z, set by the character): clearing it left a
            // cube that had once moved under every desk, back row included, hats and all (2026-12-16).
            el.style.zIndex = el.dataset.restZ ?? ''
            el.classList.remove('is-acting')
            for (const name of ['hand', 'back'] as const) slot(el, name, null)
            bubbleOf(el, null)
            if (el.dataset.extra) {
                el.style.opacity = '0'
                return
            }
            const status = (el.dataset.status ?? 'idle') as HqStatus
            setLimbs(el, hqPoseFor(status).pose)
        },
        pulse(ids) {
            for (const id of ids) {
                const mark = document.getElementById(characterDomId(id))?.querySelector('.hq-mark')
                if (!mark) continue
                const animation = mark.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.35)' }, { transform: 'scale(1)' }], { duration: PULSE_MS, iterations: 3 })
                pulses.add(animation)
                void animation.finished.then(
                    () => {
                        animation.cancel()
                        pulses.delete(animation)
                    },
                    () => pulses.delete(animation),
                )
            }
        },
        effects: () => pulses.size,
        clear() {
            for (const id of [...actors.keys()]) driver.rest(id)
            for (const animation of pulses) animation.cancel()
            pulses.clear()
        },
    }
    return driver
}
