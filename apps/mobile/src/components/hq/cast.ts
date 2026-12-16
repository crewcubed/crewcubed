// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// What the driver reaches on the phone: each drawn actor (a Crew Member, an extra, a hanging piece of
// the set) registers its Reanimated values here when it mounts, and reads here what it holds and says.
// The values move on the UI thread; what an actor holds changes rarely and redraws that actor alone.

import { createContext, use, useSyncExternalStore } from 'react'
import type { HqBubble, HqProp } from '@rerun/contracts'
import type { SharedValue } from 'react-native-reanimated'

// Pose angles turn a limb about its width (drawn flat as a squash, Character.tsx `limbTransform`; the desktop uses rotateX); a walk swings it
// in the picture's plane (rotate), as the desktop's walk keyframes do.
export type HqLimbValues = {
    leftArm: SharedValue<number>
    rightArm: SharedValue<number>
    leftLeg: SharedValue<number>
    rightLeg: SharedValue<number>
    drop: SharedValue<number>
    tilt: SharedValue<number>
    swingLeftArm: SharedValue<number>
    swingRightArm: SharedValue<number>
    swingLeftLeg: SharedValue<number>
    swingRightLeg: SharedValue<number>
}

// `base`: the point in the plane, feet at the bottom centre, where a translate of zero draws it.
export type HqRig = {
    base: { x: number; y: number }
    x: SharedValue<number>
    y: SharedValue<number>
    lift: SharedValue<number>
    flip: SharedValue<number>
    opacity: SharedValue<number>
    limbs: HqLimbValues | null
    mark: SharedValue<number> | null
    // A Crew Member's still pose, set back at rest.
    rest: (() => void) | null
}

export type HqFixtureRig = { turn: SharedValue<number> }

export type HqHeld = { acting: boolean; hand: HqProp | null; back: HqProp | null; bubble: { glyph: HqBubble; ms: number; key: number } | null }

const AT_REST: HqHeld = { acting: false, hand: null, back: null, bubble: null }

export class HqCast {
    private rigs = new Map<string, HqRig>()
    private fixtures = new Map<string, HqFixtureRig>()
    private held = new Map<string, HqHeld>()
    private listeners = new Map<string, Set<() => void>>()
    private bubbles = 0

    register(id: string, rig: HqRig): () => void {
        this.rigs.set(id, rig)
        return () => {
            if (this.rigs.get(id) === rig) this.rigs.delete(id)
        }
    }

    registerFixture(key: string, rig: HqFixtureRig): () => void {
        this.fixtures.set(key, rig)
        return () => {
            if (this.fixtures.get(key) === rig) this.fixtures.delete(key)
        }
    }

    rig(id: string): HqRig | null {
        return this.rigs.get(id) ?? null
    }

    fixture(key: string): HqFixtureRig | null {
        return this.fixtures.get(key) ?? null
    }

    heldBy(id: string): HqHeld {
        return this.held.get(id) ?? AT_REST
    }

    hold(id: string, change: Partial<Omit<HqHeld, 'bubble'>> & { bubble?: { glyph: HqBubble; ms: number } | null }): void {
        const current = this.heldBy(id)
        const bubble = change.bubble === undefined ? current.bubble : change.bubble && { ...change.bubble, key: (this.bubbles += 1) }
        const next = { ...current, ...change, bubble }
        if (next.acting === current.acting && next.hand === current.hand && next.back === current.back && next.bubble === current.bubble) return
        if (!next.acting && !next.hand && !next.back && !next.bubble) this.held.delete(id)
        else this.held.set(id, next)
        this.listeners.get(id)?.forEach(listener => listener())
    }

    subscribe(id: string, listener: () => void): () => void {
        let set = this.listeners.get(id)
        if (!set) this.listeners.set(id, (set = new Set()))
        set.add(listener)
        return () => {
            set.delete(listener)
            if (set.size === 0) this.listeners.delete(id)
        }
    }
}

export const HqCastContext = createContext<HqCast | null>(null)

export function useHeld(id: string): HqHeld {
    const cast = use(HqCastContext)
    return useSyncExternalStore(
        listener => cast?.subscribe(id, listener) ?? (() => {}),
        () => cast?.heldBy(id) ?? AT_REST
    )
}
