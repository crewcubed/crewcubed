// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
// The rig: each cube's own picture is the body (clipped to its box), with two arms and two legs drawn in
// the cube's colour. A pose is fixed limb angles, defined once here for both apps. Angles are degrees
// from hanging straight down, positive swinging forward; `bodyDrop` lowers the body (sitting), `bodyTilt`
// leans it forward (head down). The first cut: what its eight scenes and the statuses use.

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

export type HqProp = 'mug' | 'folder' | 'sticky-note' | 'golf-club' | 'ball' | 'cigar' | 'can' | 'dumbbell'

export type HqLimbs = { leftArm: number; rightArm: number; leftLeg: number; rightLeg: number; bodyDrop: number; bodyTilt: number }

const SEATED = { leftLeg: 90, rightLeg: 90, bodyDrop: 10 }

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
