// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
// The rig: each cube's own picture is the body (clipped to its box), with two arms and two legs drawn in
// the cube's colour. A pose is fixed limb angles, defined once here for both apps. Angles are degrees
// from hanging straight down, positive swinging forward; `bodyDrop` lowers the body (sitting), `bodyTilt`
// leans it forward (head down); a negative `bodyDrop` lifts it off the floor (a jump). The first cut's
// poses, then the second cut's (step 3b).

import type { HqStatus } from './crew-cubed-hq-input.js'

export type HqPose =
    | 'sit-typing'
    | 'sit-idle'
    | 'sit-talk'
    | 'hand-up'
    | 'head-down'
    | 'asleep'
    | 'stand'
    | 'walk'
    | 'talk'
    | 'carry'
    | 'sip'
    | 'putt'
    | 'celebrate'
    | 'groan'
    | 'lift'
    | 'wave'
    | 'laugh'
    | 'stretch'
    | 'throw'
    | 'shoot'
    | 'punch'
    | 'lounge'
    | 'game'
    | 'phone'
    | 'show'
    | 'jump'
    | 'nap'
    | 'dance-a'
    | 'dance-b'
    | 'sit-lean'
    | 'sit-sip'
    | 'sit-think'
    | 'sit-shrug'

export type HqProp =
    | 'mug'
    | 'folder'
    | 'sticky-note'
    | 'golf-club'
    | 'ball'
    | 'cigar'
    | 'can'
    | 'dumbbell'
    | 'phone'
    | 'game-controller'
    | 'rubber-duck'
    | 'paper-ball'
    | 'doughnut'
    | 'delivery-box'
    | 'stapler'
    | 'spider'
    | 'envelope'
    | 'whoopee-cushion'
    | 'paper-plane'
    | 'pizza'

export type HqLimbs = { leftArm: number; rightArm: number; leftLeg: number; rightLeg: number; bodyDrop: number; bodyTilt: number }

const SEATED = { leftLeg: 90, rightLeg: 90, bodyDrop: 10 }
const ON_COUCH = { leftLeg: 90, rightLeg: 90, bodyDrop: 14 }
const STANDING = { leftLeg: 0, rightLeg: 0, bodyDrop: 0, bodyTilt: 0 }

// `walk` is one stride; the stage swaps the two legs (and arms) for the other.
export const HQ_POSES: Record<HqPose, HqLimbs> = {
    'sit-typing': { ...SEATED, leftArm: 70, rightArm: 75, bodyTilt: 0 },
    'sit-idle': { ...SEATED, leftArm: 10, rightArm: 10, bodyTilt: 0 },
    'sit-talk': { ...SEATED, leftArm: 10, rightArm: 50, bodyTilt: 0 },
    'hand-up': { ...SEATED, leftArm: 10, rightArm: 170, bodyTilt: 0 },
    'head-down': { ...SEATED, leftArm: 80, rightArm: 80, bodyTilt: 35 },
    asleep: { ...SEATED, leftArm: 0, rightArm: 0, bodyTilt: -12 },
    stand: { leftArm: 0, rightArm: 0, leftLeg: 0, rightLeg: 0, bodyDrop: 0, bodyTilt: 0 },
    walk: { leftArm: -25, rightArm: 25, leftLeg: 25, rightLeg: -25, bodyDrop: 0, bodyTilt: 0 },
    talk: { leftArm: 0, rightArm: 50, leftLeg: 0, rightLeg: 0, bodyDrop: 0, bodyTilt: 0 },
    carry: { leftArm: 80, rightArm: 80, leftLeg: 0, rightLeg: 0, bodyDrop: 0, bodyTilt: 0 },
    sip: { leftArm: 0, rightArm: 130, leftLeg: 0, rightLeg: 0, bodyDrop: 0, bodyTilt: 0 },
    putt: { leftArm: 30, rightArm: 30, leftLeg: -8, rightLeg: 8, bodyDrop: 2, bodyTilt: 20 },
    celebrate: { leftArm: 160, rightArm: 160, leftLeg: -10, rightLeg: 10, bodyDrop: 0, bodyTilt: 0 },
    groan: { leftArm: 5, rightArm: 5, leftLeg: 0, rightLeg: 0, bodyDrop: 4, bodyTilt: 15 },
    // A dumbbell curl: the stage's swings lower the right arm 40 degrees and bring it back up.
    lift: { leftArm: 10, rightArm: 120, leftLeg: -6, rightLeg: 6, bodyDrop: 1, bodyTilt: 0 },
    wave: { ...STANDING, leftArm: 0, rightArm: 160 },
    laugh: { leftArm: 40, rightArm: 40, leftLeg: 0, rightLeg: 0, bodyDrop: 2, bodyTilt: 12 },
    stretch: { leftArm: 175, rightArm: 175, leftLeg: 0, rightLeg: 0, bodyDrop: 0, bodyTilt: -8 },
    throw: { leftArm: 30, rightArm: 150, leftLeg: -8, rightLeg: 8, bodyDrop: 0, bodyTilt: -5 },
    shoot: { leftArm: 165, rightArm: 165, leftLeg: 0, rightLeg: 0, bodyDrop: -6, bodyTilt: 0 },
    // The swings pull the right fist back 40 degrees and throw it again; the left keeps its guard up.
    punch: { leftArm: 80, rightArm: 90, leftLeg: -10, rightLeg: 10, bodyDrop: 1, bodyTilt: 8 },
    lounge: { ...ON_COUCH, leftArm: 10, rightArm: 10, bodyTilt: -10 },
    game: { ...ON_COUCH, leftArm: 70, rightArm: 75, bodyTilt: 6 },
    phone: { ...STANDING, leftArm: 0, rightArm: 150 },
    show: { ...STANDING, leftArm: 0, rightArm: 95 },
    jump: { leftArm: 165, rightArm: 165, leftLeg: -20, rightLeg: 20, bodyDrop: -14, bodyTilt: -6 },
    nap: { ...ON_COUCH, leftArm: 0, rightArm: 0, bodyDrop: 16, bodyTilt: -18 },
    // The acts of 2026-12-15: the two dance moves, swapped quickly by the dance-off.
    'dance-a': { leftArm: 150, rightArm: 40, leftLeg: -18, rightLeg: 8, bodyDrop: 0, bodyTilt: -8 },
    'dance-b': { leftArm: 40, rightArm: 150, leftLeg: 8, rightLeg: -18, bodyDrop: 3, bodyTilt: 8 },
    // The working fidget (crew-cubed-hq-reactions.ts): seated, still at work.
    'sit-lean': { ...SEATED, leftArm: 78, rightArm: 84, bodyTilt: 14 },
    'sit-sip': { ...SEATED, leftArm: 70, rightArm: 135, bodyTilt: -4 },
    'sit-think': { ...SEATED, leftArm: 70, rightArm: 165, bodyTilt: -6 },
    'sit-shrug': { ...SEATED, leftArm: 35, rightArm: 35, bodyTilt: -10 },
}

// What sits on or above the character: the badge icon, and a still drawing (no loop).
export type HqStatusMark = 'hand' | 'warning' | 'zzz' | null
export type HqStatusDrawing = 'smoke-puff' | 'zzz' | null

export type HqStatusPose = { pose: HqPose; mark: HqStatusMark; drawing: HqStatusDrawing; lampOn: boolean; screenLit: boolean; greyed: boolean }

// Truth first: every status at the desk. Error is head down with a smoke puff, off asleep with a "Zzz".
export function hqPoseFor(status: HqStatus): HqStatusPose {
    switch (status) {
        case 'working':
            return { pose: 'sit-typing', mark: null, drawing: null, lampOn: true, screenLit: true, greyed: false }
        case 'waiting':
            return { pose: 'hand-up', mark: 'hand', drawing: null, lampOn: true, screenLit: false, greyed: false }
        case 'error':
            return { pose: 'head-down', mark: 'warning', drawing: 'smoke-puff', lampOn: true, screenLit: false, greyed: false }
        case 'offline':
            return { pose: 'asleep', mark: 'zzz', drawing: 'zzz', lampOn: false, screenLit: false, greyed: true }
        case 'idle':
            return { pose: 'sit-idle', mark: null, drawing: null, lampOn: false, screenLit: false, greyed: false }
    }
}
